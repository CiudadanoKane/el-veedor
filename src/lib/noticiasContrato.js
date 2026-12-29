// Qué se busca en la prensa para UN contrato («Buscar noticias» en la ficha).
//
// Se manda qué se contrató, quién y dónde. El nombre del contratista solo si es
// una empresa: la mayoría de los contratos van a personas naturales, y un
// homónimo podría ligar a alguien con una noticia ajena.
import { limpiarNombre, limpiarTexto } from './textoVisible.js'
import { nombreCiudad } from './nombreLugar.js'

const plano = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim()

// Las mismas figuras del filtro «Empresas» (ver senalesInvestigar.js).
const FIGURA = /\b(CONSORCIO|UNION TEMPORAL|FUNDACION|CORPORACION|ASOCIACION|COOPERATIVA|LTDA|SAS|UNIVERSIDAD|HOSPITAL|MUNICIPIO|DEPARTAMENTO|ALCALDIA|GOBERNACION)\b|^U\.? ?T\.? |\bS\.? ?A\.? ?S?\.?$|\bS\.A\b|\bE\.S\.[PE]\b|\bESP\b|^EMPRESA /

// Ante la duda, persona: lo peor que pasa es buscar sin el nombre. Un NIT de
// empresa tiene 9 dígitos (10 con el de verificación) y empieza por 8 o 9; las
// cédulas tienen hasta 8, o 10 empezando por 1.
export function esEmpresa({ contractorName, contractorId } = {}) {
  if (!contractorName) return false
  if (FIGURA.test(plano(contractorName))) return true
  return /^[89]\d{8,9}$/.test(String(contractorId || '').replace(/\D/g, ''))
}

// El objeto va casi entero: el nombre propio suele venir al final («…DEL
// PROYECTO TÚNEL DEL TOYO»).
const cortar = (t, n) => (t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, ''))

// El nombre de la persona a veces va dentro del objeto («…CON JUAN PÉREZ»).
function sinPersona(texto, nombre) {
  const palabras = plano(nombre).split(/\s+/).filter((p) => p.length > 2)
  if (palabras.length < 2) return texto
  return texto
    .split(/(\s+)/)
    .map((p) => (palabras.includes(plano(p).replace(/[^A-ZÑ]/g, '')) ? '' : p))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

export const MAX_CONSULTA_CONTRATO = 900

export function consultaDeContrato(c) {
  const objeto = limpiarTexto(c?.description || '').replace(/\s+/g, ' ').trim()
  if (!objeto) return null
  const empresa = esEmpresa(c)
  const lugar = [nombreCiudad(c.city, c.department), c.department].filter(Boolean).join(', ')
  const partes = [
    `Objeto: ${cortar(empresa ? objeto : sinPersona(objeto, c.contractorName), 600)}`,
    c.entityName && `Entidad: ${cortar(limpiarNombre(c.entityName), 80)}`,
    lugar && `Sede de la entidad: ${lugar}`,
    empresa && `Contratista: ${cortar(limpiarNombre(c.contractorName), 70)}`,
    c.signDate && `Firmado: ${String(c.signDate).slice(0, 7)}`,
  ].filter(Boolean)
  return { consulta: cortar(partes.join('\n'), MAX_CONSULTA_CONTRATO), empresa }
}
