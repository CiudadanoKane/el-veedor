import { useQuery } from '@tanstack/react-query'
import { socrataQuery } from '../lib/socrataClient.js'
import { DATASETS, CONTRACT_FIELDS, CONTRACT_FIELDS_SECOP1 } from '../lib/constants.js'
import {
  esc, whereFromFilters, buildWhere, moraConditions, RANGOS_VENCIMIENTO,
  whereFromFiltrosSecop1, moraConditionsSecop1, RANGOS_VENCIMIENTO_SECOP1, VALOR_SECOP1_SOQL,
} from '../lib/soql.js'
import { adaptList } from '../adapters/secop2Adapter.js'
import { adaptList as adaptListSecop1 } from '../adapters/secop1Adapter.js'
import { TIPO_A_SECOP1 } from '../lib/catalogosSecop1.js'
import { fetchOwnApi } from '../lib/apiClient.js'
import { POR_FACTURA, FACTURADO_SOQL } from '../lib/facturado.js'
import { soqlFacturaronTodo } from '../lib/dashboardQueries.js'

const DS = DATASETS.CONTRATOS
const DS1 = DATASETS.PROCESOS_SECOP1

// Órdenes permitidos (lista blanca — nunca interpolar texto libre en SoQL)
const ORDEN_MORA = {
  fecha: 'fecha_de_fin_del_contrato ASC',
  valor: 'valor_del_contrato DESC',
}

const ORDEN_MORA_SECOP1 = {
  fecha: 'fecha_fin_ejec_contrato ASC',
  valor: `${VALOR_SECOP1_SOQL} DESC`,
}

const soloTipo = (tipo) => (tipo ? [`tipo_de_contrato = '${esc(tipo)}'`] : [])

export function soqlMoraLista(filters = {}, limit = 100, orden = 'fecha', rango = 'todos', tipo = '', factura = '') {
  const orderBy = ORDEN_MORA[orden] || ORDEN_MORA.fecha
  const extraRango = RANGOS_VENCIMIENTO[rango] || []
  const where = buildWhere(whereFromFilters(filters, [...moraConditions(), ...extraRango, ...soloTipo(tipo), ...(POR_FACTURA[factura] || [])]))
  return `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY ${orderBy} LIMIT ${limit}`
}

export function soqlMoraListaSecop1(filters = {}, limit = 100, orden = 'fecha', rango = 'todos', tipo = '') {
  const orderBy = ORDEN_MORA_SECOP1[orden] || ORDEN_MORA_SECOP1.fecha
  const extraRango = RANGOS_VENCIMIENTO_SECOP1[rango] || []
  const where = buildWhere(whereFromFiltrosSecop1(filters, [...moraConditionsSecop1(), ...extraRango, ...soloTipo(TIPO_A_SECOP1[tipo])]))
  return `SELECT ${CONTRACT_FIELDS_SECOP1} ${where} ORDER BY ${orderBy} LIMIT ${limit}`
}


// Es la combinación que carga la pestaña "Contratos vencidos" de Alertas al
// entrar, sin tocar ningún control: 100 filas, ordenadas por fecha, últimos
// 6 meses. Solo esa combinación exacta usa el endpoint cacheado
// (/api/alertas-vencidos); cualquier otro orden, rango o límite sigue yendo
// directo a Socrata, igual que siempre.
function esCombinacionPorDefecto(limit, orden, rango) {
  return limit === 100 && orden === 'fecha' && rango === 'recientes'
}

// Lista de contratos en mora, por fuente (no se mezclan: cada una tiene su
// propia definición de "vencido" y SECOP I no reporta pagos, así que sumarlas
// daría una lista con dos criterios distintos y ordenamientos que se pisan).
// SECOP II: en ejecución + vencido + sin evidencia de pago total; solo su tramo
// por defecto usa el endpoint cacheado. SECOP I: Celebrado + vencido (ver
// moraConditionsSecop1), rápido en todos los rangos (~1s), va directo.
export function useMora(filters = {}, limit = 100, orden = 'fecha', rango = 'todos', fuente = 'secop2', tipo = '', factura = '') {
  const esSecop1 = fuente === 'secop1'
  const usarCache = !import.meta.env.DEV && !esSecop1 && !tipo && !factura && esCombinacionPorDefecto(limit, orden, rango)

  return useQuery({
    queryKey: ['mora', 'lista', fuente, filters, limit, orden, rango, tipo, factura],
    queryFn: () => {
      if (esSecop1) return socrataQuery(DS1, soqlMoraListaSecop1(filters, limit, orden, rango, tipo))
      return usarCache
        ? fetchOwnApi('/api/alertas-vencidos', filters)
        : socrataQuery(DS, soqlMoraLista(filters, limit, orden, rango, tipo, factura))
    },
    select: esSecop1 ? adaptListSecop1 : adaptList,
  })
}

// null si la respuesta es de antes de estos campos (el Panorama guardado).
export function leerFacturaronTodo(r) {
  if (r.fact_recientes == null) return null
  const [recientes, medios, antiguos] = [r.fact_recientes, r.fact_medios, r.fact_antiguos].map((x) => Number(x) || 0)
  return { recientes, medios, antiguos, todos: recientes + medios + antiguos }
}

// Los tramos de vencidos de un solo tipo de contrato (SECOP II), con las mismas
// condiciones de la tarjeta del Panorama, que cuenta todos los tipos juntos.
export function useMoraDeTipo(filters, tipo) {
  return useQuery({
    enabled: Boolean(tipo),
    queryKey: ['mora', 'tramos', filters, tipo],
    queryFn: () => {
      const es = (r) => RANGOS_VENCIMIENTO[r].join(' AND ')
      const where = buildWhere(whereFromFilters(filters, [...moraConditions(), ...soloTipo(tipo)]))
      return socrataQuery(DS, `SELECT count(*) as total, ${['recientes', 'medios', 'antiguos']
        .map((r) => `sum(case(${es(r)}, 1, true, 0)) as ${r}`).join(', ')},
        ${soqlFacturaronTodo()},
        sum(case(${es('recientes')}, valor_del_contrato, true, 0)) as v_recientes,
        sum(case(${es('recientes')} AND valor_facturado > 0, ${FACTURADO_SOQL}, true, 0)) as f_recientes ${where} LIMIT 1`)
    },
    select: ([r = {}]) => ({
      total: Number(r.total) || 0,
      recientes: Number(r.recientes) || 0,
      medios: Number(r.medios) || 0,
      antiguos: Number(r.antiguos) || 0,
      sinFacturarRecientes: Math.max(0, (Number(r.v_recientes) || 0) - (Number(r.f_recientes) || 0)),
      facturaronTodo: leerFacturaronTodo(r),
    }),
  })
}

// El ranking de entidades en mora vive en useDashboard (entidadesMora): lo
// consume el desplegable de Panorama y se carga de forma diferida. Aquí había
// una segunda versión que nadie usaba.
