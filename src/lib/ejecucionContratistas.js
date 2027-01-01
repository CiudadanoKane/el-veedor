import { FACTURADO_SOQL } from './facturado.js'
import { socrataQuery } from './socrataClient.js'
import { DATASETS, CONTRACT_FIELDS } from './constants.js'
import { secop2Adapter } from '../adapters/secop2Adapter.js'
import { whereFromFilters, buildWhere, soloContratosValidos, finVencido } from './soql.js'
import { valorMasFrecuente, documentoIdentifica } from './identidad.js'
import { sinEntidadesPublicas } from './contratistasPublicos.js'

const DS = DATASETS.CONTRATOS

// Universo evaluable: contratos cuyo dato permite juzgar la ejecución.
//
// Este filtro no es cosmético, es la condición para que el índice sea justo.
// Un contrato con fecha de fin en el año 205, o con un valor mil veces mayor
// por un error de digitación, produciría un atraso inventado — y el contratista
// cargaría con un error que cometió la entidad al registrar. Antes de medir a
// alguien hay que descartar el dato que no permite medirlo.
//
// Antes del margen de 30 días quedaban 4.727.389 de 5.306.287 (89%).
export function condicionesEvaluables() {
  return [
    soloContratosValidos(),
    documentoIdentifica(),
    'fecha_de_inicio_del_contrato IS NOT NULL',
    'fecha_de_fin_del_contrato IS NOT NULL',
    // Fechas coherentes y dentro de un rango posible
    'fecha_de_fin_del_contrato >= fecha_de_inicio_del_contrato',
    `fecha_de_fin_del_contrato >= '2000-01-01T00:00:00'`,
    // Solo contratos cuyo plazo terminó hace más de 30 días: los vigentes no
    // se pueden juzgar, y los recién terminados aún pueden tener facturas o
    // prórrogas sin registrar. Mismo margen que los vencidos (ver soql.js).
    `fecha_de_fin_del_contrato < '${finVencido()}'`,
    'valor_del_contrato > 0',
    // Más de diez años de prórroga es un error de digitación, no una prórroga
    'dias_adicionados <= 3650',
  ]
}

const CON_PRORROGA = 'dias_adicionados > 0'

// Prórroga que supera el plazo originalmente pactado. Se evita multiplicar
// porque el plazo original es (fin − inicio) − días añadidos: si los días
// añadidos superan a esa diferencia, la prórroga pasó del 100%.
const PRORROGA_MAYOR_AL_PLAZO =
  `dias_adicionados > date_diff_d(fecha_de_fin_del_contrato, fecha_de_inicio_del_contrato) - dias_adicionados`

const SUMA_PRORROGADOS = `sum(case(${CON_PRORROGA}, 1, true, 0))`
const SUMA_EXCESIVAS = `sum(case(${PRORROGA_MAYOR_AL_PLAZO}, 1, true, 0))`
const SUMA_VALOR_PRORROGADO = `sum(case(${CON_PRORROGA}, valor_del_contrato, true, 0))`
const SUMA_VALOR = 'sum(valor_del_contrato)'
const CONTEO = 'count(id_contrato)'

// Mínimo de contratos evaluables para entrar al índice.
//
// Con uno solo prorrogado la tasa daría 100%. Los contratistas tienen carteras
// mucho más pequeñas que las entidades, así que el piso es más bajo que los 500
// del índice de entidades.
export const UMBRAL_CONTRATOS = 50

// Cada métrica define su propia razón, porque no todas se dividen entre el
// número de contratos: la ponderada por cuantía se divide entre el valor.
//
// Esa distinción no es un tecnicismo. MONTAGAS prorroga el 11,6% de sus
// contratos pero el 98,5% de su cuantía: se prorrogan los grandes y no los
// pequeños, un patrón que la tasa por número esconde por completo.
//
// `explicacion` va debajo del selector, en la página: el rótulo solo no
// alcanza. "Prórroga mayor al plazo" —el nombre que tuvo la tercera— no se
// entendía (¿mayor a qué plazo?), y "cuantía" es jerga.
export const METRICAS = {
  prorroga: {
    corta: 'Qué parte de sus contratos tuvo prórroga',
    referencia: 'tasaProrroga',
    decimales: 1,
    label: 'Por número de contratos',
    explicacion: 'Qué parte de sus contratos necesitó al menos una prórroga.',
    razon: `${SUMA_PRORROGADOS} / ${CONTEO}`,
  },
  cuantia: {
    corta: 'Qué parte del dinero se prorrogó',
    referencia: 'tasaCuantia',
    decimales: 1,
    label: 'Por valor contratado',
    explicacion:
      'Qué parte del dinero de sus contratos estuvo en contratos prorrogados. Muestra si los que se alargan son los grandes.',
    razon: `${SUMA_VALOR_PRORROGADO} / ${SUMA_VALOR}`,
  },
  excesiva: {
    corta: 'Qué parte de sus contratos duplicó su plazo',
    referencia: 'tasaExcesiva',
    decimales: 2,
    label: 'Plazo más que duplicado',
    explicacion:
      'Qué parte de sus contratos se prorrogó por más tiempo del que se había pactado al firmar: por ejemplo, uno de 6 meses que terminó durando más de un año.',
    razon: `${SUMA_EXCESIVAS} / ${CONTEO}`,
  },
}

const entero = (v) => parseInt(v ?? 0, 10) || 0
const numero = (v) => {
  const n = parseFloat(v)
  return isNaN(n) ? 0 : n
}
const tasa = (parte, total) => (total ? (parte / total) * 100 : 0)

// Filas que se muestran, y candidatas que se piden para llegar a ellas después
// de quitar las entidades públicas contratadas por otras (Puerta de Oro, EDUBAR,
// ETB…), igual que en "Quién recibe más". Ver contratistasPublicos.js.
const FILAS = 25
const CANDIDATAS = 75

// Cálculo en vivo contra Socrata. Sin dependencias de React: lo usan el hook
// (src/hooks/useEjecucionContratistas.js), /api/noticias-actores y el
// precálculo diario (scripts/calcular-ejecucion-contratistas.mjs).
export function ejecucionContratistasQueryOptions(filters = {}, extremo = 'peor', metrica = 'prorroga') {
  const activa = METRICAS[metrica] || METRICAS.prorroga

  return {
    queryKey: ['ejecucion', 'contratistas', 'v4', filters, extremo, metrica],
    queryFn: async () => {
      const where = buildWhere(whereFromFilters(filters, condicionesEvaluables()))
      const sinFiltro = buildWhere(condicionesEvaluables())
      // Los días del país (para «Plazos alargados» frente al país) suman la
      // duración de todos los contratos: en vivo tarda más de un minuto. Solo
      // se piden sin filtro, que es lo que corre el precálculo diario; con un
      // lugar elegido, la tarjeta los lee de ese precálculo.
      const conDias = !filters.department && !filters.city && !filters.entity

      const orden =
        extremo === 'peor'
          ? `${activa.razon} DESC`
          : `${activa.razon} ASC, ${CONTEO} DESC`

      const [filas, nacional] = await Promise.all([
        socrataQuery(
          DS,
          `SELECT documento_proveedor, count(id_contrato) as n,
                  count(distinct nombre_entidad) as entidades,
                  ${SUMA_PRORROGADOS} as prorrogados,
                  ${SUMA_EXCESIVAS} as excesivas,
                  ${SUMA_VALOR_PRORROGADO} as valor_prorrogado,
                  ${SUMA_VALOR} as valor_total,
                  sum(${FACTURADO_SOQL}) as facturado,
                  sum(dias_adicionados) as dias_anadidos,
                  max(dias_adicionados) as max_anadidos,
                  sum(date_diff_d(fecha_de_fin_del_contrato, fecha_de_inicio_del_contrato)) as dias_totales
           ${where}
           GROUP BY documento_proveedor
           HAVING count(id_contrato) >= ${UMBRAL_CONTRATOS}
           ORDER BY ${orden}
           LIMIT ${CANDIDATAS}`,
        ),
        socrataQuery(
          DS,
          `SELECT count(id_contrato) as n,
                  ${SUMA_PRORROGADOS} as prorrogados,
                  ${SUMA_EXCESIVAS} as excesivas,
                  ${SUMA_VALOR_PRORROGADO} as valor_prorrogado,
                  ${SUMA_VALOR} as valor_total
                  ${conDias ? `, sum(dias_adicionados) as dias_anadidos,
                  sum(date_diff_d(fecha_de_fin_del_contrato, fecha_de_inicio_del_contrato)) as dias_totales` : ''}
           ${sinFiltro}`,
        ),
      ])

      // Antes de buscar nombres: la consulta de nombres va con la lista IN.
      const privadas = (
        await sinEntidadesPublicas(filas, (r) => r.documento_proveedor)
      ).slice(0, FILAS)

      const documentos = privadas.map((r) => r.documento_proveedor).filter(Boolean)
      let nombres = []
      if (documentos.length) {
        const lista = documentos.map((d) => `'${d.replace(/'/g, "''")}'`).join(', ')
        // El nombre por frecuencia y no con max(), que devuelve el
        // alfabéticamente último. Ver valorMasFrecuente.
        nombres = await socrataQuery(
          DS,
          `SELECT documento_proveedor, proveedor_adjudicado, tipodocproveedor,
                  count(id_contrato) as n
           WHERE ${soloContratosValidos()} AND documento_proveedor IN (${lista})
           GROUP BY documento_proveedor, proveedor_adjudicado, tipodocproveedor`,
        )
      }

      const porContratista = new Map()
      for (const r of nombres) {
        if (!porContratista.has(r.documento_proveedor)) {
          porContratista.set(r.documento_proveedor, [])
        }
        porContratista.get(r.documento_proveedor).push(r)
      }

      const g = nacional[0] || {}
      const totalPais = entero(g.n)

      return {
        contratistas: privadas.map((r) => {
          const n = entero(r.n)
          const anadidos = entero(r.dias_anadidos)
          const totales = entero(r.dias_totales)
          const suyas = porContratista.get(r.documento_proveedor) || []
          // Plazo originalmente pactado = duración total − lo que se añadió
          const pactados = Math.max(0, totales - anadidos)
          const valorTotal = numero(r.valor_total)
          return {
            documento: r.documento_proveedor,
            nombre: valorMasFrecuente(suyas, 'proveedor_adjudicado')?.valor,
            tipoDocumento: valorMasFrecuente(suyas, 'tipodocproveedor')?.valor,
            total: n,
            entidades: entero(r.entidades),
            prorrogados: entero(r.prorrogados),
            excesivas: entero(r.excesivas),
            tasaProrroga: tasa(entero(r.prorrogados), n),
            tasaExcesiva: tasa(entero(r.excesivas), n),
            valorTotal,
            valorProrrogado: numero(r.valor_prorrogado),
            tasaCuantia: tasa(numero(r.valor_prorrogado), valorTotal),
            tasaSinFacturar: tasa(Math.max(0, valorTotal - numero(r.facturado)), valorTotal),
            // Para el detalle de la tarjeta: días añadidos en total y la
            // prórroga más larga de un solo contrato.
            diasAnadidos: anadidos,
            maxAnadidos: entero(r.max_anadidos),
            // Días añadidos por cada 100 originalmente pactados
            intensidad: pactados ? (anadidos / pactados) * 100 : 0,
          }
        }),
        referencia: {
          total: totalPais,
          tasaProrroga: tasa(entero(g.prorrogados), totalPais),
          tasaExcesiva: tasa(entero(g.excesivas), totalPais),
          tasaCuantia: tasa(numero(g.valor_prorrogado), numero(g.valor_total)),
          // Días añadidos por cada 100 pactados, en todo el país.
          intensidad: (() => {
            if (g.dias_totales == null) return null
            const a = entero(g.dias_anadidos)
            const p = Math.max(0, entero(g.dias_totales) - a)
            return p ? (a / p) * 100 : null
          })(),
        },
      }
    },
  }
}

// La nota "Patrón de prórrogas" de Señales: la misma tabla de "Quién más
// prorroga" (más prórrogas, por número de contratos). Desde nov 2026 la tabla
// ya sale sin entidades públicas —Puerta de Oro encabezaba la de Barranquilla
// también en Rankings—, así que es la misma consulta.
export function prorrogasNoticiasQueryOptions(filters = {}) {
  const base = ejecucionContratistasQueryOptions(filters, 'peor', 'prorroga')
  return {
    queryKey: ['noticias', 'prorrogas', 'v2', filters],
    queryFn: base.queryFn,
  }
}

// Sobre una tabla ya calculada (el precálculo diario, en /api/noticias-actores).
// Con el precálculo de antes de nov 2026 todavía hacía falta; con el nuevo no
// quita nada.
export async function tablaSinEntidadesPublicas(tabla) {
  return { ...tabla, contratistas: await sinEntidadesPublicas(tabla.contratistas) }
}

// Detalle de un contratista en «Quién más prorroga», al abrirlo: el contrato
// con la prórroga más larga (para poder verlo) y en cuántas entidades
// distintas prorrogó. Mismas condiciones y mismo lugar que el ranking.
export function detalleProrrogasQueryOptions(documento, filters = {}) {
  return {
    queryKey: ['ejecucion', 'detalle-prorrogas', documento, filters],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const where = buildWhere(
        whereFromFilters(filters, [
          ...condicionesEvaluables(),
          `documento_proveedor = '${String(documento).replace(/'/g, "''")}'`,
          'dias_adicionados > 0',
        ]),
      )
      const [mayor, entidades] = await Promise.all([
        socrataQuery(DS, `SELECT ${CONTRACT_FIELDS} ${where} ORDER BY dias_adicionados DESC LIMIT 1`),
        socrataQuery(DS, `SELECT count(distinct nombre_entidad) as n ${where}`),
      ])
      return {
        mayor: mayor[0] ? secop2Adapter(mayor[0]) : null,
        entidades: entero(entidades[0]?.n),
      }
    },
  }
}
