// Cómo buscar una entidad o un contratista por su nombre. SECOP escribe unos
// con tilde y otros sin ella, y a las gobernaciones y alcaldías por su nombre
// jurídico: «Gobernación del Atlántico» es «DEPARTAMENTO DEL ATLANTICO**» y
// «Alcaldía de Barranquilla», «DISTRITO ESPECIAL INDUSTRIAL Y PORTUARIO DE
// BARRANQUILLA». Exigir el nombre tal cual daba 0 (dic 2026).
import { sinTildes, variantesDeFrase } from './acentos.js'
import { esc } from './soql.js'

export function condicionNombre(campo, nombre) {
  const crudo = String(nombre || '').trim()
  // El nombre tal cual va siempre: desde un perfil o una gráfica llega exacto.
  const formas = [...new Set([crudo.toLowerCase(), ...variantesDeFrase(crudo).slice(0, 4)])]
  return formas.map((v) => `caseless_contains(${campo}, '${esc(v)}')`)
}

const GOBERNACION = /^(?:gobernaci[oó]n|departamento)\s+(del?)\s+(.+)$/i
const ALCALDIA = /^(?:alcald[ií]a(?:\s+(?:municipal|distrital|mayor))?|municipio|distrito)\s+de\s+(.+)$/i

// Los otros nombres con que SECOP registra la misma gobernación o alcaldía, como
// comienzo de nombre: «contiene» traería los fondos «del municipio de…».
export function patronesDeEntidad(nombre) {
  const t = String(nombre || '').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
  const escrituras = (s) => [...new Set([s.toUpperCase(), sinTildes(s).toUpperCase()])]
  const g = GOBERNACION.exec(t)
  if (g) {
    return escrituras(g[2]).flatMap((x) => ['GOBERNACION', 'GOBERNACIÓN', 'DEPARTAMENTO'].map((p) => `${p} ${g[1].toUpperCase()} ${x}%`))
  }
  const a = ALCALDIA.exec(t)
  if (a) {
    return escrituras(a[1]).flatMap((x) => [
      `ALCALDIA DE ${x}%`, `ALCALDÍA DE ${x}%`, `ALCALDIA % DE ${x}%`, `ALCALDÍA % DE ${x}%`,
      `MUNICIPIO DE ${x}%`, `MUNICIPIO DE % DE ${x}%`, `DISTRITO DE ${x}%`, `DISTRITO % DE ${x}%`,
    ])
  }
  return []
}

export const condicionEntidad = (campo, nombre) => `(${[
  ...condicionNombre(campo, nombre),
  ...patronesDeEntidad(nombre).map((p) => `upper(${campo}) LIKE '${esc(p)}'`),
].join(' OR ')})`

export const condicionContratista = (campo, nombre) => `(${condicionNombre(campo, nombre).join(' OR ')})`
