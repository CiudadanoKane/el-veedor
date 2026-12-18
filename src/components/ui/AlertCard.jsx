import { Methodology } from './Methodology'
import { Modulo, Cifra } from './Tarjetas'

// Tarjeta de alerta con el estilo de tarjetas del sitio (dic 2026): la
// pregunta arriba, la cifra grande que la contesta y lo que está en juego en
// una línea; la metodología y la lista van debajo, fuera de la tarjeta.
//
// El `title` ya no se pinta: repetía el nombre de la pestaña («Ver: Fechas
// imposibles» y debajo «Fechas inconsistentes»). Se conserva en la firma para
// no tocar cada alerta.
export function AlertCard({
  icon,
  question,
  count,
  valueAtRisk,
  tone = 'danger',
  methodology,
  countQuery,
  unidad,
  children,
}) {
  const cargando = count == null && !countQuery?.isError
  return (
    <div>
      <Modulo pregunta={question} tono={tone} icono={icon}>
        {countQuery?.isError ? (
          <p className="m-0 text-cuerpo text-textSecondary">
            No se pudo cargar esta cifra desde datos.gov.co.{' '}
            <button type="button" onClick={() => countQuery.refetch()} className="font-semibold text-primary enlace-visible">
              Reintentar
            </button>
          </p>
        ) : cargando ? (
          <div className="h-9 w-48 bg-border/60 animate-pulse rounded" />
        ) : (
          <>
            <Cifra tono={tone}>{count.toLocaleString('es-CO')}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">
              {unidad ?? (count === 1 ? 'contrato' : 'contratos')}
              {valueAtRisk && <> · <b className="font-bold">{valueAtRisk}</b></>}
            </p>
          </>
        )}
      </Modulo>
      {methodology && <Methodology>{methodology}</Methodology>}
      <div className="mt-4">{children}</div>
    </div>
  )
}
