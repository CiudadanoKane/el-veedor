import { useModificaciones } from '../../hooks/useModificaciones'
import { useState } from 'react'
import { formatCOP, formatFechaCorta, formatPct } from '../../lib/formatters'
import { enMs, diasEntre } from '../../lib/adiciones'
import { Methodology } from './Methodology'

// Línea de tiempo de modificaciones (adiciones de dinero y prórrogas) de un contrato.
// Se consulta de forma perezosa: solo cuando el desplegable del contrato está abierto.
export function ModificationHistory({
  idContrato, plazoOriginal = null, diasAcumulados = null, prorrogas = null, finOriginal = null, valorActual = null,
}) {
  const q = useModificaciones(idContrato)
  const [verTexto, setVerTexto] = useState(false)

  if (q.isLoading) {
    return (
      <div className="text-cuerpo text-textSecondary">
        Cargando historial de modificaciones…
      </div>
    )
  }
  if (q.isError) return null

  const mods = q.data || []
  if (mods.length === 0) {
    return (
      <div className="text-cuerpo text-textSecondary">
        Sin modificaciones registradas para este contrato.
      </div>
    )
  }

  // El total no se suma de las filas: dos modificaciones distintas pueden
  // declarar días sin haber movido la fecha de fin ni un día (ver
  // finOriginalDe en lib/adiciones.js), y sumarlas cuenta de más. Se usa el
  // mismo número ya reconstruido que muestran el resumen y la ficha —cuando
  // no llega (SECOP I, o el registro no cuadra consigo mismo) se cae a la
  // suma cruda, que es lo único que hay.
  const diasTotales = diasAcumulados ?? mods.reduce((acc, m) => acc + (m.dias || 0), 0)
  const prorrogasTotales = prorrogas ?? mods.filter((m) => m.dias > 0).length
  const valorFinal = mods[mods.length - 1]?.valorResultante
  // A veces el contrato vale hoy más de lo que deja su última modificación
  // publicada: la avenida Circunvalar de Soledad figura en $90.247 millones y
  // su historial termina en $77.536 (dic 2026). La ficha decía «+16%» y el
  // historial «sin cambio de valor», sin explicar nada.
  const noCuadra = valorFinal > 0 && valorActual > 0 && Math.abs(valorActual - valorFinal) > valorFinal * 0.01

  // valorResultante es el acumulado tras cada modificación, no lo que esa
  // modificación en particular sumó. La adición de esta modificación es la
  // diferencia con el acumulado anterior; de la primera no hay forma de saberlo
  // sin el valor previo a toda modificación, que este dataset no trae, así que
  // no se le calcula tarjeta de adición (sí se ve su acumulado, como siempre).
  //
  // El PORCENTAJE de cada una se calcula contra su propia base, y son bases
  // distintas —por eso van declaradas al pie—:
  //   · el dinero, contra el valor que tenía el contrato justo antes de esa
  //     modificación (el acumulado anterior), que es exacto;
  //   · el plazo, contra el plazo ORIGINAL del contrato, el mismo criterio que
  //     usa la alerta de adiciones de plazo.
  // Un "+90 días" o un "+$50 millones" sueltos no dicen si es mucho o poco; un
  // porcentaje sin decir sobre qué se calcula es peor, porque parece que sí.
  // ¿Esta modificación en concreto movió la fecha de fin más allá de lo ya
  // alcanzado, o repite —sin efecto— una que ya se había registrado? Sin esto
  // la lista se leía como "6 prórrogas" (una fila por modificación con
  // dias > 0) aunque el total de arriba ya dijera 5: el contrato 202104397
  // tiene dos modificaciones que declaran 365 días cada una y terminan en la
  // MISMA fecha de fin —la segunda no amplió nada—. `null` cuando no hay
  // `finOriginal` que comparar (SECOP I, o el registro no cuadra consigo
  // mismo): ahí no se puede saber, así que no se marca ninguna.
  //
  // El BADGE tampoco muestra `dias_extendidos` crudo en las filas efectivas:
  // ese campo es el mismo que ya se demostró poco fiable (ver finOriginalDe),
  // y no solo en la fila que no cuenta —también en las que sí—: en el
  // 202104397 la fila del 20/8/2025 declara 365 pero el fin solo avanzó 86
  // días, porque el fin YA estaba adelantado por una prórroga previa que la
  // suma cruda cuenta dos veces. Sumar los 5 "+365/+426" declarados de las
  // filas efectivas da 1.886, no los 1.242 reales, y el usuario lo notó a
  // mano. Se muestra el delta REAL —la diferencia contra el fin que ya se
  // tenía— y, cuando difiere del declarado, se dice el declarado también.
  let finMaxFecha = finOriginal
  const conAdicion = mods.map((m, i) => {
    const previo = i === 0 ? null : mods[i - 1].valorResultante
    const adicionValor = i === 0 ? null : m.valorResultante - previo
    const t = enMs(m.finContrato)
    const finMaxMs = enMs(finMaxFecha)
    const efectiva = finMaxMs == null ? null : t != null && t > finMaxMs
    const diasReales = efectiva ? diasEntre(finMaxFecha, m.finContrato) : efectiva === false ? 0 : null
    if (efectiva) finMaxFecha = m.finContrato
    const diasMostrar = efectiva == null ? m.dias : diasReales
    return {
      ...m,
      adicionValor,
      pctValor: previo > 0 && adicionValor > 0 ? Math.round((adicionValor / previo) * 100) : null,
      pctDias:
        plazoOriginal > 0 && diasMostrar > 0 ? Math.round((diasMostrar / plazoOriginal) * 100) : null,
      efectiva,
      diasReales,
      diasMostrar,
    }
  })

  // Del total de días sí se puede dar porcentaje. Del total de dinero no: haría
  // falta el valor anterior a TODA modificación, y este dataset no lo trae —solo
  // el acumulado tras cada una—. Se omite en vez de inventar una base.
  const pctDiasTotal =
    plazoOriginal > 0 && diasTotales > 0 ? Math.round((diasTotales / plazoOriginal) * 100) : null

  // Vista compacta: un renglón por modificación con lo que cambió (días,
  // plata, valor resultante). El texto de cada una, que suele ser largo, se
  // abre a pedido.
  const hayTexto = conAdicion.some((m) => m.razon)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
        <h4 className="text-cuerpo font-bold text-textPrimary">
          Modificaciones <span className="text-textSecondary font-semibold">({mods.length})</span>
        </h4>
        {hayTexto && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setVerTexto((v) => !v) }}
            aria-expanded={verTexto}
            className="text-nota font-semibold text-primary enlace-visible"
          >
            {verTexto ? 'Ocultar el detalle' : 'Ver el detalle de cada una'}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2 mb-3 text-nota">
        {diasTotales > 0 && (
          <span className="rounded-full bg-warning/15 text-warning font-semibold px-2.5 py-0.5">
            +{diasTotales.toLocaleString('es-CO')} días
            {pctDiasTotal != null && ` · +${pctDiasTotal}% del plazo`}
            {prorrogasTotales > 0 && ` · ${prorrogasTotales} prórroga${prorrogasTotales === 1 ? '' : 's'}`}
          </span>
        )}
        <span className="rounded-full bg-surface text-textSecondary px-2.5 py-0.5">
          {noCuadra ? 'Tras la última modificación' : 'Valor final'} <b className="font-semibold text-textPrimary">{formatCOP(valorFinal)}</b>
        </span>
      </div>

      <ol className="divide-y divide-border border-y border-border">
        {conAdicion.map((m) => (
          <li key={m.id} className="py-2">
            <div className="grid grid-cols-[5.5rem_1fr] sm:grid-cols-[6.5rem_1fr_auto] items-baseline gap-x-3 gap-y-1 text-nota">
              <span className="font-semibold text-textPrimary tabular-nums">{formatFechaCorta(m.fecha)}</span>
              <span className="flex flex-wrap gap-1.5">
                {m.efectiva === false ? (
                  m.dias > 0 && <span className="text-textSecondary">Declara +{m.dias.toLocaleString('es-CO')} días, pero no amplió el plazo</span>
                ) : (
                  m.diasMostrar > 0 && (
                    <span className="rounded-full bg-warning/15 text-warning font-semibold px-2 whitespace-nowrap">
                      +{m.diasMostrar.toLocaleString('es-CO')} días
                      {m.pctDias != null && <span className="font-normal"> · +{formatPct(m.pctDias, 0)}</span>}
                    </span>
                  )
                )}
                {m.adicionValor > 0 && (
                  <span className="rounded-full bg-danger/10 text-danger font-semibold px-2 whitespace-nowrap">
                    +{formatCOP(m.adicionValor)}
                    {m.pctValor != null && <span className="font-normal"> · +{formatPct(m.pctValor, 0)}</span>}
                  </span>
                )}
                {!(m.diasMostrar > 0) && !(m.adicionValor > 0) && !(m.efectiva === false && m.dias > 0) && (
                  <span className="text-textSecondary">Sin cambio de plazo ni de valor</span>
                )}
              </span>
              <span className="col-start-2 sm:col-start-auto text-textSecondary tabular-nums sm:text-right whitespace-nowrap">
                Queda en <b className="font-semibold text-textPrimary">{formatCOP(m.valorResultante)}</b>
              </span>
            </div>
            {verTexto && (
              <div className="mt-1 sm:ml-[7.25rem] text-nota text-textSecondary leading-relaxed">
                {m.efectiva === true && m.diasReales !== m.dias && <p>SECOP declara +{m.dias.toLocaleString('es-CO')} días.</p>}
                {m.razon && <p>{m.razon}</p>}
              </div>
            )}
          </li>
        ))}
      </ol>

      {noCuadra && (
        <p className="mt-3 border-l-2 border-warning pl-3 text-nota leading-snug text-textPrimary">
          Hoy SECOP registra este contrato por <b className="font-bold">{formatCOP(valorActual)}</b>,{' '}
          {valorActual > valorFinal ? 'más' : 'menos'} de lo que dejan estas modificaciones. El historial publicado no
          explica la diferencia: es algo que se le puede preguntar a la entidad.
        </p>
      )}

      {/* La fuente, en una línea; cómo leer la tabla, plegado. Era un
          párrafo de once líneas al final de cada detalle de contrato. */}
      <p className="mt-3 text-micro text-textSecondary">Fuente: SECOP II, modificaciones a contratos.</p>
      <Methodology>
        <strong>Valor del contrato</strong> es el total acumulado tras cada modificación, no lo
        adicionado en ella. El porcentaje de dinero se calcula sobre el valor que tenía el contrato
        justo antes; el de plazo, sobre el plazo original. Del total de dinero no se da porcentaje:
        este dataset no trae el valor anterior a la primera modificación.
        <br />
        <br />
        Los <strong>días</strong> de cada fila no son los que declara SECOP, sino lo que de verdad
        se movió la fecha de fin (si el declarado es distinto, se dice aparte, y las que no la
        movieron dicen «no amplió el plazo»). Sumados dan el total de arriba, el mismo que usan el
        resumen y la ficha.
      </Methodology>
    </div>
  )
}
