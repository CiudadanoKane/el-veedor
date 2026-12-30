import { useQuery } from '@tanstack/react-query'
import { adaptList } from '../adapters/secop2Adapter'
import { adaptList as adaptListSecop1 } from '../adapters/secop1Adapter'
import {
  valorOriginalDe, clasificarAdicion, detectarErrorDigitacion, plazoDelContrato,
} from '../lib/adiciones'
import { adicionesCosto } from '../lib/adicionesCosto.js'
import { adicionesTiempo, prevalenciaAdicionTiempo, adicionesAmbas } from '../lib/adicionesPlazo.js'

// Sin filtro, las listas nacionales salen del precálculo diario
// (public/adiciones-ambitos/_*-nacional.json, que escribe
// scripts/calcular-adiciones.mjs): en vivo tardaban entre 22 y 124 s.
const usarNacional = (filters, combinacion = true) =>
  !import.meta.env.DEV && combinacion && !filters.department && !filters.city && !filters.entity

// null si falta: la reescritura de vercel.json devuelve index.html con 200,
// res.json() falla y quien llama consulta en vivo.
async function leerNacional(archivo) {
  const res = await fetch(`/adiciones-ambitos/${archivo}.json`).catch(() => null)
  return res?.ok ? res.json().catch(() => null) : null
}

// Las reglas de qué cuenta como adición viven en lib/adiciones.js, compartidas
// con el precálculo en lote (scripts/calcular-adiciones.mjs) para que el mapa y
// el ranking no puedan contradecir a esta sección.
export { detectarErrorDigitacion }

// Contratos con más días adicionados al plazo (campo directo y confiable).
//
// LAS DOS FUENTES. SECOP I tiene su propio campo directo de días adicionados
// (`tiempo_adiciones_en_dias`), y el adaptador ya lo traduce al mismo `daysAdded`
// que usa SECOP II, así que el cálculo del porcentaje de abajo sirve igual para
// las dos sin tocarlo. Dejarlo fuera escondía 165.368 contratos que crecieron en
// plazo — medido contra la API en ago 2026.
//
// Se piden en paralelo y se mezclan aquí, mismo patrón que el buscador. Cada una
// trae su top `limit` y luego se ordena el conjunto: no es lo mismo que pedir el
// top global —una fuente podría copar la lista—, pero pedir de más y recortar es
// exactamente lo que hace falta para que el resultado sea el top real de la
// unión, siempre que ninguna fuente aporte más de `limit` filas al resultado
// final. Es barato: la lista de SECOP I tarda 139 ms en el ámbito nacional
// (`tiempo_adiciones_en_dias` está indexado), frente a los 119 s que costaría el
// agregado de prevalencia — ver usePrevalenciaAdicionTiempo.
// Una prórroga de más de diez veces el plazo original Y de más de un año casi
// siempre es una fecha de fin mal escrita, no una prórroga: un apoyo a la
// gestión de $4,1 millones en Ibagué pasó de 91 días a 10 años (+3.648 días) y
// Señales lo daba como hallazgo (nov 2026). No se saca de la lista —más de diez
// veces por sí solo pasa en 13.401 contratos, muchos reales—: se marca, en la
// tabla y en la nota, para que no se lea como un caso.
export function posibleErrorDePlazo({ pctAdicion, diasAcumulados }) {
  return pctAdicion != null && pctAdicion >= 1000 && (diasAcumulados || 0) >= 365
}

export function useAdicionesTiempo(filters = {}, limit = 50, orden = 'dias') {
  return useQuery({
    queryKey: ['adiciones', 'tiempo', filters, limit, orden],
    queryFn: async () => {
      const json = usarNacional(filters, limit === 50) && await leerNacional('_plazo-nacional')
      return json?.[orden] ?? adicionesTiempo(filters, limit, orden)
    },
    select: ({ filas2, filas1, historial, base }) => {
      const porContrato = new Map(historial || [])
      const porProceso = new Map(base || [])
      const contracts = [...adaptList(filas2), ...adaptListSecop1(filas1)]

      const enriquecidos = contracts.map((c) => {
        // Mismo cálculo que la ficha desplegada, con la misma función y los
        // mismos datos: el fin original se reconstruye del historial y de ahí
        // salen las dos cifras. Sin historial se cae al campo de SECOP.
        const plazo = plazoDelContrato({
          modificaciones: porContrato.get(c.id),
          inicio: c.startDate,
          fin: c.endDate,
          diasCampo: c.daysAdded,
        })
        const { diasAcumulados, plazoOriginal } = plazo
        const pctAdicion =
          plazoOriginal > 0 ? Math.round(((diasAcumulados || 0) / plazoOriginal) * 100) : null

        // Valor inicial del contrato, para poder mostrarlo al lado del actual:
        // "creció a $280 mil millones" no dice nada sin saber desde cuánto.
        const original = valorOriginalDe(porProceso.get(c.processId))
        const clas = original ? clasificarAdicion(c.contractValue, original.valor) : null

        return {
          ...c,
          diasAcumulados,
          // Las prórrogas que de verdad movieron la fecha de fin, no cuántas
          // filas trae el historial: ver prorrogasEfectivas.
          prorrogas: plazo.prorrogas,
          plazoOriginal,
          pctAdicion,
          posibleError: posibleErrorDePlazo({ pctAdicion, diasAcumulados }),
          valorOriginal: original?.valor ?? null,
          // Solo se publica como adición lo que pasa las guardas compartidas
          // (múltiplos de digitación, crecimientos imposibles).
          adicionValor: clas && !clas.motivo ? clas.adicion : null,
          pctValor: clas && !clas.motivo ? clas.pctAdicion : null,
        }
      })

      // El orden se rehace sobre la unión —si no, saldría SECOP II entero y
      // SECOP I detrás— y ahora con los días REALES, no con el campo: un
      // contrato con diez prórrogas encadenadas ya no queda por debajo de uno
      // con una sola prórroga grande.
      const clave = orden === 'valor' ? 'contractValue' : 'diasAcumulados'
      return enriquecidos
        .sort((a, b) => (b[clave] ?? 0) - (a[clave] ?? 0))
        .slice(0, limit)
    },
  })
}

// Qué tan extendido está el problema, no solo quiénes son los peores casos.
// Antes esto vivía en una pestaña aparte ("Adición de tiempo excesiva") con un
// selector que generaba tres listas —Más del 50%/100%/200%— casi idénticas: al
// ser umbrales acumulativos (no bandas), un contrato con 300% de adición
// aparecía en las tres, y el tope de cada lista terminaba siendo el mismo
// puñado de casos extremos. Se unificó (ago 2026): la lista de arriba ya
// muestra el detalle con su color por magnitud; esto solo da la cifra de
// cuántos contratos cruzan cada umbral, en una sola consulta.
// SOLO SECOP II, a diferencia de la lista de arriba, y no por descuido: el
// agregado equivalente en SECOP I tarda 119 s en el ámbito nacional (medido ago
// 2026; con un departamento activo baja a 608 ms). No cabe en vivo, y hacerlo
// depender del filtro haría que la misma cifra midiera cosas distintas según
// dónde estés parado, que es peor que declarar el alcance. La sección lo dice.
export function usePrevalenciaAdicionTiempo(filters = {}) {
  return useQuery({
    queryKey: ['adiciones', 'tiempo', 'prevalencia', filters],
    queryFn: async () => {
      const json = usarNacional(filters) && await leerNacional('_plazo-nacional')
      return json?.prevalencia ?? prevalenciaAdicionTiempo(filters)
    },
    select: (rows) => {
      const r = rows[0] || {}
      return {
        total: parseInt(r.total ?? 0, 10),
        mas50: parseInt(r.mas50 ?? 0, 10),
        mas100: parseInt(r.mas100 ?? 0, 10),
        mas200: parseInt(r.mas200 ?? 0, 10),
      }
    },
  })
}


export function useAdicionesAmbas(filters = {}, limit = 250) {
  return useQuery({
    queryKey: ['adiciones', 'ambas', filters, limit],
    queryFn: async () => {
      const json = usarNacional(filters, limit === 250) && await leerNacional('_ambas-nacional')
      return json?.filas ? json : adicionesAmbas(filters, limit)
    },
  })
}

export function useAdicionesCosto(filters = {}, limit = 150) {
  return useQuery({
    queryKey: ['adiciones', 'costo', filters, limit],
    queryFn: async () => {
      const json = usarNacional(filters, limit === 150) && await leerNacional('_costo-nacional')
      return json?.adiciones ? json : adicionesCosto(filters, limit)
    },
  })
}
