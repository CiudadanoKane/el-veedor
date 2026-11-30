// "Quién entrega más" en Rankings: las entidades que más valor contratan.
//
// Sin React: lo usan el hook (src/hooks/useRankings.js) y el precálculo diario
// (scripts/calcular-rankings-contratistas.mjs). La consulta nacional de SECOP
// II tardaba 184 s en vivo (revisión de nov 2026), y 237 s aun sin el
// count(distinct) de proveedores (30 nov 2026): el costo es agrupar 5,3
// millones de contratos. Con un lugar elegido responde en segundos.

import {
  esc, whereFromFilters, buildWhere, soloContratosValidos,
  soloContratosValidosSecop1, whereFromFiltrosSecop1,
  VALOR_SECOP1_SOQL, cuantiaPosibleSecop1, valorCoherenteConElPresupuestoSecop1,
} from './soql.js'

export const TOP_ENTIDADES = 30

// `conProveedores: false` deja fuera el count(distinct): el precálculo lo pide
// aparte para las 30 finalistas (soqlProveedoresDistintos), que cuesta 22 s
// en vez de alargar la consulta grande.
export function soqlRankingEntidades(filters = {}, { conProveedores = true } = {}) {
  const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
  return `SELECT nombre_entidad, nit_entidad,
            count(id_contrato) as total_contratos,
            sum(valor_del_contrato) as valor_total
            ${conProveedores ? ', count(distinct documento_proveedor) as proveedores_distintos' : ''}
     ${where}
     GROUP BY nombre_entidad, nit_entidad
     ORDER BY valor_total DESC
     LIMIT ${TOP_ENTIDADES}`
}

export function soqlProveedoresDistintos(filas) {
  const nits = [...new Set(filas.map((f) => f.nit_entidad).filter(Boolean))]
    .map((n) => `'${esc(n)}'`)
    .join(', ')
  return `SELECT nombre_entidad, nit_entidad,
            count(distinct documento_proveedor) as proveedores_distintos
     ${buildWhere([soloContratosValidos(), `nit_entidad IN (${nits})`])}
     GROUP BY nombre_entidad, nit_entidad
     LIMIT 5000`
}

// Ranking de entidades de SECOP I. El NIT de entidad es un catálogo controlado
// —mucho más limpio que los documentos de contratista—, así que aquí sí se
// ordena por valor; solo se excluyen las cuantías imposibles (van a Errores).
//
// No trae "proveedores distintos": ese count(distinct) sobre 5,8M filas
// agrupadas dispara la consulta a >150s (sin él baja a ~16s, viable en vivo
// como su gemela de SECOP II). La columna se oculta para esta fuente.
export function soqlRankingEntidadesSecop1(filters = {}) {
  const where = buildWhere(
    whereFromFiltrosSecop1(filters, [soloContratosValidosSecop1(), cuantiaPosibleSecop1(), valorCoherenteConElPresupuestoSecop1()]),
  )
  return `SELECT nombre_entidad, nit_de_la_entidad as nit_entidad,
            count(uid) as total_contratos,
            sum(${VALOR_SECOP1_SOQL}) as valor_total
     ${where}
     GROUP BY nombre_entidad, nit_de_la_entidad
     ORDER BY valor_total DESC
     LIMIT ${TOP_ENTIDADES}`
}
