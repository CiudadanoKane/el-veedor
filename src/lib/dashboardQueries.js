// Las siete consultas que arma el Panorama en cada carga. Viven aparte de
// useDashboard para que dos consumidores distintas usen exactamente el mismo
// SoQL: el hook (modo desarrollo, contra Socrata directo) y /api/panorama
// (producción, cacheado en el edge de Vercel). Un solo lugar donde corregir
// si cambia una regla — ver ROADMAP.md sobre por qué el Panorama tardaba
// 10+ segundos.
import { ABIERTO_SOQL, HOY } from './constants.js'
import {
  whereFromFilters, buildWhere, moraConditions, soloContratosValidos, RANGOS_VENCIMIENTO,
  esc, soloContratosValidosSecop1, whereFromFiltrosSecop1, VALOR_SECOP1_SOQL, cuantiaPosibleSecop1, valorCoherenteConElPresupuestoSecop1,
  RANGOS_VENCIMIENTO_SECOP1, ES_CREDITO, NO_ES_CREDITO, finVencido,
} from './soql.js'
import { documentoIdentifica } from './identidad.js'
import { MODALIDAD_SIN_COMPETENCIA_SECOP1 } from './catalogosSecop1.js'
import { FACTURO_TODO, FACTURADO_SOQL } from './facturado.js'

// Modalidades donde no hubo concurso: el Estado escoge al contratista
// directamente. Es la vía legítima en muchos casos (servicios profesionales,
// urgencias), pero su peso relativo es un indicador de veeduría.
export const MODALIDADES_SIN_COMPETENCIA =
  `modalidad_de_contratacion IN ('Contratación directa', 'Contratación Directa (con ofertas)')`

// Los créditos con bancos (tipo "Operaciones de Crédito Público") van todos por
// contratación directa porque la ley no prevé concurso para un préstamo. No son
// contratación sin competencia en el sentido de la tarjeta, y pesan: 705
// contratos por $18,9 billones, que subían el "% del valor sin concurso" del
// país de 42,8% a 44,0% (nov 2026). La tarjeta los saca del numerador y de la
// base; `creditos` y `v_creditos` viajan aparte para restarlos de la base.
// La condición vive en soql.js, que también la usa para los vencidos.
export { NO_ES_CREDITO }
export const DIRECTA_SIN_CREDITOS = `${MODALIDADES_SIN_COMPETENCIA} AND ${NO_ES_CREDITO}`

export function soqlGenerales(filters) {
  const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
  // El conteo de contratación directa va en la misma consulta: sale gratis
  return `SELECT count(id_contrato) as total, sum(valor_del_contrato) as valor,
                 sum(case(${DIRECTA_SIN_CREDITOS}, 1, true, 0)) as directa,
                 sum(case(${DIRECTA_SIN_CREDITOS}, valor_del_contrato, true, 0)) as v_directa,
                 sum(case(${ES_CREDITO}, 1, true, 0)) as creditos,
                 sum(case(${ES_CREDITO}, valor_del_contrato, true, 0)) as v_creditos
          ${where} LIMIT 1`
}

export function soqlEntidades(filters) {
  const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
  return `SELECT count(distinct nit_entidad) as entidades ${where} LIMIT 1`
}

export function soqlContratistas(filters) {
  const where = buildWhere(
    whereFromFilters(filters, [soloContratosValidos(), documentoIdentifica()]),
  )
  return `SELECT count(distinct documento_proveedor) as contratistas ${where} LIMIT 1`
}

export function soqlPorEstado(filters) {
  const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
  return `SELECT estado_contrato, count(id_contrato) as n, sum(valor_del_contrato) as valor
          ${where} GROUP BY estado_contrato ORDER BY n DESC LIMIT 20`
}

// Cuántos vencidos de cada tramo ya facturaron todo: lo más probable es que
// solo falte cerrar su registro.
export const soqlFacturaronTodo = () => ['recientes', 'medios', 'antiguos']
  .map((r) => `sum(case(${[FACTURO_TODO, ...RANGOS_VENCIMIENTO[r]].join(' AND ')}, 1, true, 0)) as fact_${r}`)
  .join(', ')

export function soqlMora(filters) {
  const where = buildWhere(whereFromFilters(filters, moraConditions()))
  const condicion = (rango) => RANGOS_VENCIMIENTO[rango].join(' AND ')
  // La plata de la tarjeta es solo la de los recientes: la mayor parte del
  // total son contratos vencidos hace más de un año, casi siempre registros que
  // nadie cerró. Y es lo que falta por FACTURAR (v_recientes − f_recientes), no
  // `valor_pendiente_de_ejecucion`, que es valor menos pagado (ver facturado.js).
  return `SELECT count(id_contrato) as total,
                 ${soqlFacturaronTodo()},
                 sum(case(${condicion('recientes')} AND valor_facturado > 0, ${FACTURADO_SOQL}, true, 0)) as f_recientes,
                 sum(case(${condicion('recientes')}, valor_del_contrato, true, 0)) as v_recientes,
                 sum(case(${condicion('recientes')}, 1, true, 0)) as recientes,
                 sum(case(${condicion('medios')}, 1, true, 0)) as medios,
                 sum(case(${condicion('antiguos')}, 1, true, 0)) as antiguos
          ${where}`
}

export function soqlCierre(filters) {
  const cerrado = `estado_contrato IN ('Cerrado', 'terminado')`
  const conValor = `valor_del_contrato > 0`
  const where = buildWhere(
    whereFromFilters(filters, [
      soloContratosValidos(),
      `fecha_de_fin_del_contrato >= '2000-01-01T00:00:00'`,
      // Con el mismo margen de los vencidos: cerrar el registro toma unos días.
      `fecha_de_fin_del_contrato < '${finVencido()}'`,
    ]),
  )
  return `SELECT count(id_contrato) as total,
                 sum(case(${cerrado} AND ${conValor} AND valor_pagado >= valor_del_contrato, 1, true, 0)) as completo,
                 sum(case(${cerrado} AND ${conValor} AND valor_pagado > 0 AND valor_pagado < valor_del_contrato, 1, true, 0)) as parcial,
                 sum(case(${cerrado} AND ${conValor} AND (valor_pagado IS NULL OR valor_pagado <= 0), 1, true, 0)) as sin_pago,
                 sum(case(${ABIERTO_SOQL}, 1, true, 0)) as sin_cerrar
          ${where}`
}

export function soqlEjecucion(filters) {
  const hoy = `${HOY()}T00:00:00`
  const vivo = ABIERTO_SOQL
  const vigente = `${vivo} AND fecha_de_fin_del_contrato >= '${hoy}'`
  // Terminaron hace menos de DIAS_DE_MARGEN: ni vigentes ni vencidos.
  const reciente = `${vivo} AND fecha_de_fin_del_contrato >= '${finVencido()}' AND fecha_de_fin_del_contrato < '${hoy}'`
  const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
  return `SELECT sum(case(${vivo}, 1, true, 0)) as n_ejec,
                 sum(case(${vivo}, valor_del_contrato, true, 0)) as v_ejec,
                 sum(case(${vigente}, 1, true, 0)) as n_vig,
                 sum(case(${vigente}, valor_del_contrato, true, 0)) as v_vig,
                 sum(case(${reciente}, 1, true, 0)) as n_rec,
                 sum(case(${reciente}, valor_del_contrato, true, 0)) as v_rec
          ${where}`
}

// Orden fijo: las claves de este objeto son las mismas que devuelve
// /api/panorama en su JSON de respuesta.
export const PANORAMA_SOQL = {
  generales: soqlGenerales,
  entidades: soqlEntidades,
  contratistas: soqlContratistas,
  porEstado: soqlPorEstado,
  mora: soqlMora,
  cierre: soqlCierre,
  ejecucion: soqlEjecucion,
}

// --- SECOP I: solo las cifras de "totales" que se pueden combinar de forma
// limpia y RÁPIDA. Contratos (count) y Valor (sum saneado) salen en una sola
// consulta de agregado (~20s, la paga el cron). NO se incluyen Contratistas ni
// Entidades: su count(distinct) sobre los 5,8M tarda >2 min (no cabe en el cron)
// y además sumar distinct entre fuentes sobrecontaría a quien aparece en ambas.
// El resto del Panorama —mora, cierre, ejecución, por estado— depende de
// pago/estado que SECOP I no reporta, así que sigue siendo solo de SECOP II. Ver
// ROADMAP.md.
//
// `directa` y `regimen` no se suman a SECOP II: el 37,8% de SECOP I es "Régimen
// Especial", que mezcla procesos con y sin competencia, y sumarlo bajaba la cifra
// nacional de 77,9% a 63% y Medellín de 89% a 53%. Van aparte, como nota.
export function soqlGeneralesSecop1(filters) {
  const where = buildWhere(
    whereFromFiltrosSecop1(filters, [soloContratosValidosSecop1(), cuantiaPosibleSecop1(), valorCoherenteConElPresupuestoSecop1()]),
  )
  const V = VALOR_SECOP1_SOQL
  // Lo vivo en SECOP I: 'Celebrado' es firmado y sin liquidar, pero el 96-99% de
  // esos contratos terminó hace más de un año, así que solo cuenta el que tiene
  // el plazo corriendo. SECOP I no tiene el estado "En ejecución".
  const vivo = `estado_del_proceso = 'Celebrado'`
  const vigente = `${vivo} AND fecha_fin_ejec_contrato >= '${HOY()}T00:00:00'`
  // "Vencidos hace poco" de SECOP I: firmado (Celebrado), plazo terminado en
  // los últimos 6 meses, con la guarda de fin>=inicio. Se calcula en el mismo
  // scan que los totales, sin consulta extra. Se muestra en el Panorama como
  // una línea aparte —NO se fusiona con el conteo de SECOP II— porque su tasa
  // sobre "vigentes" es muy distinta y mezclarlas daría un porcentaje engañoso.
  //
  // El case se deja MÍNIMO a propósito: el saneamiento de cuantías ya está en
  // el WHERE y el piso de año 2000 queda subsumido por el rango reciente.
  // Repetir esas condiciones aquí dispara un scan completo (medido: 66s con
  // ellas, 16s sin ellas, mismo resultado). Ver ROADMAP.md.
  const vencReciente = [
    vivo,
    ...RANGOS_VENCIMIENTO_SECOP1.recientes,
    `fecha_fin_ejec_contrato < '${finVencido()}'`,
    `fecha_fin_ejec_contrato >= fecha_ini_ejec_contrato`,
  ].join(' AND ')
  return `SELECT count(uid) as n, sum(${V}) as valor,
                 sum(case(modalidad_de_contratacion = '${esc(MODALIDAD_SIN_COMPETENCIA_SECOP1)}', 1, true, 0)) as directa,
                 sum(case(modalidad_de_contratacion = 'Régimen Especial', 1, true, 0)) as regimen,
                 sum(case(${vigente}, 1, true, 0)) as n_vig,
                 sum(case(${vigente}, ${V}, true, 0)) as v_vig,
                 sum(case(${vencReciente}, 1, true, 0)) as venc_recientes
          ${where} LIMIT 1`
}

export const PANORAMA_SOQL_SECOP1 = {
  generales1: soqlGeneralesSecop1,
}
