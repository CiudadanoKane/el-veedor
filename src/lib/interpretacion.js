// De lo que entendió la IA (api/buscar-ia.js) a los filtros de Investigar.
// Puro, para poder probarlo: la IA solo corre en producción.
import { sinTildes } from './acentos.js'
import { mencionaTipo, mencionaModalidad } from './mencionesIA.js'
import { lugarAlFinalDeLaFrase } from './geoResolver.js'

const norm = (s) => sinTildes(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const CONECTOR_FINAL = /\s+(?:de|del|en|la|el|los|las|para|por|a|con|y)$/i

// El lugar ya es un filtro: dejarlo también en el texto exige que el objeto lo
// diga («hospital de Malambo» daba 0, con 1.990 contratos que dicen «hospital»).
// Solo al final de la frase: en medio puede ser parte de un nombre. Y no si lo
// que queda es un nombre que sin el lugar no dice nada («alcaldía»).
export function sinLugar(texto, lugares) {
  let t = String(texto || '').replace(/\s+/g, ' ').trim()
  for (const l of lugares.filter(Boolean).sort((a, b) => b.length - a.length)) {
    const n = norm(l)
    // sinTildes conserva el largo, así que el corte sirve en el original.
    const m = norm(t).match(new RegExp(`(^|\\s)${escRe(n)}$`))
    if (m && norm(t).length === t.length) t = t.slice(0, m.index).trim()
  }
  while (CONECTOR_FINAL.test(t)) t = t.replace(CONECTOR_FINAL, '').trim()
  return t
}

// ¿El texto solo repite el filtro que ya se puso? «obras» con tipo Obra dejaba
// 4 contratos de 15: además exigía que el objeto dijera «obras».
const RELLENO = /\b(contratos?|contratacion(es)?|contratad[oa]s?|procesos?|de|del|en|por|la|el|los|las|publicas?|publicos?)\b/g
export function soloRepite(texto, { tipo, modalidad }) {
  const t = norm(texto)
  if (!t) return false
  const resto = t.replace(RELLENO, ' ').replace(/\s+/g, ' ').trim()
  if (!resto) return true
  const unaIdea = resto.split(' ').length <= 2
  return unaIdea && !!((tipo && mencionaTipo(t, tipo) && resto.split(' ').length === 1) ||
    (modalidad && mencionaModalidad(t, modalidad)))
}

// Lo que la frase dice y la página ya sabe filtrar. «empresas» en plural y sin
// «de» detrás: «Empresa de Acueducto» o «empresas de servicios públicos» son
// nombres, no quién recibe.
export function senalesDeLaFrase(frase, tema = '') {
  const t = norm(frase)
  const s = {}
  if (/\bempresas\b(?!\s+de\b)/.test(t)) s.quien = 'empresa'
  else if (/\bpersonas? naturales?\b/.test(t)) s.quien = 'persona'
  if (/\b(sin competencia|sin competir)\b/.test(t)) s.competencia = 'sin'
  if (/\bprorrogad[oa]s?\b|\bprorrogas?\b/.test(t) || tema === 'adiciones_plazo') s.prorroga = 'si'
  if (/\b(por terminar|terminan? pronto|por vencer)\b/.test(t)) s.plazo = 'pronto'
  else if (tema === 'vencidos' || tema === 'obra_paralizada') s.plazo = 'vencido'
  return s
}

const PALABRAS_DE_SENAL = /^(empresas|personas?( naturales?)?|sin compet(encia|ir)|prorrogas?|prorrogad[oa]s?|por (terminar|vencer)|(plazos? )?vencid[oa]s?|plazos?)$/

export function filtrosDeLaIA(ia, frase, lugar = {}) {
  const s = senalesDeLaFrase(frase, ia.tema)
  const tipo = ia.tipo || (ia.tema === 'obra_paralizada' ? 'Obra' : '')
  let texto = String(ia.texto || '').trim()
  // El lugar, como lo escribió la persona y como lo llama SECOP.
  if (lugar.department || lugar.city) {
    texto = sinLugar(texto, [ia.ciudad, lugar.city, ia.departamento, lugar.department])
  }
  const modalidad = s.competencia ? '' : ia.modalidad
  // «contratos de X»: la IA repite al contratista en el texto; ya es filtro.
  const esElContratista = !!ia.contratista && norm(texto) === norm(ia.contratista)
  if (esElContratista || soloRepite(texto, { tipo, modalidad: ia.modalidad }) || PALABRAS_DE_SENAL.test(norm(texto))) texto = ''
  const terminos = texto
    ? (ia.terminos || []).map((x) => String(x).replace(/\|/g, ' ').trim()).filter((x) => x && norm(x) !== norm(texto)).slice(0, 6)
    : []
  return {
    q: texto,
    terminos: terminos.join('|'),
    sector: ia.sector || '',
    tema: ia.tema || '',
    modalidad: modalidad || '',
    tipo,
    estado: (ia.estados || []).join(','),
    valorMin: ia.valorMin ? String(ia.valorMin) : '',
    valorMax: ia.valorMax ? String(ia.valorMax) : '',
    desde: ia.fechaDesde || '',
    hasta: ia.fechaHasta || '',
    entidad: ia.entidad || '',
    contratista: ia.contratista || '',
    ...s,
  }
}

// Sin la IA (límite agotado, o sin conexión con ella): al menos el lugar con
// que termina la frase. Antes quedaba el de la búsqueda anterior y «hospital
// de Malambo» se buscaba en Soledad.
export function filtrosSinIA(frase, catalogo) {
  const lugar = lugarAlFinalDeLaFrase(catalogo, frase)
  const s = senalesDeLaFrase(frase)
  if (!lugar) return { lugar: null, filtros: { q: frase, ...s } }
  // La persona pudo escribir el nombre corto («Tolú»): se quitan las palabras
  // finales que coinciden con el nombre oficial.
  const oficial = new Set(norm(lugar.city).split(' '))
  const palabras = frase.trim().split(/\s+/)
  while (palabras.length && oficial.has(norm(palabras.at(-1)))) palabras.pop()
  let q = palabras.join(' ')
  while (CONECTOR_FINAL.test(q)) q = q.replace(CONECTOR_FINAL, '').trim()
  const tipo = /^obras?$/.test(norm(q)) ? 'Obra' : ''
  return { lugar: { department: lugar.department, city: lugar.city }, filtros: { q: tipo ? '' : q, tipo, ...s } }
}

// Un valor en millones escrito a mano. En Colombia el punto separa miles
// («1.000» son mil, no uno) y la coma, decimales; «1.5» se entiende como 1,5.
export function leerMillones(texto) {
  const t = String(texto || '').replace(/[^\d.,]/g, '')
  if (!t) return null
  const n = /^\d{1,3}([.,]\d{3})+$/.test(t)
    ? Number(t.replace(/[.,]/g, ''))
    : Number(t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}
export const escribirMillones = (pesos) => {
  const n = Number(pesos) / 1e6
  return n > 0 ? n.toLocaleString('es-CO', { maximumFractionDigits: 2 }) : ''
}

// Lugares que coinciden con lo escrito, para el selector: primero los que
// empiezan igual, luego los que lo contienen.
export function buscarLugares(catalogo, texto, { max = 40 } = {}) {
  const n = norm(texto)
  if (!catalogo || !n) return []
  const hallados = []
  for (const dep of catalogo.departamentos || []) {
    const puesto = (x) => { const i = norm(x).indexOf(n); return i < 0 ? -1 : i === 0 ? 0 : /\s/.test(norm(x)[i - 1]) ? 1 : 2 }
    const pd = puesto(dep)
    if (pd >= 0) hallados.push({ department: dep, city: '', p: pd })
    for (const c of catalogo.ciudadesPorDepartamento?.[dep] || []) {
      const pc = puesto(c)
      if (pc >= 0) hallados.push({ department: dep, city: c, p: pc })
    }
  }
  return hallados.sort((a, b) => a.p - b.p || (a.city || a.department).localeCompare(b.city || b.department, 'es')).slice(0, max)
}
