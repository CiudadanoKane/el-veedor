import { useEffect, useMemo, useRef, useState } from 'react'
import { useFilters } from '../../context/FiltersContext'
import { useGeo } from '../../hooks/useGeoOptions'
import { nombreCiudad } from '../../lib/nombreLugar'
import { buscarLugares } from '../../lib/interpretacion'
import { Icon } from '../ui/Icon'

// El lugar, dentro de Investigar: se escribe «mala» y se toca Malambo, sin
// pasar primero por el departamento. Es el mismo filtro de la barra de arriba
// (departamento y ciudad en la URL), así que los dos siempre dicen lo mismo.

function BuscadorLugar({ elegir, autoFocus = false }) {
  const { filters } = useFilters()
  const geo = useGeo()
  const [texto, setTexto] = useState('')
  const dep = filters.department
  const opciones = useMemo(() => {
    if (texto.trim()) return buscarLugares(geo.data, texto)
    // Sin escribir: las ciudades del departamento puesto, o los departamentos.
    const { departamentos = [], ciudadesPorDepartamento = {} } = geo.data || {}
    return dep
      ? [{ department: dep, city: '' }, ...(ciudadesPorDepartamento[dep] || []).map((city) => ({ department: dep, city }))]
      : departamentos.map((department) => ({ department, city: '' }))
  }, [geo.data, texto, dep])
  const puesto = (o) => o.department === filters.department && o.city === filters.city

  return (
    <div>
      <div className="flex items-center gap-2 rounded-xl bg-surface px-3 ring-1 ring-border focus-within:ring-2 focus-within:ring-primary">
        <Icon name="lupa" className="h-4 w-4 shrink-0 text-textSecondary" strokeWidth={2} />
        <input
          type="text"
          autoFocus={autoFocus}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            // Enter elige el primero; no envía el formulario de filtros.
            e.preventDefault()
            if (texto.trim() && opciones[0]) elegir(opciones[0])
          }}
          aria-label="Escribe un municipio o departamento"
          placeholder="Municipio o departamento"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-lectura focus:outline-none"
        />
      </div>
      <ul className="mt-2 max-h-56 overflow-y-auto overscroll-contain">
        {!texto.trim() && (dep || filters.city) && (
          <li>
            <button type="button" onClick={() => elegir({ department: '', city: '' })} className="block w-full rounded-lg px-3 py-2.5 text-left text-cuerpo font-semibold text-primary hover:bg-surface">
              Todo el país
            </button>
          </li>
        )}
        {geo.isLoading && <li className="px-3 py-2.5 text-cuerpo text-textSecondary">Cargando lugares…</li>}
        {geo.isError && <li className="px-3 py-2.5 text-cuerpo text-textSecondary">No se pudo cargar la lista de lugares.</li>}
        {opciones.map((o) => (
          <li key={`${o.department}|${o.city}`}>
            <button
              type="button"
              onClick={() => elegir(o)}
              aria-current={puesto(o) || undefined}
              className={`flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-cuerpo hover:bg-surface ${puesto(o) ? 'bg-primary/10 font-bold text-primary' : ''}`}
            >
              <span className="min-w-0">{o.city ? nombreCiudad(o.city, o.department) : o.department}</span>
              <span className="shrink-0 text-nota font-normal text-textSecondary">{o.city ? (texto.trim() ? o.department : '') : dep && !texto.trim() ? 'todo el departamento' : 'departamento'}</span>
            </button>
          </li>
        ))}
        {geo.data && texto.trim() && !opciones.length && (
          <li className="px-3 py-2.5 text-cuerpo text-textSecondary">Ningún municipio se llama así.</li>
        )}
      </ul>
    </div>
  )
}

// El botón negro del lugar, junto a los filtros puestos, y su lista.
export function SelectorLugar({ cambiar }) {
  const { filters } = useFilters()
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  const boton = useRef(null)
  const nombre = filters.city ? nombreCiudad(filters.city, filters.department) : filters.department || 'Todo el país'
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false) }
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus() } }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])
  return (
    <div ref={caja} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-label={`Lugar: ${nombre}. Cambiar`}
        className="inline-flex items-center gap-1.5 rounded-md bg-textPrimary px-2.5 py-1.5 text-nota font-bold text-bg"
      >
        <Icon name="lugar" className="h-3.5 w-3.5" strokeWidth={2.2} />{nombre}
        <Icon name="chevron" className={`h-3 w-3 transition-transform ${abierto ? '-rotate-90' : 'rotate-90'}`} strokeWidth={3} />
      </button>
      {abierto && (
        <div className="absolute left-0 top-full z-10 mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl bg-bg p-3 shadow-[0_0_0_1px_rgb(var(--c-border)),0_14px_36px_-10px_rgb(0_0_0/0.4)]">
          <BuscadorLugar autoFocus elegir={(o) => { cambiar({ departamento: o.department, ciudad: o.city }); setAbierto(false) }} />
        </div>
      )}
    </div>
  )
}
