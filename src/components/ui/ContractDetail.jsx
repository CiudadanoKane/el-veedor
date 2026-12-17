import { interpretContract } from '../../lib/interpret'
import { nombreCiudad } from '../../lib/nombreLugar'
import { formatCOP, formatDate, formatFechaCorta, formatPct, daysSince, humanDuration } from '../../lib/formatters'
import { plazoDelContrato, clasificarAdicion } from '../../lib/adiciones'
import { useModificaciones, useValorOriginalProceso } from '../../hooks/useModificaciones'
import { Link } from 'react-router-dom'
import { SecopLink } from './SecopLink'
import { DOCUMENTOS_SIN_IDENTIDAD } from '../../lib/identidad'
import { ModificationHistory } from './ModificationHistory'
import { TerminoConAyuda } from './Ayuda'
import { etiquetaModalidad, etiquetaEstado, etiquetaTipo } from '../../lib/catalogos'
import { esSectorTematico } from '../../lib/sectores'

// Estados donde la fecha de fin pasada no es una alerta: el contrato ya cerró
// como corresponde, o nunca llegó a ejecutarse. En cualquier otro estado
// (En ejecución, Modificado, Suspendido…) sigue corriendo, así que si la fecha
// —que ya incluye las prórrogas, SECOP la actualiza con cada una— ya pasó, es
// un atraso real.
// Liquidado y Terminado sin Liquidar son el vocabulario de cierre de SECOP I
// (ver ROADMAP.md sección 8): significan lo mismo que Cerrado/terminado para
// este propósito, el plazo de ejecución ya terminó.
const ESTADOS_SIN_ATRASO = [
  'Cerrado', 'terminado', 'Borrador', 'Cancelado', 'enviado Proveedor', 'En aprobación',
  'Liquidado', 'Terminado sin Liquidar',
]

// Días de atraso sobre la fecha de fin, o null si no aplica. Mismas guardas de
// calidad de dato que la sección de Mora: descarta años basura (< 2000) y
// fechas invertidas (fin antes que inicio), que si no producirían "atrasos" de
// cientos de años.
function diasAtraso(c) {
  if (!c.endDate || ESTADOS_SIN_ATRASO.includes(c.status)) return null
  const fin = new Date(c.endDate)
  if (fin < new Date('2000-01-01')) return null
  if (c.startDate && fin < new Date(c.startDate)) return null
  const dias = daysSince(c.endDate)
  return dias > 0 ? dias : null
}

// Línea de tiempo del plazo (dic 2026): una barra de inicio a fin con lo que
// ya corrió, para ver de un vistazo en qué punto del calendario va el
// contrato sin restar fechas de cabeza. Es solo el calendario: no dice nada
// del avance de la obra, que SECOP no reporta. Se omite si faltan las fechas,
// si están invertidas o si el plazo pasa de 15 años, que casi siempre es un
// error de registro (el estadio de Barranquilla figura con fin en 2036).
function LineaDeTiempo({ inicio, fin, atraso }) {
  if (!inicio || !fin) return null
  const a = new Date(inicio).getTime()
  const b = new Date(fin).getTime()
  if (!(b > a) || a < new Date('2000-01-01').getTime()) return null
  if (b - a > 15 * 365.25 * 864e5) return null
  const hoy = Date.now()
  const frac = Math.min(1, Math.max(0, (hoy - a) / (b - a)))
  const vencido = atraso != null
  const estado = vencido
    ? 'El plazo ya venció y el contrato sigue abierto'
    : hoy > b
      ? 'El plazo ya terminó'
      : hoy < a
        ? 'El plazo todavía no empieza'
        : `Ha corrido el ${Math.round(frac * 100)}% del plazo`
  return (
    <div>
      <p className={`text-cuerpo font-semibold ${vencido ? 'text-danger' : 'text-textPrimary'}`}>{estado}</p>
      <div className="h-3 bg-surface rounded-full mt-2" aria-hidden="true">
        <div
          className={`crecer h-full rounded-full ${vencido ? 'bg-danger' : 'bg-primary'}`}
          style={{ width: `${Math.max(frac * 100, 1.5)}%` }}
        />
      </div>
      <div className="flex justify-between gap-3 mt-1.5 text-nota text-textSecondary">
        <span>{formatFechaCorta(inicio)}</span>
        <span className="text-right">{formatFechaCorta(fin)}</span>
      </div>
    </div>
  )
}

// Una tarjeta blanca por pregunta, como las del Panorama, más chica.
function Bloque({ pregunta, className = '', children }) {
  return (
    <section className={`rounded-xl bg-bg border border-border p-4 ${className}`}>
      <h4 className="text-nota font-bold text-textSecondary mb-3">{pregunta}</h4>
      {children}
    </section>
  )
}

function Fact({ label, value }) {
  return (
    <div>
      <div className="text-nota text-textSecondary">{label}</div>
      <div className="text-cuerpo text-textPrimary break-words">{value ?? '—'}</div>
    </div>
  )
}

// Panel que se despliega bajo una fila: interpretación en lenguaje llano + ficha de datos.
export function ContractDetail({ contract: c }) {
  const atraso = diasAtraso(c)

  // El historial de modificaciones es la ÚNICA fuente fiable de cuánto se
  // prorrogó un contrato: `dias_adicionados` no acumula (ver plazoDelContrato).
  // Se pide aquí además de en ModificationHistory, pero no cuesta una petición
  // extra: misma queryKey, así que React Query la sirve una sola vez.
  //
  // Solo SECOP II: el dataset de modificaciones no cubre SECOP I, y pedirlo con
  // un uid de la fuente vieja sería una consulta condenada a volver vacía.
  const esSecop2 = c.source !== 'SECOP I'
  const modificaciones = useModificaciones(esSecop2 ? c.id : null)
  const mods = modificaciones.data || []
  // Misma función y mismos datos que la fila de la tabla (ver useAdiciones):
  // las dos cifras salen del fin original reconstruido, no de sumar lo que
  // declara cada modificación.
  const plazo = plazoDelContrato({
    modificaciones: mods,
    inicio: c.startDate,
    fin: c.endDate,
    diasCampo: c.daysAdded,
  })
  const { diasAcumulados, plazoOriginal, prorrogas, finOriginal } = plazo
  const hayHistorial = plazo.fuente === 'historial' && diasAcumulados > 0

  // Adición TOTAL de presupuesto. No sale del historial de modificaciones: ese
  // dataset trae el valor acumulado tras cada una, pero no el anterior a la
  // primera, así que sumar sus diferencias deja fuera la primera adición. El
  // valor con el que se adjudicó el proceso sí cierra la cuenta.
  //
  // Pasa por el mismo `clasificarAdicion` que la sección de Adiciones para que
  // las guardas sean unas solas: los múltiplos exactos de digitación y los
  // crecimientos imposibles se apartan igual aquí que allá.
  const valorOriginal = useValorOriginalProceso(esSecop2 ? c.processId : null)
  const adicionValor = valorOriginal.data
    ? clasificarAdicion(c.contractValue, valorOriginal.data.valor)
    : null

  // El resumen en palabras simples se arma con las cifras ya corregidas, no con
  // el contrato crudo: si no, seguiría diciendo "el plazo se amplió 30 días"
  // mientras la ficha de al lado muestra 1.076.
  const sentences = interpretContract({
    ...c,
    diasAcumulados: hayHistorial ? diasAcumulados : undefined,
    prorrogas,
    plazoOriginal,
  })

  const secop1 = c.source === 'SECOP I'
  const pctPagado = !secop1 && c.contractValue > 0 ? Math.min(100, ((c.valuePaid || 0) / c.contractValue) * 100) : null

  const diasAdicionados = hayHistorial ? (
    <span>
      +{diasAcumulados.toLocaleString('es-CO')} días
      <span className="block text-micro text-textSecondary font-normal leading-snug mt-0.5">
        {prorrogas === 1 ? 'En una prórroga, según el historial.' : `En ${prorrogas} prórrogas, según el historial.`}
        {c.daysAdded !== diasAcumulados && (
          <> El campo de SECOP declara +{(c.daysAdded || 0).toLocaleString('es-CO')}.</>
        )}
      </span>
    </span>
  ) : c.daysAdded ? `+${c.daysAdded.toLocaleString('es-CO')} días` : 'Ninguno'

  const adicion = valorOriginal.isLoading ? (
    '…'
  ) : !valorOriginal.data ? (
    <span className="text-textSecondary">Sin valor original en el proceso</span>
  ) : adicionValor?.motivo ? (
    <span className="text-textSecondary">
      No verificable
      <span className="block text-micro font-normal leading-snug mt-0.5">{adicionValor.motivo}</span>
    </span>
  ) : adicionValor?.adicion > 0 ? (
    <span>
      <b className="font-bold">+{formatCOP(adicionValor.adicion)}</b>
      <span className="block text-micro text-textSecondary font-normal leading-snug mt-0.5">
        +{formatPct(adicionValor.pctAdicion, 0)} sobre los {formatCOP(valorOriginal.data.valor)}{' '}
        {valorOriginal.data.referencia === 'adjudicado' ? 'adjudicados' : 'del precio base'}.
      </span>
    </span>
  ) : (
    <span>Sin adición <span className="text-textSecondary">· sigue en el valor adjudicado</span></span>
  )

  return (
    <div className="bg-surface/70 p-4 sm:p-5 space-y-4">
      {/* Interpretación neutral generada a partir de los datos */}
      <section className="rounded-xl bg-bg border border-border p-4">
        <h4 className="text-nota font-bold text-primary mb-2">En palabras simples</h4>
        <div className="space-y-1.5 text-cuerpo text-textPrimary leading-relaxed">
          {sentences.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </div>
      </section>

      {/* Alerta: fecha de fin anterior a la de inicio (imposible lógicamente) */}
      {c.startDate && c.endDate && new Date(c.endDate) < new Date(c.startDate) && (
        <div className="rounded-xl bg-danger/10 border border-danger/30 p-4 text-cuerpo">
          <span className="text-danger font-semibold">Fechas inconsistentes</span>
          <p className="text-textSecondary mt-1 leading-relaxed">
            La fecha de fin (<strong className="text-textPrimary">{formatDate(c.endDate)}</strong>)
            es anterior a la de inicio (<strong className="text-textPrimary">{formatDate(c.startDate)}</strong>),
            algo lógicamente imposible. Suele ser un error de registro de la entidad, pero
            en contratos de alto valor amerita revisión.
          </p>
        </div>
      )}

      {/* Explicación de contratos en $0 — duda frecuente de los usuarios */}
      {!c.contractValue && (
        <div className="rounded-xl bg-warning/10 border border-warning/30 p-4 text-cuerpo">
          <span className="text-warning font-semibold">¿Por qué aparece en $0?</span>
          <p className="text-textSecondary mt-1 leading-relaxed">
            SECOP registra este contrato sin valor. Suele ocurrir en contratos que por
            naturaleza no tienen valor monetario (comodatos, algunos convenios, o acuerdos
            marco donde el valor se define por cada orden) o por registro incompleto de la
            entidad.
            {c.cdpBalance > 0 && (
              <>
                {' '}No obstante, este tiene un presupuesto comprometido (CDP) de{' '}
                <strong className="text-textPrimary">{formatCOP(c.cdpBalance)}</strong>,
                lo que indica que sí involucra recursos públicos y el valor no fue
                diligenciado en la fuente.
              </>
            )}
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* ¿Cuánto vale? El valor en grande y, debajo, cuánto se ha pagado. */}
        <Bloque pregunta="¿Cuánto vale?">
          <p className="text-titulo-2 font-extrabold text-primary tabular-nums leading-tight">{formatCOP(c.contractValue)}</p>
          <div className="mt-1 text-nota">{adicion}</div>
          {/* SECOP I no reporta ejecución financiera (ver ROADMAP.md sección 8):
              un guion ahí se leería como "$0 registrado". */}
          {secop1 ? (
            <p className="mt-3 text-nota text-textSecondary">SECOP I no reporta pagos.</p>
          ) : (
            <>
              {pctPagado != null && (
                <div className="mt-3">
                  <div className="flex justify-between gap-3 text-nota">
                    <span>Pagado: <b className="font-bold tabular-nums">{formatCOP(c.valuePaid)}</b></span>
                    <span className="font-bold tabular-nums">{formatPct(pctPagado, 0)}</span>
                  </div>
                  <div className="h-3 bg-surface rounded-full mt-1" aria-hidden="true">
                    <div className="crecer h-full rounded-full bg-primary" style={{ width: `${Math.max(pctPagado, 1)}%` }} />
                  </div>
                </div>
              )}
              {/* Lo facturado suele estar lleno cuando el pago no: sin él, una obra
                  facturada al 100% se leía como "nada pagado, todo pendiente". */}
              <dl className="mt-3 space-y-1 text-nota">
                {[['Facturado', c.valueInvoiced], ['Pendiente por ejecutar', c.valuePending], ['Anticipo', c.valueAdvance]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-textSecondary">{k}</dt>
                    <dd className="m-0 font-semibold tabular-nums text-right">{formatCOP(v)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Bloque>

        {/* ¿Cómo va el plazo? */}
        <Bloque pregunta="¿Cómo va el plazo?">
          <LineaDeTiempo inicio={c.startDate} fin={c.endDate} atraso={atraso} />
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            <Fact label="Firma" value={formatFechaCorta(c.signDate)} />
            <Fact
              label="Fin previsto"
              value={
                atraso != null ? (
                  <span className="text-danger font-semibold">
                    {formatFechaCorta(c.endDate)}
                    <span className="block text-nota font-normal">
                      {humanDuration(atraso) || `${atraso.toLocaleString('es-CO')} días`} de atraso
                    </span>
                  </span>
                ) : (
                  formatFechaCorta(c.endDate)
                )
              }
            />
            {/* Se reconstruye desde el historial en vez de leer `dias_adicionados`,
                que no acumula. Cuando los dos números difieren se dicen los dos. */}
            <div className="col-span-2"><Fact label="Tiempo adicionado" value={diasAdicionados} /></div>
          </div>
        </Bloque>

        {/* ¿Cómo se contrató? Los términos de contratación estatal llevan su
            "?" al lado (ver glosario.js). */}
        <Bloque pregunta="¿Cómo se contrató?" className="md:col-span-2 xl:col-span-1">
          <div className="grid grid-cols-2 xl:grid-cols-1 gap-x-3 gap-y-2">
            <Fact label="Modalidad" value={<TerminoConAyuda termino={c.modality} texto={etiquetaModalidad(c.modality)} />} />
            <Fact label="Tipo de contrato" value={<TerminoConAyuda termino={c.contractType} texto={etiquetaTipo(c.contractType)} />} />
            <Fact label="Estado" value={<TerminoConAyuda termino={c.status} texto={etiquetaEstado(c.status)} />} />
            {/* "No aplica", "Servicio Público"… no dicen nada de la entidad. */}
            {esSectorTematico(c.sector) && c.sector && <Fact label="Sector de la entidad" value={c.sector} />}
          </div>
        </Bloque>
      </div>

      {/* Identificadores: datos de consulta, en un renglón discreto. */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2 px-1">
        <Fact label="Entidad (NIT)" value={c.entityNit} />
        <Fact label="Contratista (NIT/CC)" value={c.contractorId} />
        <Fact label="Referencia" value={c.reference} />
        <Fact label="Ciudad · Depto." value={[nombreCiudad(c.city, c.department), c.department].filter(Boolean).join(' · ')} />
      </div>

      {/* Historial de adiciones de dinero y tiempo (fuente: dataset de
          modificaciones, solo cubre SECOP II). Para SECOP I se avisa que no
          está disponible en vez de dejar que el componente diga "sin
          modificaciones", que implicaría que sí se buscó y no había. */}
      <div className="rounded-xl bg-bg border border-border p-4">
        {c.source === 'SECOP I' ? (
          <div className="text-cuerpo text-textSecondary">
            Historial de modificaciones no disponible para contratos de SECOP I.
          </div>
        ) : (
          // El plazo original viaja hasta aquí para poder expresar cada prórroga
          // en porcentaje: sin él, "+90 días" no dice si es mucho o poco.
          //
          // Antes se restaba `dias_adicionados`, que no acumula, y el
          // denominador salía enorme: en el contrato 202002796 daba 1.897 días
          // de "plazo original" —y por tanto prórrogas de "+8%"— cuando el
          // original era de unos 851 y el crecimiento real supera el 100%.
          <ModificationHistory
            idContrato={c.id}
            plazoOriginal={plazoOriginal}
            diasAcumulados={hayHistorial ? diasAcumulados : null}
            prorrogas={hayHistorial ? prorrogas : null}
            finOriginal={hayHistorial ? finOriginal : null}
          />
        )}
      </div>

      {/* A dónde seguir desde un contrato: el perfil de quien lo firmó y el de
          quien lo recibe, además de la fuente. El detalle terminaba en "Ver en
          SECOP" y la entidad y el contratista quedaban como dos datos sueltos
          en la ficha, sin camino para mirar el resto de su historia. */}
      <div className="pt-1 flex flex-wrap gap-x-6 gap-y-2.5">
        {c.entityName && (
          <Link
            to={`/entidad/${encodeURIComponent(c.entityName)}`}
            onClick={(e) => e.stopPropagation()}
            className="toque text-cuerpo font-semibold text-primary enlace-visible"
          >
            Perfil de la entidad →
          </Link>
        )}
        {c.contractorId && !DOCUMENTOS_SIN_IDENTIDAD.includes(c.contractorId) && (
          <Link
            to={`/contratista/${encodeURIComponent(c.contractorId)}`}
            onClick={(e) => e.stopPropagation()}
            className="toque text-cuerpo font-semibold text-primary enlace-visible"
          >
            Perfil del contratista →
          </Link>
        )}
        <SecopLink url={c.processUrl} />
      </div>
    </div>
  )
}
