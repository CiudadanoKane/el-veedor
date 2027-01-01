import { useState } from 'react'
import { Icon } from './Icon'
import { limpiarNombre, limpiarTexto } from '../../lib/textoVisible'
import { nombreCiudad } from '../../lib/nombreLugar'
import { formatCOP, formatDate, formatFechaCorta, formatPct, daysSince, humanDuration } from '../../lib/formatters'
import { plazoDelContrato, clasificarAdicion } from '../../lib/adiciones'
import { useModificaciones, useValorOriginalProceso } from '../../hooks/useModificaciones'
import { Link } from 'react-router-dom'
import { SecopLink } from './SecopLink'
import { NoticiasContrato } from './NoticiasContrato'
import { PeticionContrato } from './Peticion'
import { facturacion } from '../../lib/facturado'
import { DIAS_DE_MARGEN } from '../../lib/constants'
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
function lineaValida(inicio, fin) {
  if (!inicio || !fin) return false
  const a = new Date(inicio).getTime()
  const b = new Date(fin).getTime()
  return b > a && a >= new Date('2000-01-01').getTime() && b - a <= 15 * 365.25 * 864e5
}

function LineaDeTiempo({ inicio, fin, finOriginal, atraso }) {
  if (!lineaValida(inicio, fin)) return null
  const a = new Date(inicio).getTime()
  const b = new Date(fin).getTime()
  const hoy = Date.now()
  const vencido = atraso != null && hoy > b
  // Hasta 30 días no es un vencido (DIAS_DE_MARGEN): puede ser solo el trámite.
  const reciente = vencido && atraso <= DIAS_DE_MARGEN
  // Si el contrato está vencido, la escala se estira hasta hoy: así se ve
  // cuánto lleva pasado de su fecha de fin en proporción al plazo. En un
  // contrato ya cerrado no se estira: el tiempo desde que terminó no dice nada.
  const z = vencido ? hoy : b
  // El fin original solo cuenta si cae dentro del plazo actual.
  const o = finOriginal ? new Date(finOriginal).getTime() : null
  const conExtension = o != null && o > a && o < b
  // Con un vencimiento largo el rojo se comía la barra y el plazo quedaba como
  // una astilla. Por eso el tramo vencido ocupa como mucho el 40% y, cuando se
  // recorta, lleva una marca de corte; la duración exacta va en la leyenda.
  const pFinReal = ((b - a) / (z - a)) * 100
  const recortado = vencido && pFinReal < 60
  const pFin = recortado ? 60 : pFinReal
  const enPlazo = (x) => Math.min(1, Math.max(0, (x - a) / (b - a))) * pFin
  const pOrig = conExtension ? enPlazo(o) : pFin
  const pHoy = hoy > b ? (vencido ? 100 : pFin) : enPlazo(hoy)
  const estado = reciente
    ? 'El plazo terminó hace poco y el contrato sigue abierto'
    : vencido
    ? 'El plazo ya venció y el contrato sigue abierto'
    : hoy > b
      ? 'El plazo ya terminó'
      : hoy < a
        ? 'El plazo todavía no empieza'
        : `Ha corrido el ${Math.round(pHoy)}% del plazo`
  const pctExt = conExtension ? Math.round(((b - o) / (o - a)) * 100) : null
  const verHoy = hoy > a && (hoy < b || vencido)
  const lleno = (desde, hasta) => Math.max(0, Math.min(100, ((pHoy - desde) / (hasta - desde || 1)) * 100))
  // La etiqueta se corre con su punto: en 0% queda alineada a la izquierda, en
  // 100% a la derecha y en medio centrada, sin salirse de la tarjeta.
  const etiqueta = (p) => ({ left: `${p}%`, transform: `translateX(-${p}%)` })
  const hoyTexto = new Date(hoy).toISOString().slice(0, 10)
  return (
    <div>
      <p className={`text-cuerpo font-semibold ${vencido && !reciente ? 'text-danger' : 'text-textPrimary'}`}>{estado}</p>
      {/* Arriba, hoy con su fecha. La barra: el plazo original en azul, la
          extensión en ámbar y, si venció, el tiempo vencido en rojo hasta hoy.
          Lo que ya corrió va lleno y lo que falta, claro. Abajo, inicio y fin. */}
      <div className="relative mt-1 h-8" aria-hidden="true">
        {verHoy && (
          <span className="absolute bottom-0 text-micro text-textSecondary whitespace-nowrap leading-tight" style={etiqueta(pHoy)}>
            <b className="font-bold text-textPrimary">Hoy</b><br />{formatFechaCorta(hoyTexto)}
          </span>
        )}
      </div>
      <div className="relative mt-1" aria-hidden="true">
        <div className="h-4 rounded-full overflow-hidden flex bg-surface gap-[2px]">
          <div className="relative h-full bg-primary/25" style={{ width: `${pOrig}%` }}>
            <div className="crecer absolute inset-y-0 left-0 bg-primary" style={{ width: `${lleno(0, pOrig)}%` }} />
          </div>
          {conExtension && (
            <div className="relative h-full bg-warning/25" style={{ width: `${pFin - pOrig}%` }}>
              <div className="crecer absolute inset-y-0 left-0 bg-warning" style={{ width: `${lleno(pOrig, pFin)}%` }} />
            </div>
          )}
          {vencido && (
            <div className="crecer relative h-full bg-danger" style={{ width: `${100 - pFin}%` }}>
              {recortado && (
                <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 flex gap-[3px]">
                  <i className="h-full w-[3px] bg-bg -skew-x-[25deg]" />
                  <i className="h-full w-[3px] bg-bg -skew-x-[25deg]" />
                </span>
              )}
            </div>
          )}
        </div>
        {verHoy && (
          <span className="absolute -top-1 -bottom-1 w-[3px] rounded-full bg-textPrimary" style={{ left: `calc(${pHoy}% - ${pHoy >= 99 ? 3 : 1.5}px)` }} />
        )}
        {vencido && (
          <span className="absolute -top-1 -bottom-1 w-[2px] bg-textPrimary/50" style={{ left: `calc(${pFin}% - 1px)` }} />
        )}
      </div>
      <div className="relative h-9 mt-1 text-micro text-textSecondary">
        <span className="absolute left-0 leading-tight">Inicio<br /><b className="font-semibold text-textPrimary">{formatFechaCorta(inicio)}</b></span>
        {/* El fin solo se separa del borde si la escala se estiró hasta hoy;
            si queda pegado al inicio (vencido hace mucho frente a un plazo
            corto) se omite y lo dice la leyenda. */}
        {(!vencido || pFin > 28) && (
          <span className="absolute text-right leading-tight whitespace-nowrap" style={vencido ? etiqueta(pFin) : { right: 0 }}>
            Fin<br /><b className="font-semibold text-textPrimary">{formatFechaCorta(fin)}</b>
          </span>
        )}
      </div>
      {(conExtension || vencido) && (
        <dl className="mt-2 space-y-1 text-nota">
          {conExtension && (
            <>
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-textSecondary"><i className="h-2.5 w-2.5 rounded-sm bg-primary shrink-0" />Plazo original</dt>
                <dd className="m-0 text-right">hasta <b className="font-semibold">{formatFechaCorta(finOriginal)}</b></dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 text-textSecondary"><i className="h-2.5 w-2.5 rounded-sm bg-warning shrink-0" />Extensión</dt>
                <dd className="m-0 text-right"><b className="font-bold">+{pctExt}%</b> · hasta <b className="font-semibold">{formatFechaCorta(fin)}</b></dd>
              </div>
            </>
          )}
          {vencido && (
            <div className="flex items-center justify-between gap-3">
              <dt className="inline-flex items-center gap-1.5 text-textSecondary"><i className="h-2.5 w-2.5 rounded-sm bg-danger shrink-0" />{reciente ? 'Desde que terminó' : 'Vencido'}</dt>
              <dd className="m-0 text-right">
                <b className="font-bold text-danger">{humanDuration(atraso) || `${atraso.toLocaleString('es-CO')} ${atraso === 1 ? 'día' : 'días'}`}</b> desde el {formatFechaCorta(fin)}
                {recortado && <span className="block text-micro text-textSecondary">El tramo rojo va recortado: a escala ocuparía el {Math.round(100 - pFinReal)}% de la barra.</span>}
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  )
}

// Barra de la plata del contrato, autocontenida: el valor completo partido en
// con pago registrado, facturado sin pago registrado y sin facturar. Debajo, un
// riel fino para el anticipo. El «pendiente de ejecución» de SECOP no va: es
// valor menos pagado. Cada tramo dice su cifra en la leyenda.
function BarraPlata({ c }) {
  const v = c.contractValue
  if (!(v > 0)) return null
  const pagado = Math.min(v, Math.max(0, c.valuePaid || 0))
  const facturado = Math.min(v, Math.max(0, c.valueInvoiced || 0))
  const facturadoSinPagar = Math.max(0, facturado - pagado)
  const sinFacturar = Math.max(0, v - pagado - facturadoSinPagar)
  const anticipo = Math.min(v, Math.max(0, c.valueAdvance || 0))
  const w = (x) => `${(x / v) * 100}%`
  const tramos = [
    { k: 'Con pago registrado', x: pagado, clase: 'bg-primary' },
    { k: 'Facturado, sin pago registrado', x: facturadoSinPagar, clase: 'bg-primary/45' },
    { k: 'Sin facturar', x: sinFacturar, clase: 'bg-primary/20' },
  ]
  return (
    <div className="mt-4">
      <div className="h-4 rounded-full overflow-hidden flex bg-primary/20 gap-[2px]" aria-hidden="true">
        {tramos.filter((s) => s.x > 0).map((s) => (
          <div key={s.k} className={`crecer h-full ${s.clase}`} style={{ width: w(s.x) }} />
        ))}
      </div>
      {anticipo > 0 && (
        <div className="relative h-2 mt-1" aria-hidden="true">
          <div className="absolute left-0 top-0 h-1.5 rounded-full bg-warning" style={{ width: w(anticipo) }} />
        </div>
      )}
      <dl className="mt-2 grid grid-cols-1 gap-y-1 text-nota">
        {[
          ...tramos.map((s) => ({ ...s, pct: (s.x / v) * 100 })),
          ...(anticipo > 0 ? [{ k: 'Anticipo', x: anticipo, clase: 'bg-warning', pct: (anticipo / v) * 100 }] : []),
        ].map((s) => (
          <div key={s.k} className="flex items-center justify-between gap-3">
            <dt className="inline-flex items-center gap-1.5 text-textSecondary">
              <i className={`h-2.5 w-2.5 rounded-sm shrink-0 ${s.clase} ${s.clase === 'bg-surface' ? 'border border-border' : ''}`} />
              {s.k}
            </dt>
            <dd className="m-0 tabular-nums text-right whitespace-nowrap">
              <b className="font-semibold">{formatCOP(s.x)}</b>
              <span className="text-textSecondary"> · {formatPct(s.pct, 0)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// El objeto tal como se registró, citado; los largos se abren a pedido.
function Objeto({ texto }) {
  const [completo, setCompleto] = useState(false)
  const largo = texto.length > 220
  return (
    <blockquote className="mt-3 border-l-4 border-primary/25 pl-3 text-cuerpo text-textSecondary leading-relaxed">
      «{largo && !completo ? texto.slice(0, 220).trimEnd() + '…' : texto}»
      {largo && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setCompleto((v) => !v) }}
          className="ml-2 text-nota font-semibold text-primary enlace-visible"
        >
          {completo ? 'Ver menos' : 'Ver completo'}
        </button>
      )}
    </blockquote>
  )
}

// Una tarjeta blanca por pregunta, como las del Panorama, más chica.
function Bloque({ pregunta, className = '', children }) {
  return (
    <section className={`rounded-xl bg-bg border border-border p-3 sm:p-4 ${className}`}>
      <h4 className="text-nota font-bold text-textSecondary mb-3">{pregunta}</h4>
      {children}
    </section>
  )
}

function Fact({ label, value }) {
  return (
    <div>
      {/* Rótulo pequeño en versalitas y dato en negrita: antes eran casi del
          mismo tamaño y peso, y «Modalidad Mínima cuantía» se leía como una
          sola frase. */}
      <div className="text-micro font-semibold uppercase tracking-[0.06em] text-textSecondary">{label}</div>
      <div className="mt-0.5 text-cuerpo font-semibold text-textPrimary break-words leading-snug">{value ?? '—'}</div>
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
  const diasAnadidos = hayHistorial ? diasAcumulados : c.daysAdded
  const fac = facturacion(c)
  const resumen = [
    (c.signDate || c.endDate) && {
      icono: 'calendario',
      texto: 'fechas',
      contenido: (
        <>
          {c.signDate && <>Firmado el <b>{formatFechaCorta(c.signDate)}</b></>}
          {c.signDate && c.endDate && ' · '}
          {c.endDate && <>termina el <b>{formatFechaCorta(c.endDate)}</b></>}
        </>
      ),
    },
    atraso != null && {
      icono: 'alerta',
      tono: atraso > DIAS_DE_MARGEN ? 'danger' : undefined,
      texto: 'atraso',
      contenido: <>{atraso > DIAS_DE_MARGEN ? 'Venció' : 'Terminó'} hace <b>{humanDuration(atraso) || `${atraso.toLocaleString('es-CO')} ${atraso === 1 ? 'día' : 'días'}`}</b> y sigue registrado como abierto.</>,
    },
    diasAnadidos > 0 && {
      icono: 'reloj',
      texto: 'prorrogas',
      contenido: (
        <>
          El plazo se amplió <b>{diasAnadidos.toLocaleString('es-CO')} días</b>
          {plazoOriginal > 0 && <> (<b>+{Math.round((diasAnadidos / plazoOriginal) * 100)}%</b>)</>}
          {prorrogas > 1 && <> en {prorrogas} prórrogas</>}.
        </>
      ),
    },
    // Primero lo facturado: «Pagado 0%» a secas engaña cuando la entidad ya
    // aprobó las facturas y solo falta registrar el pago (ver facturado.js).
    fac && {
      icono: 'billete',
      texto: 'pagos',
      contenido: fac.facturado > 0 ? (
        <>
          Se ha facturado <b>{formatPct(fac.pct, 0)}</b> del valor ({formatCOP(fac.facturado)}).{' '}
          {fac.pagado >= fac.facturado * 0.99
            ? 'Todo tiene pago registrado.'
            : fac.pagado > 0
              ? <>SECOP registra pagos por <b>{formatCOP(fac.pagado)}</b>.</>
              : 'SECOP aún no registra ningún pago.'}
        </>
      ) : 'SECOP no registra facturas ni pagos.',
    },
  ].filter(Boolean)

  const secop1 = c.source === 'SECOP I'
  // El fin original: del historial si lo hay; si no, del plazo original
  // estimado con el campo de días adicionados.
  const finOriginalMostrado = hayHistorial
    ? finOriginal
    : diasAcumulados > 0 && plazoOriginal > 0 && c.startDate
      ? new Date(new Date(c.startDate).getTime() + plazoOriginal * 864e5).toISOString()
      : null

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
    <div className="bg-surface/70 px-2 py-3 sm:px-3 sm:py-4 space-y-3">
      {/* En palabras simples: un titular con quién, a quién y cuánto; el objeto
          citado aparte, y los hechos sueltos en renglones cortos con ícono,
          en vez de un párrafo parejo. */}
      <section className="rounded-xl bg-bg border border-border p-3 sm:p-4">
        <h4 className="text-nota font-bold text-primary mb-2">En palabras simples</h4>
        <p className="text-titulo-3 leading-snug text-textPrimary [&_b]:font-bold">
          {c.entityName ? <b>{limpiarNombre(c.entityName)}</b> : 'Una entidad'} le contrató a{' '}
          {c.contractorName ? <b>{limpiarNombre(c.contractorName)}</b> : 'un contratista'} por{' '}
          <b className="text-primary">{formatCOP(c.contractValue)}</b>.
        </p>
        {c.description && <Objeto texto={limpiarTexto(c.description)} />}
        <ul className="mt-4 space-y-2">
          {resumen.map((h) => (
            <li key={h.icono + h.texto} className={`flex items-start gap-2.5 text-cuerpo ${h.tono === 'danger' ? 'text-danger' : 'text-textPrimary'} [&_b]:font-bold`}>
              <span className={`h-6 w-6 rounded-full grid place-items-center shrink-0 ${h.tono === 'danger' ? 'bg-danger/10' : 'bg-primary/10 text-primary'}`} aria-hidden="true">
                <Icon name={h.icono} className="h-3.5 w-3.5" />
              </span>
              <span className="pt-0.5">{h.contenido}</span>
            </li>
          ))}
        </ul>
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

      <div className="grid gap-3 md:grid-cols-2">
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
              <BarraPlata c={c} />
            </>
          )}
        </Bloque>

        {/* ¿Cómo va el plazo? */}
        <Bloque pregunta="¿Cómo va el plazo?">
          <LineaDeTiempo inicio={c.startDate} fin={c.endDate} finOriginal={finOriginalMostrado} atraso={atraso} />
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            <Fact label="Firma" value={formatFechaCorta(c.signDate)} />
            {/* El atraso ya lo dice la barra (tramo rojo y su leyenda); aquí
                solo si la barra no se puede dibujar. */}
            {atraso != null && !lineaValida(c.startDate, c.endDate) && (
              <Fact
                label="Atraso"
                value={
                  <span className="text-danger font-semibold">
                    {humanDuration(atraso) || `${atraso.toLocaleString('es-CO')} ${atraso === 1 ? 'día' : 'días'}`}
                  </span>
                }
              />
            )}
            {/* Se reconstruye desde el historial en vez de leer `dias_adicionados`,
                que no acumula. Cuando los dos números difieren se dicen los dos. */}
            <div className="col-span-2"><Fact label="Tiempo adicionado" value={diasAdicionados} /></div>
          </div>
        </Bloque>

        {/* ¿Cómo se contrató? Los términos de contratación estatal llevan su
            "?" al lado (ver glosario.js). */}
        <Bloque pregunta="¿Cómo se contrató?" className="md:col-span-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2">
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
      <div className="rounded-xl bg-bg border border-border p-3 sm:p-4">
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
            valorActual={c.contractValue}
            plazoOriginal={plazoOriginal}
            diasAcumulados={hayHistorial ? diasAcumulados : null}
            prorrogas={hayHistorial ? prorrogas : null}
            finOriginal={hayHistorial ? finOriginal : null}
          />
        )}
      </div>

      <NoticiasContrato contrato={c} />
      <PeticionContrato contrato={c} />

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
