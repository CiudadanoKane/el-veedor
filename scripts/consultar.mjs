// Consultas a Socrata para los cálculos diarios de GitHub Actions.
//
// Cada script tenía su copia con cuatro intentos y 18 s de espera en total
// (3 + 6 + 9). El 29 y el 30 dic 2026 datos.gov.co respondió 500 y 503 por más
// tiempo que eso, y se perdió el barrido entero de sectores y de contratistas
// después de leer millones de filas. Aquí se espera hasta 8 minutos.
//
// Un 4xx (consulta mal escrita, clave rechazada) no se repite: no se arregla
// esperando.

export const ESPERAS_MS = [5_000, 15_000, 45_000, 120_000, 300_000]
// fetch de Node corta solo a los 300 s sin cabecera; esto cubre también el cuerpo.
const TOPE_MS = 290_000

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const pasajero = (e) => !e.estado || e.estado === 408 || e.estado === 429 || e.estado >= 500

export async function conReintentos(fn, { esperas = ESPERAS_MS, avisar = console.error } = {}) {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= esperas.length || !pasajero(e)) throw e
      avisar(`  intento ${i + 1} falló (${String(e.message).slice(0, 160)}); se repite en ${esperas[i] / 1000} s`)
      await dormir(esperas[i])
    }
  }
}

export function errorHttp(estado, cuerpo) {
  return Object.assign(new Error(`HTTP ${estado}: ${String(cuerpo).slice(0, 200)}`), { estado })
}

export function crearConsultar(base, token) {
  return (dataset, soql) => conReintentos(async () => {
    const res = await fetch(`${base}/${dataset}.json?${new URLSearchParams({ $query: soql })}`, {
      headers: token ? { 'X-App-Token': token } : {},
      signal: AbortSignal.timeout(TOPE_MS),
    })
    if (!res.ok) throw errorHttp(res.status, await res.text())
    return res.json()
  })
}
