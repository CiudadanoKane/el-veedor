import { slugAmbito } from './adiciones.js'
import { soqlGeneralesSecop1 } from './dashboardQueries.js'
import { lugarDeSecop1 } from './lugaresSecop1.js'

// Archivos diarios con el resumen del Panorama por lugar. Los escribe
// scripts/panorama-lugares.mjs; viven en la carpeta de adiciones porque es la
// que ese recálculo publica.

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
