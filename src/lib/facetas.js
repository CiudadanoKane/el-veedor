import { limpiarNombre } from './textoVisible.js'
// Filtros rápidos sobre una lista de contratos ya cargada: cuántos hay de cada
// tipo y de cada entidad, para acotar con un toque.
//
// Caso que los motivó (oct 2026): "centro de vida del adulto mayor en Santa
// Marta" trae 80 contratos con esas palabras —convenios, operación,
// dotación— y el buscado, la construcción del centro Miguel Pinedo Barros,
// queda 11.º. Ningún orden puede adivinar cuál es: la frase no lo dice. Pero
// "Obra" deja 8 y "EDUS" deja 2.
//
// Solo los grupos que acotan algo: con una sola opción, o con una que ya
// abarca toda la lista, el chip no filtraría nada.
const MAX_POR_GRUPO = 4

function contar(filas, campo) {
  const cuenta = new Map()
  for (const f of filas) {
    const v = f[campo]
    if (v) cuenta.set(v, (cuenta.get(v) || 0) + 1)
  }
  return [...cuenta.entries()]
    .filter(([, n]) => n < filas.length)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_POR_GRUPO)
    .map(([valor, n]) => ({ valor, n }))
}

export function facetas(filas = []) {
  if (filas.length <= 5) return { tipos: [], entidades: [] }
  const tipos = contar(filas, 'contractType')
  const entidades = contar(filas, 'entityName')
  return { tipos: tipos.length > 1 ? tipos : [], entidades: entidades.length > 1 ? entidades : [] }
}

// El nombre de una entidad, corto para un chip: la sigla final si la trae
// ("…de Santa Marta- EDUS" → "EDUS"), o el nombre recortado.
export function nombreCorto(entidad) {
  const t = String(entidad || '').replace(/[*/]+$/, '').trim()
  // Primero se limpia: en un nombre todo en mayúsculas de SECOP I
  // ("ATLÁNTICO - ALCALDÍA DE MALAMBO") cualquier palabra final parecía sigla.
  const limpio = limpiarNombre(t)
  const sigla = limpio.match(/[-–]\s*([A-ZÁÉÍÓÚÑ.]{2,10})\s*$/)
  if (sigla) return sigla[1]
  return limpio.length > 34 ? `${limpio.slice(0, 32).trim()}…` : limpio
}

// "Prestación de Servicios", "Otro Tipo de Contrato": SECOP I pone mayúscula
// a cada palabra. En el chip, solo la primera.
export function tipoCorto(tipo) {
  const t = String(tipo || '')
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
}

export function aplicarFacetas(filas, { tipo = '', entidad = '' } = {}) {
  return filas.filter((f) => (!tipo || f.contractType === tipo) && (!entidad || f.entityName === entidad))
}
