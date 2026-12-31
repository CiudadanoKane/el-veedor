// "Adiciones de plazo" y "Plazo y presupuesto" (Alertas). Sin React: las usan
// los hooks (src/hooks/useAdiciones.js) y el precálculo diario de las listas
// nacionales (scripts/calcular-adiciones.mjs), que en vivo tardaban 22 y 36 s.

import { socrataQuery } from './socrataClient.js'
import { DATASETS, CONTRACT_FIELDS, CONTRACT_FIELDS_SECOP1 } from './constants.js'
import {
  whereFromFilters, buildWhere, soloContratosValidos, esc,
  whereFromFiltrosSecop1, soloContratosValidosSecop1, cuantiaPosibleSecop1, VALOR_SECOP1_SOQL,
} from './soql.js'
import { adaptList } from '../adapters/secop2Adapter.js'
import { valorOriginalDe, clasificarAdicion, plazoDelContrato } from './adiciones.js'
import { horaColombia } from './horaColombia.js'
import { traerProcesos } from './adicionesCosto.js'

const DS = DATASETS.CONTRATOS
const DS1 = DATASETS.PROCESOS_SECOP1

// Órdenes permitidos (lista blanca — nunca interpolar texto libre en SoQL)
const ORDEN_ADIC = {
  dias: 'dias_adicionados DESC',
  valor: 'valor_del_contrato DESC',
}

// Historial de modificaciones de varios contratos, en una consulta por lote:
// las 50 filas de la tabla a la vez en vez de cincuenta consultas. Sin esto, el
// ranking mostraba `dias_adicionados`, que declara UNA sola de las prórrogas
// —en el contrato 202002796, 30 días de los 1.014 reales—.
//
// Devuelve las modificaciones con la MISMA FORMA que useModificaciones
// ({ fecha, dias, finContrato }), a propósito: así las dos vistas —la fila de
// la tabla y la ficha que se despliega al hacer clic— pasan por el mismo
// `plazoDelContrato` y no pueden dar cifras distintas del mismo hecho. Ya pasó:
// con dos implementaciones parecidas pero no idénticas, la fila decía +3.289
// donde su propio desplegable decía +3.286.
//
// La desduplicación por `identificador_modificacion` también es la de
// useModificaciones: el dataset trae varias filas por modificación, una por
// versión del registro.
export async function traerHistorial(ids) {
  const porContrato = new Map()
  if (!ids.length) return porContrato
  const CHUNK = 40
  // Los lotes van a la vez: en fila, 250 contratos tardaban 13,6 s; así, 2,4 s
  // (medido en dic 2026).
  const lotes = []
  for (let i = 0; i < ids.length; i += CHUNK) lotes.push(ids.slice(i, i + CHUNK).map((x) => `'${esc(x)}'`).join(','))
  const respuestas = await Promise.all(lotes.map((lote) =>
    socrataQuery(
      'u8cx-r425',
      `SELECT id_contrato, identificador_modificacion, dias_extendidos,
              fecha_de_aprobacion, valor_modificacion, fecha_fin_contrato
       WHERE id_contrato IN (${lote}) AND estado_modificacion = 'Publicado'
       LIMIT 5000`,
    )))
  for (const rows of respuestas) {
    for (const r of rows) {
      if (!porContrato.has(r.id_contrato)) porContrato.set(r.id_contrato, new Map())
      const vistas = porContrato.get(r.id_contrato)
      const clave =
        r.identificador_modificacion || `${r.fecha_de_aprobacion}-${r.valor_modificacion}`
      const dias = parseInt(r.dias_extendidos ?? 0, 10) || 0
      const existente = vistas.get(clave)
      // Mismo criterio EXACTO que useModificaciones (ver ahí el porqué): el
      // `dias_extendidos` más alto entre versiones de una misma modificación,
      // para que esta consulta por lote y la individual de la ficha no puedan
      // elegir versiones distintas del mismo grupo y divergir.
      if (!existente) {
        vistas.set(clave, { fecha: horaColombia(r.fecha_de_aprobacion), dias, finContrato: horaColombia(r.fecha_fin_contrato) })
      } else if (dias > existente.dias) {
        existente.dias = dias
      }
    }
  }
  const resumen = new Map()
  for (const [id, vistas] of porContrato) resumen.set(id, [...vistas.values()])
  return resumen
}

// Mismo orden, con los nombres de campo de SECOP I.
const ORDEN_ADIC_SECOP1 = {
  dias: 'tiempo_adiciones_en_dias DESC',
  valor: `${VALOR_SECOP1_SOQL} DESC`,
}

// Fuera los contratos de valor $0: convenios sin recursos (comodatos,
// aprovechamiento de inmuebles, cooperación académica). Alargar uno no pone
// dinero público en juego, y llenaban el tope de la lista. Caso que lo motivó
// (nov 2026): Señales de Barranquilla abría con "amplió su plazo en un 984%",
// el convenio CO1.PCCNTR.3519258 de $0 entre el Distrito y Puerta de Oro, que
// pasó de 334 días a 10 años en su tercer mes; el segundo caso de la nota
// también era un convenio de $0. Siguen en el buscador.
const SIN_VALOR_CERO = 'valor_del_contrato > 0'

// Las filas crudas: quien las muestra las arma con `select` (useAdicionesTiempo).
export async function adicionesTiempo(filters = {}, limit = 50, orden = 'dias') {
  const orderBy = ORDEN_ADIC[orden] || ORDEN_ADIC.dias
  const orderBy1 = ORDEN_ADIC_SECOP1[orden] || ORDEN_ADIC_SECOP1.dias
  // Cota superior 3650 días (10 años): valores mayores son basura de SECOP
  // (p.ej. 730.546) que contamina el ranking. Se aplica a las dos fuentes.
  const where = buildWhere(
    whereFromFilters(filters, [
      soloContratosValidos(),
      'dias_adicionados > 0',
      'dias_adicionados <= 3650',
      SIN_VALOR_CERO,
    ]),
  )
  const where1 = buildWhere(
    whereFromFiltrosSecop1(filters, [
      soloContratosValidosSecop1(),
      // El saneamiento de cuantías va también aquí: la tabla muestra el
      // valor del contrato, y SECOP I no tiene los controles de SECOP II.
      cuantiaPosibleSecop1(),
      'tiempo_adiciones_en_dias > 0',
      'tiempo_adiciones_en_dias <= 3650',
      `${VALOR_SECOP1_SOQL} > 0`,
    ]),
  )
  const [filas2, filas1] = await Promise.all([
    socrataQuery(DS, `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY ${orderBy} LIMIT ${limit}`),
    // Si SECOP I falla, la lista sigue saliendo con SECOP II en vez de
    // dejar la sección entera en error: es un complemento, no la fuente.
    socrataQuery(DS1, `SELECT ${CONTRACT_FIELDS_SECOP1} ${where1} ORDER BY ${orderBy1} LIMIT ${limit}`)
      .catch(() => []),
  ])

  // El campo `dias_adicionados` por el que se ordena arriba NO acumula (ver
  // plazoDelContrato): declara una sola de las prórrogas. Sirve para
  // preseleccionar candidatos —quien tiene el campo en cero no tiene
  // prórrogas—, pero las cifras que se MUESTRAN se recalculan aquí desde el
  // historial real, en dos consultas por lote para las 50 filas en vez de
  // una por contrato.
  const ids = [...new Set(adaptList(filas2).map((c) => c.id).filter(Boolean))]
  const procesos = [...new Set(adaptList(filas2).map((c) => c.processId).filter(Boolean))]
  const [historial, base] = await Promise.all([
    traerHistorial(ids).catch(() => new Map()),
    procesos.length ? traerProcesos(procesos).catch(() => new Map()) : Promise.resolve(new Map()),
  ])
  return { filas2, filas1, historial: [...historial], base: [...base] }
}

// Umbrales de "adición de tiempo excesiva", que usa usePrevalenciaAdicionTiempo
// (useAdiciones.js) para contar qué tan extendido está el problema.
//
// El umbral se despeja algebraicamente para poder filtrar en el servidor:
//   pct = días / plazo_original,  con plazo_original = (fin − inicio) − días
//   pct > 0,5  ⟺  días × 3   > (fin − inicio)
//   pct > 1    ⟺  días × 2   > (fin − inicio)
//   pct > 2    ⟺  días × 1,5 > (fin − inicio)
export const NIVELES_ADICION = {
  media: { label: 'Más del 50%', factor: 3 },
  alta: { label: 'Más del 100%', factor: 2 },
  critica: { label: 'Más del 200%', factor: 1.5 },
}

const BASE_ADICION_TIEMPO = [
  soloContratosValidos(),
  'dias_adicionados > 0',
  'dias_adicionados <= 3650',
  // Mismo universo que la lista (ver SIN_VALOR_CERO): el conteo de arriba y
  // las filas de abajo hablan de los mismos contratos.
  SIN_VALOR_CERO,
  // Sin este resguardo, un contrato con fechas invertidas (fin antes que
  // inicio) da una duración negativa y "supera" cualquier umbral por error de
  // dato, no por adición real.
  'fecha_de_fin_del_contrato > fecha_de_inicio_del_contrato',
]

export function prevalenciaAdicionTiempo(filters = {}) {
  const duracion = 'date_diff_d(fecha_de_fin_del_contrato, fecha_de_inicio_del_contrato)'
  const umbral = (factor) => `dias_adicionados * ${factor} > ${duracion}`
  const where = buildWhere(whereFromFilters(filters, BASE_ADICION_TIEMPO))
  return socrataQuery(
    DS,
    `SELECT count(id_contrato) as total,
            sum(case(${umbral(NIVELES_ADICION.media.factor)}, 1, true, 0)) as mas50,
            sum(case(${umbral(NIVELES_ADICION.alta.factor)}, 1, true, 0)) as mas100,
            sum(case(${umbral(NIVELES_ADICION.critica.factor)}, 1, true, 0)) as mas200
     ${where} LIMIT 1`,
  )
}

// Contratos que crecieron en las DOS dimensiones: más plazo y más plata.
//
// Es la intersección de las otras dos alertas, y la señal más fuerte de que lo
// pactado no era realista: pedir más tiempo puede ser un imprevisto, y pedir más
// plata también, pero las dos cosas a la vez describen un contrato que se firmó
// con un alcance que no correspondía a su plazo ni a su presupuesto.
//
// Medido antes de construirlo, sobre los 138.913 contratos evaluables del
// Atlántico: 5,6% cayeron aquí (7.829). Ni tan común que no signifique nada, ni
// tan raro que no valga la pena mirarlo. De los que crecieron en valor, casi la
// mitad creció también en plazo.
//
// El filtro por días va PRIMERO y en el servidor porque `dias_adicionados` está
// indexado y recorta el universo a una fracción; el crecimiento en valor exige
// cruzar con el dataset de Procesos y solo se calcula sobre los que ya pasaron
// ese filtro. Al revés —traer los de mayor valor y mirar el plazo después—
// habría que cruzar muchísimos más para quedarse con los mismos.
//
// `dias_adicionados` sirve para PRESELECCIONAR (mismo criterio que
// useAdicionesTiempo: quien tiene el campo en cero no tiene prórrogas), pero
// los "Días añadidos" que se MUESTRAN salen del historial real, igual que en
// esa otra lista — hasta ago 2026 esta pestaña no lo cruzaba, y por eso podía
// mostrar un número distinto del que ya corregía "Adiciones de plazo" para el
// mismo contrato: verificado sobre 25 contratos reales, 13 diferían, hasta 2x
// (CTO690-18: 2.012 declarados, 4.023 reales).
export async function adicionesAmbas(filters = {}, limit = 250) {
  const where = buildWhere(
    whereFromFilters(filters, [
      soloContratosValidos(),
      'proceso_de_compra IS NOT NULL',
      // Mismas cotas que useAdicionesTiempo: por encima de 3650 días el dato
      // es basura de SECOP (p. ej. 730.546) y contamina el ranking.
      'dias_adicionados > 0',
      'dias_adicionados <= 3650',
    ]),
  )
  // Se ordena por valor: entre los que ya cumplen "creció en plazo", los que
  // más importan para la veeduría son los de mayor cuantía.
  const contratos = await socrataQuery(
    DS,
    `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY valor_del_contrato DESC LIMIT ${limit}`,
  )
  const adaptados = adaptList(contratos)

  const idsProceso = [...new Set(adaptados.map((c) => c.processId).filter(Boolean))]
  const idsContrato = [...new Set(adaptados.map((c) => c.id).filter(Boolean))]
  const [mapa, historial] = await Promise.all([
    idsProceso.length ? traerProcesos(idsProceso) : Promise.resolve(new Map()),
    idsContrato.length ? traerHistorial(idsContrato).catch(() => new Map()) : Promise.resolve(new Map()),
  ])

  const filas = []
  let sinValorOriginal = 0
  for (const c of adaptados) {
    const original = valorOriginalDe(mapa.get(c.processId))
    if (!original) { sinValorOriginal++; continue }
    const clas = clasificarAdicion(c.contractValue, original.valor)
    // Sin adición de valor no entra: creció en plazo, pero no en plata, y
    // eso ya lo cuenta "Adiciones de plazo".
    if (!clas) continue
    // Con motivo, el dato no es creíble como sobrecosto (múltiplo exacto de
    // digitación o crecimiento imposible). Mismo criterio que las otras dos.
    if (clas.motivo) continue
    // Y por abajo: un contrato que creció unos pesos sobre una base de miles
    // de millones no es una adición, es redondeo del registro. Se veía en la
    // tabla como "+$ 0 · +0%", una fila cuyos propios números dicen que no
    // creció nada. El corte es el mismo 1% que se muestra, así que no puede
    // aparecer una fila en 0. Medido en Atlántico: quita 5 de 178.
    if (clas.pctAdicion < 1) continue
    // Mismo cálculo que useAdicionesTiempo y la ficha: si el historial no
    // reconstruye (SECOP I no aplica aquí, pero un contrato sin
    // modificaciones publicadas sí puede darse), se cae al campo crudo.
    const plazo = plazoDelContrato({
      modificaciones: historial.get(c.id),
      inicio: c.startDate,
      fin: c.endDate,
      diasCampo: c.daysAdded,
    })
    filas.push({
      ...c,
      valorOriginal: original.valor,
      adicion: clas.adicion,
      pctAdicion: clas.pctAdicion,
      referencia: original.referencia,
      // Se sobreescribe daysAdded (no se añade un campo aparte) para que el
      // orden "Más días" y la columna de Adiciones.jsx usen el real sin
      // tocar ese archivo; se conserva el declarado por SECOP para decirlo
      // en la tabla cuando difiere, igual que en "Adiciones de plazo".
      daysAdded: plazo.diasAcumulados,
      daysAddedCampo: c.daysAdded,
      prorrogas: plazo.prorrogas,
    })
  }
  filas.sort((a, b) => b.adicion - a.adicion)
  // `revisados` y `sinValorOriginal` se declaran en la UI: sin ellos, una
  // lista corta parecería decir "aquí casi no pasa" cuando en realidad puede
  // ser que no se pudo establecer el valor original.
  return { filas, revisados: adaptados.length, sinValorOriginal }
}

// Las dos pestañas en todo el país, tal como se abren: el precálculo diario.
export async function listasNacionalesDePlazo() {
  const [dias, valor, prevalencia, ambas] = await Promise.all([
    adicionesTiempo({}, 50, 'dias'),
    adicionesTiempo({}, 50, 'valor'),
    prevalenciaAdicionTiempo({}),
    adicionesAmbas({}),
  ])
  if (dias.filas2.length < 50 || valor.filas2.length < 50 || !(Number(prevalencia[0]?.total) > 0) || ambas.filas.length < 20) {
    throw new Error('listas nacionales de plazo incompletas')
  }
  return { plazo: { dias, valor, prevalencia }, ambas }
}
