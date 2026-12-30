import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'

const combinar = (rs) => ({ datos: rs.map((r) => r.data), fallos: rs.map((r) => r.isError) })

// Varias consultas de una misma ficha, cada una por su lado. Con un solo
// Promise.all, la más lenta retenía la página entera: SECOP contesta casi
// siempre en medio segundo, pero de vez en cuando una consulta se va a 17 s
// (dic 2026). `claves` debe ser una constante del módulo.
//
// Devuelve `datos` y `estado` por clave; el estado es 'cargando', 'fallo' o
// null (listo). Lo pinta <Parte> (Tarjetas.jsx).
export function usePartes(prefijo, claves, consultas, enabled = true) {
  const r = useQueries({
    queries: claves.map((k) => ({ queryKey: [...prefijo, k], queryFn: consultas[k], enabled })),
    combine: combinar,
  })
  return useMemo(() => ({
    datos: Object.fromEntries(claves.map((k, i) => [k, r.datos[i]])),
    estado: Object.fromEntries(claves.map((k, i) => [k, r.datos[i] !== undefined ? null : r.fallos[i] ? 'fallo' : 'cargando'])),
  }), [claves, r])
}
