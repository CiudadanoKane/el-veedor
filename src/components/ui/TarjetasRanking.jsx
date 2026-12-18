// Piezas de las tarjetas de Rankings en el teléfono: una barra medida contra
// el primero de la lista, el botón «Ver detalle» y el recuadro de un contrato
// concreto (el más grande, la prórroga más larga) para poder revisarlo.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCOPCorto, formatCOPLista, formatFechaCorta } from '../../lib/formatters'
import { limpiarNombre } from '../../lib/textoVisible'
import { SecopLink } from './SecopLink'
import { nombreCorto } from '../../lib/nombreCorto'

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

// Podio proporcional de los tres primeros: 2.º · 1.º · 3.º, con la altura de
// cada columna proporcional a su cifra. Si el primero dobla al segundo se ve
// de inmediato; si van parejos, el podio sale casi plano, y eso también dice
// algo. Reemplaza a las barras contra el primero, que sugerían un 100% que no
// se sabía cuál era. filas: [{ nombre, valor, enlace (ruta) }], ya en orden.
export function Podio({ filas, formato, alto = 112 }) {
  const top = (filas || []).slice(0, 3)
  if (top.length < 2) return null
  const max = Math.max(...top.map((f) => f.valor))
  const orden = top.length === 3 ? [1, 0, 2] : [1, 0]
  const tonos = ['bg-primary', 'bg-primary/60', 'bg-primary/40']
  return (
    <div className="mb-4 max-w-lg grid gap-2 items-end" style={{ gridTemplateColumns: `repeat(${orden.length}, minmax(0, 1fr))` }} aria-label="Los tres primeros">
      {orden.map((idx) => {
        const f = top[idx]
        const h = max > 0 ? Math.max(10, Math.round((f.valor / max) * alto)) : 10
        return (
          <div key={idx} className="min-w-0 flex flex-col items-center text-center">
            {f.enlace ? (
              <Link
                to={f.enlace}
                title={f.nombre}
                className="block w-full text-micro sm:text-nota font-semibold text-textPrimary leading-tight line-clamp-2 enlace-visible break-words"
              >
                {nombreCorto(f.nombre)}
              </Link>
            ) : (
              <span title={f.nombre} className="block w-full text-micro sm:text-nota font-semibold text-textPrimary leading-tight line-clamp-2 break-words">
                {nombreCorto(f.nombre)}
              </span>
            )}
            <span className={`mt-1 tabular-nums font-extrabold leading-tight ${idx === 0 ? 'text-cuerpo text-primary' : 'text-nota text-textPrimary'}`}>
              {formato(f.valor)}
            </span>
            <div
              className={`crecer-alto mt-1.5 w-full rounded-t-lg ${tonos[idx]} flex items-start justify-center pt-1.5`}
              style={{ height: `${h}px` }}
            >
              <span className="text-micro font-bold text-white tabular-nums">{idx + 1}.º</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Cuánto le saca un puesto al siguiente: «1,4 veces el 2.º». Responde con un
// número lo que la barra solo insinuaba.
const SALTO = 1.3
export function VecesSiguiente({ valor, siguiente, puesto }) {
  if (!siguiente || siguiente <= 0 || !valor) return null
  const v = valor / siguiente
  // Solo donde hay un salto: en la mitad de la lista casi todo daba «1,0» o
  // «1,1 veces», que no dice nada y le quitaba fuerza a los saltos reales.
  if (v < SALTO) return null
  const texto = v >= 10 ? Math.round(v).toLocaleString('es-CO') : v.toLocaleString('es-CO', { maximumFractionDigits: 1, minimumFractionDigits: v < 1.95 ? 1 : 0 })
  return (
    <span className="inline-block px-2 py-0.5 rounded-full bg-primary/10 text-primary text-micro font-semibold tabular-nums whitespace-nowrap">
      {texto} veces el {puesto + 1}.º
    </span>
  )
}

// Cifra corta para el podio, que tiene un tercio del ancho: «$279 mil M»,
// «$1,5 bill.», en un solo renglón.
export function copPodio(v) {
  // Misma cifra que la tarjeta (formatCOPCorto), solo con la unidad abreviada:
  // el podio no puede decir «$1,1 bill.» si la tarjeta dice «$1,2 billones».
  return formatCOPCorto(v)
    .replace(/ billones?$/, ' bill.')
    .replace(/ mil millones$/, ' mil M')
    .replace(/ millones?$/, ' M')
}
