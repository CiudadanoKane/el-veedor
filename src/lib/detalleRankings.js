// Consultas de las tarjetas de Rankings → «Quién recibe más» y «Quién entrega
// más» (SECOP II). Las del detalle corren solo al abrir «Ver detalle»; la de
// «sin concurso» de las entidades corre una vez para las 30 de la lista.

import { socrataQuery } from './socrataClient.js'
import { DATASETS, CONTRACT_FIELDS } from './constants.js'
import { esc, whereFromFilters, buildWhere, soloContratosValidos } from './soql.js'
import { documentoIdentifica, valorMasFrecuente } from './identidad.js'
import { DIRECTA_SIN_CREDITOS, NO_ES_CREDITO } from './dashboardQueries.js'
import { secop2Adapter } from '../adapters/secop2Adapter.js'
import { documentosPublicos } from './contratistasPublicos.js'

const DS = DATASETS.CONTRATOS
const i = (v) => parseInt(v ?? 0, 10) || 0
const f = (v) => parseFloat(v ?? 0) || 0

async function contratoMayor(where) {
  const filas = await socrataQuery(DS, `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY valor_del_contrato DESC LIMIT 1`)
  return filas[0] ? secop2Adapter(filas[0]) : null
}

// Un contratista: quién le contrata (las 3 primeras), qué parte de su dinero
// le llegó sin concurso y su contrato más grande. Mismo lugar que el ranking.
export function detalleContratistaQueryOptions(documento, filters = {}) {
  return {
    queryKey: ['rank', 'detalle-contratista', documento, filters],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const where = buildWhere(whereFromFilters(filters, [soloContratosValidos(), `documento_proveedor = '${esc(documento)}'`]))
      const [porEntidad, mayor] = await Promise.all([
        socrataQuery(
          DS,
          `SELECT nombre_entidad, count(id_contrato) as n, sum(valor_del_contrato) as v,
                  sum(case(${NO_ES_CREDITO}, valor_del_contrato, true, 0)) as v_base,
                  sum(case(${DIRECTA_SIN_CREDITOS}, valor_del_contrato, true, 0)) as v_directa
           ${where} GROUP BY nombre_entidad ORDER BY v DESC LIMIT 500`,
        ),
        contratoMayor(where),
      ])
      const base = porEntidad.reduce((s, r) => s + f(r.v_base), 0)
      const directa = porEntidad.reduce((s, r) => s + f(r.v_directa), 0)
      return {
        entidades: porEntidad.slice(0, 3).map((r) => ({ nombre: r.nombre_entidad, contratos: i(r.n), valor: f(r.v) })),
        totalEntidades: porEntidad.length,
        pctSinConcurso: base ? (directa / base) * 100 : null,
        mayor,
      }
    },
  }
}

// Una entidad: a quién le contrata más (los 3 primeros, agrupados por
// documento) y su contrato más grande.
export function detalleEntidadQueryOptions(entidad, nit, filters = {}) {
  return {
    queryKey: ['rank', 'detalle-entidad', entidad, nit, filters],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const cond = [soloContratosValidos(), `nombre_entidad = '${esc(entidad)}'`]
      if (nit) cond.push(`nit_entidad = '${esc(nit)}'`)
      const where = buildWhere(whereFromFilters(filters, cond))
      const whereDoc = buildWhere(whereFromFilters(filters, [...cond, documentoIdentifica()]))
      const [porContratista, mayor] = await Promise.all([
        socrataQuery(
          DS,
          `SELECT documento_proveedor, proveedor_adjudicado, count(id_contrato) as n, sum(valor_del_contrato) as v
           ${whereDoc} GROUP BY documento_proveedor, proveedor_adjudicado ORDER BY v DESC LIMIT 60`,
        ),
        contratoMayor(where),
      ])
      const por = new Map()
      for (const r of porContratista) {
        const d = r.documento_proveedor
        if (!por.has(d)) por.set(d, { documento: d, filas: [], contratos: 0, valor: 0 })
        const x = por.get(d)
        x.filas.push(r)
        x.contratos += i(r.n)
        x.valor += f(r.v)
      }
      const top = [...por.values()].sort((a, b) => b.valor - a.valor).slice(0, 3)
      // Las entidades públicas (EDUBAR, Puerta de Oro…) se dejan en la lista,
      // porque es a quién le pasa el dinero, pero marcadas: son convenios
      // dentro del Estado, no contratación con particulares.
      const publicos = await documentosPublicos(top.map((x) => x.documento)).catch(() => new Set())
      return {
        contratistas: top.map((x) => ({
          publica: publicos.has(x.documento),
          documento: x.documento,
          nombre: valorMasFrecuente(x.filas, 'proveedor_adjudicado')?.valor,
          contratos: x.contratos,
          valor: x.valor,
        })),
        mayor,
      }
    },
  }
}

// «Sin concurso» de las entidades de la lista, en una sola consulta: contratos
// por contratación directa sobre los contratos que no son créditos (misma base
// que el Panorama y el perfil de entidad).
export function sinConcursoEntidadesQueryOptions(filas, filters = {}) {
  const nits = [...new Set(filas.map((r) => r.nit).filter(Boolean))]
  return {
    queryKey: ['rank', 'entidades-sin-concurso', nits, filters],
    staleTime: 60 * 60 * 1000,
    enabled: nits.length > 0,
    queryFn: async () => {
      const lista = nits.map((n) => `'${esc(n)}'`).join(', ')
      const where = buildWhere(whereFromFilters(filters, [soloContratosValidos(), `nit_entidad IN (${lista})`]))
      const filasSoql = await socrataQuery(
        DS,
        `SELECT nombre_entidad, nit_entidad,
                sum(case(${NO_ES_CREDITO}, 1, true, 0)) as base,
                sum(case(${DIRECTA_SIN_CREDITOS}, 1, true, 0)) as directa
         ${where} GROUP BY nombre_entidad, nit_entidad LIMIT 5000`,
      )
      const m = new Map()
      for (const r of filasSoql) {
        m.set(`${r.nombre_entidad}|${r.nit_entidad}`, { base: i(r.base), directa: i(r.directa) })
      }
      return m
    },
  }
}
