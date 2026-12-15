import { Icon } from '../ui/Icon'
import { formatPct, partirUnidad } from '../../lib/formatters'

// Piezas del Panorama ordenado por preguntas (laboratorio, dic 2026).
//
// Cada bloque contesta una pregunta con UNA cifra o frase grande; lo demás la
// acompaña. Las proporciones se dicen como "4 de cada 10" y, con un lugar
// elegido, junto al promedio del país: sin referencia, nadie sabe si 41% es
// mucho.

// La cifra o frase que contesta la pregunta del bloque.
export function Respuesta({ children, cifra, cargando }) {
  if (cargando) return <div className="h-10 w-64 bg-muted animate-pulse" />
  return (
    <div className="max-w-3xl">
      {cifra && <Grande valor={cifra} />}
      <p className="text-[1.25rem] sm:text-[1.375rem] leading-snug text-textPrimary mt-1">{children}</p>
    </div>
  )
}

function Grande({ valor }) {
  const [numero, unidad] = partirUnidad(String(valor))
  return (
    <div className="font-display font-extrabold tracking-[-0.04em] leading-none text-primary text-[2.75rem] sm:text-[3.25rem]">
      {numero}
      {unidad && <span className="text-[0.45em] tracking-normal font-bold">{' '}{unidad}</span>}
    </div>
  )
}

// Una proporción como barra de 0 a 100, con una marca para el promedio del
// país. Todas las barras del Panorama van en el mismo azul: el color no
// cambia de significado entre bloques; lo que se compara es el largo.
export function BarraComparada({ etiqueta, valor, pais, nota }) {
  if (valor == null) return null
  const ancho = Math.max(0, Math.min(100, valor))
  const marca = pais == null ? null : Math.max(0, Math.min(100, pais))
  const diferencia = pais == null ? null : valor - pais
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-cuerpo text-textPrimary">{etiqueta}</span>
        <span className="text-cuerpo font-bold tabular-nums text-textPrimary">{formatPct(valor)}</span>
      </div>
      <div className="relative h-3 bg-muted mt-1.5" aria-hidden="true">
        <div className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${ancho}%` }} />
        {marca != null && (
          <div
            className="absolute -top-1 -bottom-1 w-[3px] bg-textPrimary"
            style={{ left: `calc(${marca}% - 1.5px)` }}
          />
        )}
      </div>
      {(marca != null || nota) && (
        <div className="text-nota text-textSecondary mt-1 leading-snug">
          {marca != null && (
            <>
              Promedio del país: {formatPct(pais)}
              {Math.abs(diferencia) >= 1 && (
                <> · {Math.abs(diferencia).toLocaleString('es-CO', { maximumFractionDigits: 0 })} puntos {diferencia > 0 ? 'más' : 'menos'}</>
              )}
            </>
          )}
          {marca != null && nota && ' · '}
          {nota}
        </div>
      )}
    </div>
  )
}

// Una sola barra al 100% partida en sus componentes, con la leyenda debajo.
export function BarraPartida({ partes, total }) {
  if (!total) return null
  return (
    <div>
      <div className="flex h-4 w-full overflow-hidden bg-muted" aria-hidden="true">
        {partes.map((p) => (
          <div key={p.clave} style={{ width: `${(p.valor / total) * 100}%`, background: p.color }} />
        ))}
      </div>
      <ul className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-2">
        {partes.map((p) => (
          <li key={p.clave} className="flex items-start gap-2 text-cuerpo leading-snug">
            <span className="mt-1 h-3 w-3 shrink-0" style={{ background: p.color }} aria-hidden="true" />
            <span>
              <strong className="font-bold tabular-nums">{formatPct((p.valor / total) * 100)}</strong>{' '}
              {p.label}
              <span className="text-textSecondary"> · {p.valor.toLocaleString('es-CO')}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Enlaces que abren el desglose de un bloque, debajo de él.
export function Desgloses({ opciones, activa, onAlternar }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 mt-5">
      {opciones.map(([clave, texto]) => {
        const abierta = activa === clave
        return (
          <button
            key={clave}
            type="button"
            onClick={() => onAlternar(clave)}
            aria-expanded={abierta}
            className="toque inline-flex items-center gap-1 text-nota font-semibold text-primary enlace-visible"
          >
            {abierta ? 'Ocultar' : texto}
            <Icon
              name="chevronAbajo"
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${abierta ? 'rotate-180' : ''}`}
            />
          </button>
        )
      })}
    </div>
  )
}
