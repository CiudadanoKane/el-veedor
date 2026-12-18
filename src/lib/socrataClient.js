// import.meta.env solo existe en Vite (navegador). Las funciones serverless de
// /api corren en Node puro: ahí BASE cae a la misma variable pública (no es
// secreta), pero TOKEN solo se lee de SOCRATA_TOKEN, sin prefijo VITE_, para
// que nunca quede incrustado en el JS del cliente.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {}
const nodeEnv = (typeof process !== 'undefined' && process.env) || {}

const BASE = env.VITE_SOCRATA_BASE || nodeEnv.SOCRATA_BASE || nodeEnv.VITE_SOCRATA_BASE
const TOKEN = env.VITE_SOCRATA_TOKEN || nodeEnv.SOCRATA_TOKEN

// datos.gov.co responde a veces 502/503/504 en menos de un segundo y a la
// siguiente consulta responde bien. Sin reintento, el buscador mostraba solo
// SECOP I ("Algunas consultas a SECOP no respondieron") porque había fallado
// la consulta principal de SECOP II (dic 2026). Se reintenta dos veces, con
// pausa creciente; un tiempo agotado no se reintenta: ya se esperó bastante.
const PASAJEROS = new Set([429, 500, 502, 503, 504])
const PAUSAS = [800, 2500]

async function pedir(url, tiempoMaximo) {
  for (let intento = 0; ; intento++) {
    try {
      return await pedirUnaVez(url, tiempoMaximo)
    } catch (err) {
      const pasajero = PASAJEROS.has(err.status) || err.name === 'TypeError'
      if (!pasajero || intento >= PAUSAS.length) throw err
      await new Promise((r) => setTimeout(r, PAUSAS[intento]))
    }
  }
}

// `tiempoMaximo` (ms): abandonar la consulta si no responde. Sin él, se
// espera lo que tarde.
async function pedirUnaVez(url, tiempoMaximo) {
  const res = await fetch(url, {
    headers: TOKEN ? { 'X-App-Token': TOKEN } : {},
    ...(tiempoMaximo && { signal: AbortSignal.timeout(tiempoMaximo) }),
  }).catch((err) => {
    if (err?.name === 'TimeoutError') throw new Error(`Socrata no respondió en ${tiempoMaximo / 1000} s`)
    throw err
  })
  if (!res.ok) {
    const err = new Error(`Socrata error ${res.status}: ${await res.text()}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

// Consulta con SoQL completo en un solo parámetro ($query).
export async function socrataQuery(datasetId, soql, { tiempoMaximo } = {}) {
  const params = new URLSearchParams({ $query: soql })
  return pedir(`${BASE}/${datasetId}.json?${params}`, tiempoMaximo)
}

// Búsqueda de texto completo ($q). Va por parámetros separados porque $q no se
// puede mezclar con $query, y usa el índice de texto de Socrata, mucho más
// rápido que caseless_contains sobre campos de texto largo.
export async function socrataBusqueda(datasetId, { q, where, select, group, order, limit, offset, tiempoMaximo }) {
  const params = new URLSearchParams()
  if (q) params.set('$q', q)
  if (where) params.set('$where', where)
  if (select) params.set('$select', select)
  if (group) params.set('$group', group)
  if (order) params.set('$order', order)
  if (limit) params.set('$limit', String(limit))
  if (offset) params.set('$offset', String(offset))
  return pedir(`${BASE}/${datasetId}.json?${params}`, tiempoMaximo)
}
