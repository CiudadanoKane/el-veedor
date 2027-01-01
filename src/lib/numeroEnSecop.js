import { esc } from './soql.js'
import { variantesId, condicionProcesosPorReferencia } from './busquedaId.js'
import { variantesProceso, coincideEntidad } from './busquedaWeb.js'

// El número que cita una noticia, comprobado en SECOP II.
//
// La prensa cita a veces el número del PROCESO y a veces el del CONTRATO, y en
// SECOP son distintos: el contrato 4162.010.26.1.3298-2020 (estadio Pascual
// Guerrero, Cali) salió del proceso 4162.010.32.1.318-2020. Hasta ene 2027 solo
// se miraban los procesos y la página decía «no lo encontramos en SECOP II» de
// un contrato que sí está.

const DS_PROCESOS = 'p6dx-8zbt'
const DS_CONTRATOS = 'jbjy-vk9h'

// Más estricta que la búsqueda de Investigar: aquí se afirma «verificado en
// SECOP», así que no vale un simple prefijo («4600» encontraría miles) ni el
// NIT del contratista. Solo el número igual, o seguido de un espacio
// («LP-006-2025 GRUPO 1»).
export function condicionContratoPorNumero(numero) {
  return variantesId(numero).flatMap((v) => [
    `id_contrato = '${esc(v)}'`,
    `referencia_del_contrato = '${esc(v)}'`,
    `starts_with(referencia_del_contrato, '${esc(v)} ')`,
  ]).join(' OR ')
}

// Un número así NO es único —unas 45 entidades tienen un "LP-006-2025"—, así
// que entre las que lo usan se busca la que menciona la noticia. Devuelve:
//   proceso: { numero, tipo, entidad, entidades } o null. `entidad` es el
//     nombre exacto en SECOP si coincide con el de la noticia; si no, null.
//   procesoSinVerificar: true si SECOP no respondió. No es lo mismo que no
//     estar, y entonces la página no afirma nada.
// `consultar(dataset, soql)` llega de afuera para poder probarlo sin red.
export async function comprobarNumero({ procesoMencionado, entidadMencionada }, consultar) {
  if (!procesoMencionado) return { proceso: null, procesoSinVerificar: false }
  let fallo = false
  const buscar = (dataset, campo, condicion) => consultar(
    dataset,
    `SELECT ${campo} as entidad, count(*) as n WHERE ${condicion} GROUP BY entidad LIMIT 60`,
  ).catch(() => { fallo = true; return [] })

  for (const numero of variantesProceso(procesoMencionado)) {
    const [procesos, contratos] = await Promise.all([
      buscar(DS_PROCESOS, 'entidad', condicionProcesosPorReferencia(numero)),
      buscar(DS_CONTRATOS, 'nombre_entidad', condicionContratoPorNumero(numero)),
    ])
    if (!procesos.length && !contratos.length) continue
    const propia = (filas) => filas.find((f) => coincideEntidad(entidadMencionada, f.entidad))?.entidad
    const deProceso = propia(procesos)
    const deContrato = propia(contratos)
    const esProceso = deProceso || (!deContrato && procesos.length)
    return {
      proceso: {
        numero,
        tipo: esProceso ? 'proceso' : 'contrato',
        entidad: deProceso ?? deContrato ?? null,
        entidades: new Set([...procesos, ...contratos].map((f) => f.entidad)).size,
      },
      procesoSinVerificar: false,
    }
  }
  return { proceso: null, procesoSinVerificar: fallo }
}

// ¿Es el número del contrato cuya ficha se está viendo? Se compara sin espacios
// ni mayúsculas, y sin consultar nada.
export function esDelContrato(numero, contrato) {
  const limpio = (x) => String(x || '').replace(/\s+/g, '').toUpperCase()
  const propios = [contrato?.id, contrato?.reference].map(limpio).filter(Boolean)
  return variantesProceso(numero).some((v) => propios.includes(limpio(v)))
}
