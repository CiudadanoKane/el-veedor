import { useState } from 'react'
import { TONO } from '../../lib/tonos'
import { PALABRAS } from '../../lib/casosAprende'

// Tarjetas que se voltean al tocarlas: primero la palabra, después qué es.
export function Palabras() {
  const [abierta, setAbierta] = useState(null)
  return (
    <div className="mt-4 grid grid-flow-dense grid-cols-2 items-start gap-2.5 lg:grid-cols-3">
      {PALABRAS.map(([palabra, tono, significado]) => {
        const si = abierta === palabra
        const t = TONO[tono]
        return (
          <button
            key={palabra}
            type="button"
            aria-expanded={si}
            onClick={() => setAbierta(si ? null : palabra)}
            className={`flex w-full flex-col justify-between gap-2.5 rounded-xl p-4 text-left ${
              si ? `col-span-2 lg:col-span-1 lg:min-h-[118px] text-bg ${t.barra}` : `min-h-[118px] ${t.fondo}`
            }`}
          >
            <span className={`text-titulo-3 font-extrabold leading-tight ${si ? '' : t.texto}`}>{palabra}</span>
            <span className={si ? 'text-cuerpo font-semibold leading-snug' : 'text-nota font-semibold'}>{si ? significado : 'Ver qué es'}</span>
          </button>
        )
      })}
    </div>
  )
}
