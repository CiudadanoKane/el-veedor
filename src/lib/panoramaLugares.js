import { slugAmbito } from './adiciones.js'
import { soqlGeneralesSecop1 } from './dashboardQueries.js'
import { lugarDeSecop1 } from './lugaresSecop1.js'

// Archivos diarios con el resumen del Panorama por lugar. Los escribe
// scripts/panorama-lugares.mjs; viven en la carpeta de adiciones porque es la
// que ese recálculo publica.

// Con qué reglas se calculó un resumen guardado: la huella de sus consultas. El
// 1 ene 2027 se publicó el margen de 30 días y los 93 lugares siguieron con la
// regla anterior: Barranquilla decía 98,2% de vencidos y era 34,7%. Con la marca,
// un resumen de otra regla no se usa. La prueba de este archivo falla si cambian
// las consultas y no esta huella. Al publicar un cambio, correr adiciones.yml:
// mientras tanto esos lugares se consultan en vivo, más lento.
export const REGLA_RESUMEN = 'e8e2e1b8b58b'
// Los del 1 ene 2027 después del margen no llevan marca, pero ya lo usan.
const REGLA_SIN_MARCA = 'e8e2e1b8b58b'
const MARGEN_PUBLICADO = '2027-01-01T19:00:00Z'

export function resumenVigente(guardado) {
  if (!guardado) return false
  const regla = guardado.regla
    ?? (Date.parse(guardado.generadoEn) > Date.parse(MARGEN_PUBLICADO) ? REGLA_SIN_MARCA : null)
  return regla === REGLA_RESUMEN
}

// El resumen completo de un lugar (departamentos y ciudades con más contratos).
// `d`/`c` separan un departamento de una ciudad con el mismo nombre.
export const archivoPanorama = ({ department, city }) =>
  `_panorama-${city ? 'c' : 'd'}-${slugAmbito(`${department || ''} ${city || ''}`)}.json`

// Las cifras de SECOP I de TODOS los lugares. Es la consulta que tumbaba el
// resumen: por lugar pasa de un minuto cuando SECOP está lento, mientras las
// siete de SECOP II responden en 3 segundos. Agrupada, es una sola al día.
// De cuándo es un resumen. El archivo de un lugar trae `generadoEn`; el
// nacional, una fecha por cifra (`actualizado`): vale la más vieja. Buscar solo
// la primera hacía que el aviso de cifras viejas nunca saliera en la portada.
export function fechaDelResumen(payload) {
  if (payload?.generadoEn) return payload.generadoEn
  const fechas = Object.values(payload?.actualizado ?? {}).filter((f) => !Number.isNaN(Date.parse(f)))
  return fechas.sort()[0] ?? null
}

export const ARCHIVO_SECOP1 = '_secop1-lugares.json'

export const soqlSecop1PorLugar = () => soqlGeneralesSecop1({})
  .replace('SELECT', 'SELECT departamento_entidad, municipio_entidad,')
  .replace(/LIMIT 1\s*$/, 'GROUP BY departamento_entidad, municipio_entidad LIMIT 5000')

const CAMPOS = ['n', 'valor', 'directa', 'regimen', 'n_vig', 'v_vig', 'venc_recientes']
const llave = ({ department, city }) => (city ? `${department}|${city}` : department)

// { "Atlántico": [n, valor, …], "Atlántico|Soledad": […] }, con los nombres de
// SECOP II, que son los del selector.
export function agruparSecop1(filas) {
  const lugares = {}
  const sumar = (k, f) => {
    const a = (lugares[k] ||= CAMPOS.map(() => 0))
    CAMPOS.forEach((c, i) => { a[i] += Number(f[c]) || 0 })
  }
  for (const f of filas) {
    if (!f.departamento_entidad) continue
    const lugar = lugarDeSecop1(f.departamento_entidad, f.municipio_entidad)
    sumar(llave({ department: lugar.department }), f)
    if (lugar.city) sumar(llave(lugar), f)
  }
  return lugares
}

// Con la misma forma que la respuesta de soqlGeneralesSecop1 para ese lugar.
// Un lugar que no está en el archivo no tiene contratos en SECOP I.
export function generalesSecop1De(lugares, filters) {
  const a = lugares[llave(filters)] || CAMPOS.map(() => 0)
  return [Object.fromEntries(CAMPOS.map((c, i) => [c, a[i]]))]
}
