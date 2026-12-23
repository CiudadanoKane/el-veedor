import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CLAVE, POR_DEFECTO, esPorDefecto, leerEleccion } from '../lib/columnasInvestigar'

// El dispositivo puede no dejar guardar (modo privado): la elección sigue
// funcionando en la URL durante la visita.
function guardada() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || 'null')
    return g ? leerEleccion(g.cols, g.fija) : null
  } catch { return null }
}

function escribir(params, e) {
  const n = new URLSearchParams(params)
  if (esPorDefecto(e)) { n.delete('cols'); n.delete('fija') }
  else {
    n.set('cols', e.cols.join(','))
    if (e.fija) n.set('fija', e.fija)
    else n.delete('fija')
  }
  return n
}

export function useColumnasInvestigar() {
  const [params, setParams] = useSearchParams()
  const cols = params.get('cols')
  const fija = params.get('fija')
  const eleccion = useMemo(() => leerEleccion(cols, fija) ?? guardada() ?? POR_DEFECTO, [cols, fija])
  const elegir = (e) => {
    try {
      if (esPorDefecto(e)) localStorage.removeItem(CLAVE)
      else localStorage.setItem(CLAVE, JSON.stringify({ cols: e.cols.join(','), fija: e.fija }))
    } catch { /* sin almacenamiento: queda en la URL */ }
    setParams((prev) => escribir(prev, e), { replace: true })
  }
  return [eleccion, elegir]
}

// Lo recordado en el dispositivo pasa a la URL, para que «Compartir» lleve la
// tabla que se está viendo. Espera a que se interprete la frase de la barra
// (ia=1): dos cambios de URL en el mismo instante se pisan.
export function useColumnasEnLaUrl(activo) {
  const [params, setParams] = useSearchParams()
  const falta = activo && !params.get('cols') && params.get('ia') !== '1'
  useEffect(() => {
    const g = falta ? guardada() : null
    if (g && !esPorDefecto(g)) setParams((prev) => escribir(prev, g), { replace: true })
  }, [falta, setParams])
}
