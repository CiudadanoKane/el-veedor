// Piezas de las tarjetas de Rankings en el teléfono: una barra medida contra
// el primero de la lista, el botón «Ver detalle» y el recuadro de un contrato
// concreto (el más grande, la prórroga más larga) para poder revisarlo.

import { useState } from 'react'
import { formatCOPCorto, formatCOPLista, formatFechaCorta } from '../../lib/formatters'
import { limpiarNombre } from '../../lib/textoVisible'
import { SecopLink } from './SecopLink'

// Barra contra el primero de la lista: en un ranking de 30, medida contra el
// total del lugar casi todas quedaban vacías y se veían iguales.
export function BarraRelativa({ valor, maximo, tono = 'bg-primary' }) {
  const w = maximo > 0 ? Math.max(1.5, Math.min(100, (valor / maximo) * 100)) : 0
  return (
    <div className="pista-pais relative h-3 bg-surface rounded-full" aria-hidden="true">
      <div className={`crecer absolute inset-y-0 left-0 rounded-full ${tono}`} style={{ width: `${w}%` }} />
    </div>
  )
}

// «Ver detalle» que se abre dentro de la tarjeta. `children` es una función
// que recibe si está abierto, para que las consultas corran solo al abrir.
export function DetalleDesplegable({ children }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="mt-2 text-nota font-semibold text-primary inline-flex items-center gap-1"
      >
        {abierto ? 'Ocultar detalle' : 'Ver detalle'}
        <span aria-hidden="true" className={`text-[9px] transition-transform ${abierto ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {abierto && (
        <div data-sin-clic className="mt-2 pt-2 border-t border-border">
          {children(abierto)}
        </div>
      )}
    </>
  )
}

// Filas «dato — cifra» del detalle.
export function FilasDetalle({ filas }) {
  return (
    <dl className="m-0 space-y-1 text-nota">
      {filas.filter(Boolean).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3">
          <dt className="text-textSecondary min-w-0 flex-1">{k}</dt>
          <dd className="m-0 max-w-[55%] font-semibold text-textPrimary tabular-nums text-right">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

// Recuadro de un contrato: qué es, quién, cuánto, cuándo y el enlace a SECOP.
// `cifra` va junto al título en ámbar (p. ej. «181 días» o el valor).
export function ContratoDestacado({ titulo, cifra, contrato, cargando, error, mostrar = 'entidad' }) {
  const quien = mostrar === 'contratista' ? contrato?.contractorName : contrato?.entityName
  return (
    <div className="mt-2.5 rounded-lg bg-surface px-3 py-2.5 text-nota">
      <p className="m-0 font-semibold text-textPrimary">
        {titulo}{cifra ? <>: <span className="text-warning tabular-nums">{cifra}</span></> : ''}
      </p>
      {cargando && <p className="m-0 mt-1 text-textSecondary">Buscando el contrato…</p>}
      {error && <p className="m-0 mt-1 text-textSecondary">No se pudo consultar el contrato.</p>}
      {contrato && (
        <>
          <p className="m-0 mt-1 text-textSecondary leading-snug line-clamp-2">
            {contrato.description || 'Sin objeto registrado'}
          </p>
          <p className="m-0 mt-1 text-textSecondary leading-snug">
            {limpiarNombre(quien)} · {formatCOPCorto(contrato.contractValue)}
            {contrato.startDate && contrato.endDate && <> · {formatFechaCorta(contrato.startDate)} a {formatFechaCorta(contrato.endDate)}</>}
          </p>
          {contrato.processUrl && <div className="mt-1.5"><SecopLink url={contrato.processUrl} /></div>}
        </>
      )}
    </div>
  )
}

// Lista corta «nombre — valor» (a quién le contrata, quién le contrata).
export function TopTres({ titulo, filas }) {
  if (!filas?.length) return null
  // Una sola unidad en la lista: «$119 mil millones» junto a «$49.593 millones»
  // se leía como si el segundo fuera más.
  const cop = formatCOPLista(filas.map((f) => f.valor))
  return (
    <div className="mt-2.5 text-nota">
      <p className="m-0 font-semibold text-textPrimary">{titulo}</p>
      <ol className="m-0 mt-1 p-0 list-none space-y-0.5">
        {filas.map((f, idx) => (
          <li key={idx} className="flex justify-between gap-3">
            <span className="min-w-0 flex-1 text-textSecondary leading-snug">
              {idx + 1}. {limpiarNombre(f.nombre) || '(sin nombre)'}
              {f.publica && (
                <span className="ml-1.5 inline-block align-middle px-1.5 rounded-full bg-primary/10 text-primary text-micro font-semibold whitespace-nowrap">
                  Entidad pública
                </span>
              )}
            </span>
            <span className="shrink-0 font-semibold text-textPrimary tabular-nums">{cop(f.valor)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
