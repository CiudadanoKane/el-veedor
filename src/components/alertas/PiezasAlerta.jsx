import { EnlaceContratista } from '../ui/EnlacePerfil'
import { formatCOP, formatPct, humanDuration } from '../../lib/formatters'

// Piezas de las pestañas de Alertas con el estilo de tarjetas del sitio:
//  - el renglón de controles que se lee como frase,
//  - la barra de tramos que filtra la lista al tocarla,
//  - la barra «pactado + añadido» de las adiciones,
//  - y el cuerpo de la tarjeta de cada contrato en el teléfono, donde la cifra
//    grande es LA DE LA ALERTA (cuánto hace que venció, cuánto creció), no el
//    valor del contrato, que en todas las pestañas se veía igual.

export const CLASE_SELECT = `bg-bg border-0 rounded-full pl-3 pr-7 py-1.5 font-semibold text-textPrimary cursor-pointer
  ring-1 ring-border hover:ring-primary/50 focus:ring-2 focus:ring-primary focus:outline-none max-w-full`

export function Selector({ id, etiqueta, value, onChange, opciones }) {
  return (
    <>
      <label className="sr-only" htmlFor={id}>{etiqueta}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={CLASE_SELECT}>
        {opciones.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </>
  )
}

// «Los 100 de mayor valor en SECOP II»: un renglón en vez de tres filas de
// botones antes del primer contrato.
export function FraseControl({ children, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-2 text-cuerpo text-textSecondary ${className}`}>
      {children}
    </div>
  )
}

// Barra partida en tramos que también es el filtro: tocar un tramo deja solo
// esos contratos en la lista. El tramo elegido va pleno y los demás tenues.
export function BarraFiltro({ partes, valor, onChange, todos }) {
  const total = partes.reduce((s, p) => s + (p.v ?? 0), 0)
  if (!total) return null
  const elegido = (k) => valor === 'todos' || valor === k
  return (
    <div className="mt-4">
      <div className="flex h-4 rounded-full overflow-hidden bg-surface gap-[2px]" role="group" aria-label="Filtrar por tramo">
        {partes.map((p) => (p.v > 0 ? (
          <button
            key={p.k}
            type="button"
            onClick={() => onChange(valor === p.k ? 'todos' : p.k)}
            aria-pressed={valor === p.k}
            title={`${p.label}: ${p.v.toLocaleString('es-CO')}`}
            className={`crecer ${p.color} transition-opacity ${elegido(p.k) ? '' : 'opacity-25'}`}
            style={{ width: `${(p.v / total) * 100}%` }}
          />
        ) : null))}
      </div>
      <div className={`mt-1.5 grid gap-1 text-nota ${partes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {partes.map((p) => (
          <button
            key={p.k}
            type="button"
            onClick={() => onChange(valor === p.k ? 'todos' : p.k)}
            aria-pressed={valor === p.k}
            className={`text-left rounded-lg -mx-1 px-1 py-1 transition-colors ${valor === p.k ? 'bg-surface ring-1 ring-border' : 'hover:bg-surface'} ${elegido(p.k) ? '' : 'opacity-60'}`}
          >
            <span className={`inline-block h-2.5 w-2.5 rounded-sm mr-1.5 align-middle ${p.color}`} />
            <b className="font-bold tabular-nums text-textPrimary">{p.v.toLocaleString('es-CO')}</b>
            <span className="block text-textSecondary leading-snug">{p.label}</span>
          </button>
        ))}
      </div>
      {todos && (
        <p className="mt-1 text-nota text-textSecondary">
          Toca un tramo para ver solo esos{valor !== 'todos' && (
            <> · <button type="button" onClick={() => onChange('todos')} className="font-semibold text-primary enlace-visible">ver todos</button></>
          )}.
        </p>
      )}
    </div>
  )
}

// Lo pactado y lo añadido en una barra: el ojo ve de inmediato si el contrato
// creció un poco o se multiplicó.
export function BarraCrecimiento({ base, extra, tonoExtra = 'bg-warning', etiquetaBase = 'Pactado', etiquetaExtra = 'Añadido', fmt = (x) => x }) {
  if (!(base > 0) || !(extra > 0)) return null
  const total = base + extra
  return (
    <div className="mt-2">
      <div className="flex h-3 rounded-full overflow-hidden bg-surface gap-[2px]" aria-hidden="true">
        <div className="crecer bg-primary/70" style={{ width: `${(base / total) * 100}%` }} />
        <div className={`crecer ${tonoExtra}`} style={{ width: `${(extra / total) * 100}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-3 text-nota text-textSecondary">
        <span><span className="inline-block h-2 w-2 rounded-sm bg-primary/70 mr-1 align-middle" />{etiquetaBase} <b className="font-semibold text-textPrimary tabular-nums">{fmt(base)}</b></span>
        <span className="text-right"><span className={`inline-block h-2 w-2 rounded-sm ${tonoExtra} mr-1 align-middle`} />{etiquetaExtra} <b className="font-semibold text-textPrimary tabular-nums">{fmt(extra)}</b></span>
      </div>
    </div>
  )
}

// Cifra de la alerta en la tarjeta del contrato.
export function CifraAlerta({ children, tono = 'text-danger', resto }) {
  return (
    <p className="m-0 leading-tight">
      <span className={`text-titulo-2 font-extrabold tabular-nums ${tono}`}>{children}</span>
      {resto && <span className="ml-1.5 text-cuerpo text-textPrimary">{resto}</span>}
    </p>
  )
}

export function LineaContratista({ r }) {
  if (!r.contractorName && !r.contractorId) return null
  return (
    <p className="m-0 mt-1.5 text-nota text-textSecondary leading-snug">
      Contratista: <EnlaceContratista nombre={r.contractorName || 'Sin nombre'} documento={r.contractorId} />
    </p>
  )
}

export function dur(d) {
  if (d == null) return '—'
  if (d < 60) return `${d.toLocaleString('es-CO')} ${d === 1 ? 'día' : 'días'}`
  return humanDuration(d)
}

export const pctTexto = (p) => `+${formatPct(p, 0)}`
export { formatCOP }

// Barra partida solo informativa (no filtra): cómo se reparte un total.
export function BarraReparto({ partes }) {
  const total = partes.reduce((s, p) => s + (p.v ?? 0), 0)
  if (!total) return null
  return (
    <div className="mt-4">
      <div className="flex h-4 rounded-full overflow-hidden bg-surface gap-[2px]" aria-hidden="true">
        {partes.map((p) => (p.v > 0 ? (
          <div key={p.k} className={`crecer ${p.color}`} style={{ width: `${(p.v / total) * 100}%` }} />
        ) : null))}
      </div>
      <ul className="mt-1.5 grid gap-1 text-nota" style={{ gridTemplateColumns: `repeat(${partes.length}, minmax(0, 1fr))` }}>
        {partes.map((p) => (
          <li key={p.k}>
            <span className={`inline-block h-2.5 w-2.5 rounded-sm mr-1.5 align-middle ${p.color}`} />
            <b className="font-bold tabular-nums">{(p.v ?? 0).toLocaleString('es-CO')}</b>
            <span className="block text-textSecondary leading-snug">{p.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Si la consulta del resumen falla (datos.gov.co a veces tarda o se cae), la
// tarjeta lo dice y deja reintentar, en vez de quedarse solo con la pregunta.
export function ErrorResumen({ q }) {
  if (!q?.isError) return null
  return (
    <p className="m-0 text-cuerpo text-textSecondary">
      No se pudo cargar esta cifra desde datos.gov.co.{' '}
      <button type="button" onClick={() => q.refetch()} className="font-semibold text-primary enlace-visible">
        Reintentar
      </button>
    </p>
  )
}
