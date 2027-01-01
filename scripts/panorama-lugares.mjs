// Resumen diario del Panorama de los departamentos y las ciudades con más
// contratos (public/adiciones-ambitos/_panorama-<lugar>.json).
//
// Por qué: esos resúmenes vivían solo en el CDN, que se borra en cada
// publicación, así que la primera visita a cada lugar esperaba a SECOP. El 30
// de diciembre de 2026 Atlántico falló dos veces seguidas, tras más de un
// minuto. Como archivos del sitio, publicar no los borra.
//
// Lo llama calcular-adiciones.mjs porque su workflow ya publica la carpeta (la
// cuenta de despliegue no puede crear workflows). A mano:
//   node scripts/panorama-lugares.mjs [--solo Atlántico] [--minutos 10]
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { leerAnterior } from './guardas.mjs'

process.env.SOCRATA_BASE ||= 'https://www.datos.gov.co/resource'
const { socrataQuery } = await import('../src/lib/socrataClient.js')
const { DATASETS } = await import('../src/lib/constants.js')
const { PANORAMA_SOQL } = await import('../src/lib/dashboardQueries.js')
const { soqlGeo } = await import('../src/lib/geoQueries.js')
const {
  archivoPanorama, REGLA_RESUMEN, ARCHIVO_SECOP1, soqlSecop1PorLugar, agruparSecop1, generalesSecop1De,
} = await import('../src/lib/panoramaLugares.js')

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../public/adiciones-ambitos')
const CIUDADES = 60
// Dos lugares a la vez son 14 consultas: más se encolan con el mismo token.
const A_LA_VEZ = 2
const TOPE_CONSULTA_MS = 90_000

async function lugares() {
  // La lista del selector: el sitio ya la guarda; si no contesta, SECOP.
  const filas = await fetch('https://elveedor.co/api/geo', { signal: AbortSignal.timeout(30_000) })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .catch(() => socrataQuery(DATASETS.CONTRATOS, soqlGeo(), { tiempoMaximo: 240_000 }))
  const validas = filas.filter((f) => f.departamento && f.ciudad && f.departamento !== 'No Definido' && f.ciudad !== 'No Definido')
  const deptos = [...new Set(validas.map((f) => f.departamento))]
  if (deptos.length < 30) throw new Error(`solo ${deptos.length} departamentos`)
  const ciudades = validas.sort((a, b) => b.n - a.n).slice(0, CIUDADES)
  return [
    ...ciudades.map((f) => ({ department: f.departamento, city: f.ciudad })),
    ...deptos.map((department) => ({ department })),
  ]
}

// SECOP I de todos los lugares, en una consulta. Si falla o cae más del 20%,
// se sigue con el archivo anterior.
async function secop1PorLugar() {
  const ruta = join(DIR, ARCHIVO_SECOP1)
  const anterior = leerAnterior(ruta)
  const contratos = (l) => Object.entries(l || {}).reduce((s, [k, a]) => s + (k.includes('|') ? 0 : a[0]), 0)
  try {
    const filas = await socrataQuery(DATASETS.PROCESOS_SECOP1, soqlSecop1PorLugar(), { tiempoMaximo: 540_000 })
    const nuevos = agruparSecop1(filas)
    if (contratos(nuevos) < Math.max(1_000_000, contratos(anterior?.lugares) * 0.8)) throw new Error(`solo ${contratos(nuevos)} contratos`)
    writeFileSync(ruta, JSON.stringify({ generadoEn: new Date().toISOString(), regla: REGLA_RESUMEN, lugares: nuevos }))
    return nuevos
  } catch (e) {
    console.error(`  SECOP I por lugar falló: ${String(e.message).slice(0, 160)}`)
    if (!anterior) throw e
    return anterior.lugares
  }
}

async function resumen(filters, secop1) {
  const consultas = Object.entries(PANORAMA_SOQL)
  // Todo o nada: un resumen con cifras de días distintos no cuadraría.
  const r = await Promise.all(consultas.map(([, soql]) => socrataQuery(DATASETS.CONTRATOS, soql(filters), { tiempoMaximo: TOPE_CONSULTA_MS })))
  return { ...Object.fromEntries(consultas.map(([k], i) => [k, r[i]])), generales1: generalesSecop1De(secop1, filters) }
}

const total = (p) => Number(p?.generales?.[0]?.total) || 0

// Cada lugar se escribe apenas llega. El que falla, sale vacío o cae más del
// 20% conserva el archivo anterior, que lleva su propia fecha.
export async function calcularPanoramaLugares({ minutos = 25, solo } = {}) {
  // El tope cuenta desde aquí, con la consulta de SECOP I incluida.
  const limite = Date.now() + minutos * 60_000
  mkdirSync(DIR, { recursive: true })
  let [cola, secop1] = await Promise.all([lugares(), secop1PorLugar()])
  if (solo) cola = cola.filter((l) => l.department === solo)
  const cuenta = { escritos: 0, conservados: 0, sinTiempo: 0 }
  await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
    for (let lugar = cola.shift(); lugar; lugar = cola.shift()) {
      if (Date.now() > limite) { cuenta.sinTiempo++; continue }
      const ruta = join(DIR, archivoPanorama(lugar))
      const nombre = [lugar.city, lugar.department].filter(Boolean).join(', ')
      const t = Date.now()
      try {
        const datos = await resumen(lugar, secop1)
        const antes = total(leerAnterior(ruta))
        if (!total(datos) || total(datos) < antes * 0.8) throw new Error(`${total(datos)} contratos; antes ${antes}`)
        writeFileSync(ruta, JSON.stringify({ lugar, generadoEn: new Date().toISOString(), regla: REGLA_RESUMEN, ...datos }))
        cuenta.escritos++
        console.error(`  ${nombre}: ${((Date.now() - t) / 1000).toFixed(1)} s`)
      } catch (e) {
        cuenta.conservados++
        console.error(`  ${nombre} falló: ${String(e.message).slice(0, 120)}`)
      }
    }
  }))
  console.error(`  resúmenes por lugar: ${JSON.stringify(cuenta)}`)
  return cuenta
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined }
  await calcularPanoramaLugares({ minutos: Number(arg('--minutos')) || 25, solo: arg('--solo') })
}
