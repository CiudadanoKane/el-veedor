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
//
// El 429 (nos están frenando) espera más, o lo que pida Retry-After. Y toda
// pausa lleva un trozo al azar: si no, mil visitantes frenados a la vez
// volverían a pedir a la vez.
const PASAJEROS = new Set([429, 500, 502, 503, 504])
const PAUSAS = [800, 2500]
const PAUSAS_FRENADO = [4000, 10_000]
const PAUSA_MAXIMA = 20_000

function pausa(err, intento) {
  const base = err.status === 429 ? PAUSAS_FRENADO[intento] : PAUSAS[intento]
  return Math.min(PAUSA_MAXIMA, Math.max(base, (err.esperar || 0) * 1000)) * (1 + Math.random() / 2)
}

// En el navegador nadie espera más que esto, aunque la consulta no traiga su
// propio tope. Los scripts y las funciones de /api ponen el suyo.
const TOPE_NAVEGADOR_MS = typeof window === 'undefined' ? null : 90_000

async function pedir(url, tiempoMaximo = TOPE_NAVEGADOR_MS) {
  for (let intento = 0; ; intento++) {
    try {
      return await pedirUnaVez(url, tiempoMaximo)
    } catch (err) {
      const pasajero = PASAJEROS.has(err.status) || err.name === 'TypeError'
      if (!pasajero || intento >= PAUSAS.length) {
        // Para que React Query no repita encima (ver main.jsx): dos rondas de
        // tres eran seis peticiones por consulta, justo con la fuente saturada.
        err.deSocrata = true
        throw err
      }
      await new Promise((r) => setTimeout(r, pausa(err, intento)))
    }
  }
}

// `tiempoMaximo` (ms): abandonar la consulta si no responde.
async function pedirUnaVez(url, tiempoMaximo) {
  try {
    const res = await fetch(url, {
      headers: TOKEN ? { 'X-App-Token': TOKEN } : {},
      ...(tiempoMaximo && { signal: AbortSignal.timeout(tiempoMaximo) }),
    })
    if (!res.ok) {
      const err = new Error(`Socrata error ${res.status}: ${await res.text()}`)
      err.status = res.status
      err.esperar = Number(res.headers?.get?.('retry-after')) || 0
      throw err
    }
    return await res.json()
  } catch (err) {
    // El tope también corre mientras se lee la respuesta, no solo al pedirla.
    if (err?.name === 'TimeoutError') {
      throw Object.assign(new Error(`Socrata no respondió en ${tiempoMaximo / 1000} s`), { agotado: true })
    }
    throw err
  }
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
