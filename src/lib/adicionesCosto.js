// "Adiciones de presupuesto" (Alertas) y su mitad de anomalías, que reusa
// "Valores implausibles" (Errores). Sin React: lo usan el hook
// (src/hooks/useAdiciones.js) y el precálculo diario de la lista nacional
// (scripts/calcular-adiciones.mjs), que en vivo tardaba 124 s.

import { socrataQuery } from './socrataClient.js'
import { DATASETS, CONTRACT_FIELDS, CONTRACT_FIELDS_SECOP1 } from './constants.js'
import {
  whereFromFilters, buildWhere, soloContratosValidos, esc,
  whereFromFiltrosSecop1, soloContratosValidosSecop1, cuantiaPosibleSecop1, VALOR_SECOP1_SOQL,
} from './soql.js'
import { adaptList } from '../adapters/secop2Adapter.js'
import { adaptList as adaptListSecop1 } from '../adapters/secop1Adapter.js'
import { valorOriginalDe, clasificarAdicion } from './adiciones.js'

const DS = DATASETS.CONTRATOS
const DS1 = DATASETS.PROCESOS_SECOP1
const DS_PROCESOS = 'p6dx-8zbt'

// ---------------------------------------------------------------------------
// ADICIONES DE COSTO — cálculo exacto cruzando con el dataset de Procesos.
//
// adición = valor_del_contrato (actual)  −  valor original del proceso
//
// El valor original sale de dos referencias, según la modalidad:
//   · valor_total_adjudicacion → procesos competitivos (exacto)
//   · precio_base              → contratación directa (no hay adjudicación,
//                                pero sí presupuesto oficial del proceso)
// Cota superior de 1 billón para descartar valores absurdos mal digitados.
// ---------------------------------------------------------------------------
// Devuelve un mapa id_del_portafolio → { adjudicado, base }.
//
// Agrupa con GROUP BY porque un mismo proceso tiene VARIAS filas en el dataset
// de Procesos (una por fase: apertura, selección, adjudicación...). Antes se
// traían las filas crudas con un LIMIT por lote, y ese límite las cortaba: un
// lote de 60 procesos generaba ~256 filas, se pedían 180, y los procesos del
// final quedaban sin cruce. Así desaparecían contratos reales de la lista —
// entre ellos el de la malla vial de la calle 72 en Barranquilla, con 12.600
// millones de adición. Con GROUP BY cada proceso ocupa una sola fila y el
// LIMIT vuelve a ser exacto. max() además resuelve qué valor gana entre fases:
// nos quedamos con el mayor adjudicado y el mayor precio base registrados.
export async function traerProcesos(ids) {
  const mapa = new Map()
  const CHUNK = 75
  // Los lotes van a la vez (ver traerHistorial en adicionesPlazo.js).
  const lotes = []
  for (let i = 0; i < ids.length; i += CHUNK) lotes.push(ids.slice(i, i + CHUNK).map((x) => `'${esc(x)}'`).join(','))
  const respuestas = await Promise.all(lotes.map((lote) =>
    socrataQuery(
      DS_PROCESOS,
      `SELECT id_del_portafolio,
              max(valor_total_adjudicacion) as adjudicado,
              max(precio_base) as base
       WHERE id_del_portafolio IN (${lote})
       GROUP BY id_del_portafolio
       LIMIT ${CHUNK}`,
    )))
  for (const rows of respuestas) {
    for (const r of rows) {
      mapa.set(r.id_del_portafolio, {
        adjudicado: parseFloat(r.adjudicado ?? 0),
        base: parseFloat(r.base ?? 0),
      })
    }
  }
  return mapa
}

export async function adicionesCosto(filters = {}, limit = 150) {
  const where = buildWhere(
    whereFromFilters(filters, [
      soloContratosValidos(),
      'proceso_de_compra IS NOT NULL',
      'valor_del_contrato > 100000000',
      'valor_del_contrato < 1000000000000',
    ]),
  )
  // SECOP I no necesita el cruce: sus dos mitades viven en la MISMA fila
  // —`cuantia_contrato` es lo pactado y `valor_contrato_con_adiciones` lo
  // vigente—. Es la razón por la que llegar a estos 286.532 contratos que
  // crecieron en valor (medido ago 2026) sale más barato que lo que ya se
  // construyó para SECOP II, donde hace falta cruzar dos datasets.
  const where1 = buildWhere(
    whereFromFiltrosSecop1(filters, [
      soloContratosValidosSecop1(),
      cuantiaPosibleSecop1(),
      'cuantia_contrato > 0',
      // Que de verdad haya crecido. Si `valor_contrato_con_adiciones` viene
      // vacío, el coalesce devuelve la propia cuantía y la fila no entra:
      // es exactamente lo que queremos, un contrato sin adiciones anotadas.
      `${VALOR_SECOP1_SOQL} > cuantia_contrato`,
      // Mismas cotas de cuantía que el lado de SECOP II, para que las dos
      // mitades de la tabla hablen del mismo tamaño de contrato.
      `${VALOR_SECOP1_SOQL} > 100000000`,
      `${VALOR_SECOP1_SOQL} < 1000000000000`,
    ]),
  )
  const [contratos, filas1] = await Promise.all([
    socrataQuery(DS, `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY valor_del_contrato DESC LIMIT ${limit}`),
    // Complemento, no fuente: si SECOP I falla, la tabla sale igual.
    socrataQuery(DS1, `SELECT ${CONTRACT_FIELDS_SECOP1} ${where1} ORDER BY ${VALOR_SECOP1_SOQL} DESC LIMIT ${limit}`)
      .catch(() => []),
  ])
  const adaptados = adaptList(contratos)

  const ids = [...new Set(adaptados.map((c) => c.processId).filter(Boolean))]
  const mapa = ids.length ? await traerProcesos(ids) : new Map()

  const adiciones = []
  const anomalias = []
  const clasificar = (c, valorOriginal, referencia) => {
    const clas = clasificarAdicion(c.contractValue, valorOriginal)
    if (!clas) return
    const fila = {
      ...c, valorOriginal, referencia,
      adicion: clas.adicion,
      pctAdicion: clas.pctAdicion,
    }
    // Con motivo, el dato no es creíble como sobrecosto real (múltiplo
    // exacto de digitación o crecimiento imposible): va a anomalías.
    if (clas.motivo) anomalias.push({ ...fila, multiplo: clas.multiplo, motivo: clas.motivo })
    else adiciones.push(fila)
  }

  for (const c of adaptados) {
    const original = valorOriginalDe(mapa.get(c.processId))
    if (!original) continue
    clasificar(c, original.valor, original.referencia)
  }

  // SECOP I. Pasa por el MISMO `clasificarAdicion` a propósito: es donde
  // viven las guardas que este campo necesita más que ninguno —su valor no
  // tiene los controles de SECOP II—, y así los múltiplos de digitación y
  // los crecimientos imposibles se apartan con el mismo criterio en las dos
  // fuentes en vez de con dos varas distintas.
  const adaptados1 = adaptListSecop1(filas1)
  for (let i = 0; i < adaptados1.length; i++) {
    // adaptList mantiene el orden 1:1, así que la fila cruda de al lado es
    // la de este contrato. Se lee de ahí porque el adaptador expone el valor
    // vigente, no la cuantía pactada, que es justo el original que hace falta.
    const original = parseFloat(filas1[i]?.cuantia_contrato)
    if (!(original > 0)) continue
    clasificar(adaptados1[i], original, 'cuantia')
  }

  adiciones.sort((a, b) => b.adicion - a.adicion)
  anomalias.sort((a, b) => b.adicion - a.adicion)
  return { adiciones, anomalias }
}
