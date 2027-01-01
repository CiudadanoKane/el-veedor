import { useQuery } from '@tanstack/react-query'
import { socrataQuery } from '../lib/socrataClient'
import { DATASETS, ESTADOS_ABIERTOS } from '../lib/constants'
import {
  whereFromFilters, buildWhere, moraConditions, soloContratosValidos, RANGOS_VENCIMIENTO,
} from '../lib/soql'
import { PANORAMA_SOQL, PANORAMA_SOQL_SECOP1, MODALIDADES_SIN_COMPETENCIA, NO_ES_CREDITO } from '../lib/dashboardQueries'
import { repetidosDelAmbito } from '../lib/repetidosSecop1'
import { FACTURO_TODO, FALTA_FACTURAR, FACTURADO_SOQL } from '../lib/facturado'
import { leerFacturaronTodo } from './useMora'
import { archivoPanorama, fechaDelResumen, resumenVigente } from '../lib/panoramaLugares'
import { useCategorias } from './useCategorias'
import { useRepetidosSecop1 } from './useSectorNacional'

const DS = DATASETS.CONTRATOS
const DS1 = DATASETS.PROCESOS_SECOP1
const PANORAMA_KEYS = Object.keys(PANORAMA_SOQL)
const PANORAMA_KEYS_SECOP1 = Object.keys(PANORAMA_SOQL_SECOP1)

// Re-exportada para no romper a quienes ya la importan de aquí
// (useRankings, usePerfilEntidad, usePerfilContratista). La definición vive
// en dashboardQueries.js, que también usa /api/panorama.js.
export { MODALIDADES_SIN_COMPETENCIA }

// Los departamentos y las ciudades con más contratos tienen su resumen diario
// como archivo del sitio: abre al instante y no se borra al publicar. Un lugar
// sin archivo recibe el index.html (ver vercel.json), por eso se mira el tipo.
async function resumenGuardado({ department, city, entity }) {
  if (!department || entity) return null
  const res = await fetch(`/adiciones-ambitos/${archivoPanorama({ department, city })}`).catch(() => null)
  if (!res?.ok || !(res.headers.get('content-type') || '').includes('json')) return null
  const guardado = await res.json().catch(() => null)
  // Calculado con una regla vieja: mejor esperar a SECOP que mostrarlo.
  return resumenVigente(guardado) ? guardado : null
}

async function fetchPanoramaApi(filters) {
  const guardado = await resumenGuardado(filters)
  if (guardado) return guardado
  const params = new URLSearchParams()
  if (filters.department) params.set('department', filters.department)
  if (filters.city) params.set('city', filters.city)
  if (filters.entity) params.set('entity', filters.entity)
  const res = await fetch(`/api/panorama?${params}`)
  if (!res.ok) throw new Error(`Panorama error ${res.status}`)
  return res.json()
}

// Las 7 cifras que siempre se calculan al entrar al Panorama. En desarrollo
// (`npm run dev`) van directo contra Socrata, igual que siempre — así no hace
// falta `vercel dev` para trabajar en local, y la contención entre las 7
// solo importa con tráfico público real. En producción se sirven desde
// /api/panorama, cacheado 24h en el edge de Vercel y refrescado por un cron
// diario: el visitante nunca paga el costo de la consulta contra 5,3M de
// registros. Ver ROADMAP.md.
function usePanoramaRaw(filters, enabled = true) {
  return useQuery({
    queryKey: ['dash', 'panorama', filters],
    enabled,
    queryFn: async () => {
      // VITE_PANORAMA_REMOTO=1 (solo en .env.local) hace que el servidor local
      // lea el mismo resumen precalculado que el sitio publicado, por el proxy
      // de vite.config.js. Sin él, la vista nacional tarda minutos en local.
      if (import.meta.env.DEV && !import.meta.env.VITE_PANORAMA_REMOTO) {
        const [resultados, resultados1] = await Promise.all([
          Promise.all(PANORAMA_KEYS.map((clave) => socrataQuery(DS, PANORAMA_SOQL[clave](filters)))),
          Promise.all(
            PANORAMA_KEYS_SECOP1.map((clave) => socrataQuery(DS1, PANORAMA_SOQL_SECOP1[clave](filters))),
          ),
        ])
        return {
          ...Object.fromEntries(PANORAMA_KEYS.map((clave, i) => [clave, resultados[i]])),
          ...Object.fromEntries(PANORAMA_KEYS_SECOP1.map((clave, i) => [clave, resultados1[i]])),
        }
      }
      return fetchPanoramaApi(filters)
    },
  })
}

// Adapta un pedazo de usePanoramaRaw() a la forma { data, isLoading, isError,
// error, refetch } que ya esperan QueryState y el resto del Dashboard.
function usarPedazo(panorama, clave, transformar) {
  return {
    // Segundo argumento: el objeto completo, para las cifras que combinan más
    // de una clave (p. ej. generales + generales1 de SECOP I).
    data: panorama.data ? transformar(panorama.data[clave], panorama.data) : undefined,
    isLoading: panorama.isLoading,
    isError: panorama.isError,
    // Una consulta "pausada" es la que quiso salir y no pudo: React Query la
    // deja en espera cuando no hay conexión. No es carga (no está esperando
    // respuesta) ni error (nadie contestó nada), así que sin este campo caía en
    // el mismo hueco que llevaba a pintar un guion — y un guion dice "aquí no
    // hay nada contratado", que es justo lo contrario de lo que sabemos.
    isPaused: panorama.isPaused,
    error: panorama.error,
    refetch: panorama.refetch,
  }
}

// Proporción de contratos adjudicados sin concurso (contratación directa). Es la
// misma cifra que la tarjeta "Sin competencia" del Panorama, aislada en una
// consulta ligera de una sola fila para el feed de Noticias — sin arrastrar todo
// useDashboardStats, que dispara media docena de consultas.
export function useSinCompetencia(filters = {}) {
  return useQuery({
    queryKey: ['noticias', 'competencia', filters],
    queryFn: () => {
      const where = buildWhere(whereFromFilters(filters, [soloContratosValidos()]))
      return socrataQuery(
        DS,
        `SELECT count(id_contrato) as total,
                sum(case(${MODALIDADES_SIN_COMPETENCIA}, 1, true, 0)) as directa
         ${where} LIMIT 1`,
      )
    },
    select: (rows) => {
      const total = parseInt(rows[0]?.total ?? 0, 10)
      const directa = parseInt(rows[0]?.directa ?? 0, 10)
      return { total, directa, pct: total ? (directa / total) * 100 : null }
    },
  })
}

// `abiertas` es el conjunto de cifras desplegadas. Las consultas de detalle
// solo se disparan cuando el usuario abre la cifra correspondiente: así el
// Panorama carga más rápido y no gasta peticiones en lo que nadie mira.
// `activo: false` no consulta nada: el Panorama la llama siempre con el país
// para tener la referencia nacional, pero solo la necesita con un lugar elegido.
export function useDashboardStats(filters = {}, abiertas = new Set(), { activo = true } = {}) {
  const panorama = usePanoramaRaw(filters, activo)
  const archivoRepetidos = useRepetidosSecop1()
  const repetidos = repetidosDelAmbito(archivoRepetidos.data, filters)

  // Cifras generales (solo contratos vigentes: sin borradores, cancelados ni
  // los que están en trámite de aprobación). Contratos y Valor se COMBINAN con
  // SECOP I (generales1), sin sus filas repetidas: son las únicas cifras de total
  // que se pueden sumar limpio y rápido entre las dos fuentes. Se conservan aparte
  // las de SECOP II (totalSecop2, valorSecop2) porque las tarjetas de calidad
  // —Valor en riesgo, Sin competencia— miden solo ese universo. tieneSecop1 avisa
  // a la UI para rotular las cifras.
  const generalesCrudas = usarPedazo(panorama, 'generales', (rows, todo) => {
    const g2 = rows?.[0] || {}
    const g1 = todo?.generales1?.[0] || {}
    const i = (v) => parseInt(v ?? 0, 10)
    const f = (v) => parseFloat(v ?? 0)
    const totalSecop2 = i(g2.total)
    const valorSecop2 = f(g2.valor)
    const totalSecop1 = i(g1.n) - repetidos.filas
    const valorSecop1 = f(g1.valor) - repetidos.valor
    return {
      total: totalSecop2 + totalSecop1,
      valor: valorSecop2 + valorSecop1,
      directa: i(g2.directa),
      valorDirecta: f(g2.v_directa),
      totalSecop2,
      valorSecop2,
      // Base de "Sin competencia": SECOP II sin los créditos con bancos, que
      // también salen del numerador (ver soqlGenerales). Un payload guardado
      // de antes de estos campos los trae vacíos y la base queda entera.
      creditos: i(g2.creditos),
      valorCreditos: f(g2.v_creditos),
      totalCompetencia: totalSecop2 - i(g2.creditos),
      valorCompetencia: valorSecop2 - f(g2.v_creditos),
      totalSecop1,
      valorSecop1,
      // Se sacan sobre las filas de SECOP I tal como llegan, repetidas o no: son
      // una proporción, para la nota del detalle de "Sin competencia".
      directaSecop1: i(g1.directa),
      regimenSecop1: i(g1.regimen),
      filasSecop1: i(g1.n),
      tieneSecop1: totalSecop1 > 0,
    }
  })
  // Sin esperar el archivo, la tarjeta saltaría de una cifra a otra al llegar.
  const generales = {
    ...generalesCrudas,
    isLoading: generalesCrudas.isLoading || archivoRepetidos.isLoading,
  }

  // Escala del sistema: cuántos actores participan.
  //
  // Entidades cuenta por nit_entidad, no por nombre_entidad: además de ser ~2×
  // más rápido, es más correcto — el mismo NIT aparece escrito de formas
  // distintas (mayúsculas, tildes), lo que inflaba el conteo por nombre en 671
  // "entidades" que en realidad son la misma. nit_entidad es numérico en
  // Socrata, así que no admite el filtro de "documento sin identidad" que sí
  // usa documento_proveedor (ese es de texto): comparar un número contra
  // 'No Definido' revienta la consulta con un error de tipo.
  const entidadesActoras = usarPedazo(panorama, 'entidades', (rows) =>
    parseInt(rows[0]?.entidades ?? 0, 10))

  const contratistasActores = usarPedazo(panorama, 'contratistas', (rows) =>
    parseInt(rows[0]?.contratistas ?? 0, 10))

  // Desglose por modalidad — detalle de la cifra "sin competencia"
  const porModalidad = useQuery({
    queryKey: ['dash', 'modalidad', filters],
    enabled: abiertas.has('competencia'),
    queryFn: () => {
      // Sin los créditos con bancos, como la tarjeta: así el desglose suma lo
      // mismo que su base.
      const where = buildWhere(whereFromFilters(filters, [soloContratosValidos(), NO_ES_CREDITO]))
      return socrataQuery(
        DS,
        `SELECT modalidad_de_contratacion, count(id_contrato) as n,
                sum(valor_del_contrato) as valor
         ${where} GROUP BY modalidad_de_contratacion ORDER BY n DESC LIMIT 25`,
      )
    },
    select: (rows) =>
      rows
        .filter((r) => r.modalidad_de_contratacion)
        .map((r) => ({
          modalidad: r.modalidad_de_contratacion,
          n: parseInt(r.n ?? 0, 10),
          valor: parseFloat(r.valor ?? 0),
        })),
  })

  // Desglose por estado: da el panorama completo y aporta el denominador
  // correcto para la mora (solo los que siguen abiertos).
  const porEstado = usarPedazo(panorama, 'porEstado', (rows) => {
    const lista = rows.map((r) => ({
      estado: r.estado_contrato,
      n: parseInt(r.n ?? 0, 10),
      valor: parseFloat(r.valor ?? 0),
    }))
    const abiertos = lista
      .filter((x) => ESTADOS_ABIERTOS.includes(x.estado))
      .reduce((a, x) => a + x.n, 0)
    return { lista, abiertos }
  })

  // Cuánto han facturado los vencidos hace poco, en una sola consulta. Lo
  // facturado y no lo pagado: ver facturado.js. "Sin facturas registradas" va
  // aparte porque la ausencia del dato no prueba que no se facturó.
  const ejecucionVencidos = useQuery({
    queryKey: ['dash', 'ejecucion', filters],
    enabled: abiertas.has('riesgo'),
    queryFn: () => {
      const where = buildWhere(
        whereFromFilters(filters, [
          ...moraConditions(),
          // Los mismos de la tarjeta: vencidos hace 1 a 6 meses.
          ...RANGOS_VENCIMIENTO.recientes,
          'valor_del_contrato > 0',
        ]),
      )
      return socrataQuery(DS, `SELECT count(id_contrato) as total,
        sum(case(${FACTURO_TODO}, 1, true, 0)) as completa,
        sum(case(valor_facturado > 0 AND ${FALTA_FACTURAR}, 1, true, 0)) as parcial ${where} LIMIT 1`)
    },
    select: ([r = {}]) => {
      const [total, completa, parcial] = [r.total, r.completa, r.parcial].map((x) => Number(x) || 0)
      return { completa, parcial, sinDato: total - completa - parcial }
    },
  })

  // Contratos en mora, con su desglose por antigüedad en la misma consulta
  // (total+riesgo y una franja por rango, en un solo sum(case()) cada una).
  //
  // El vencido reciente de SECOP I viaja aparte (recientesSecop1): la tarjeta lo
  // muestra como línea separada, no fusionado, porque SECOP I no trae pagos y su
  // cifra no se mide igual.
  const mora = usarPedazo(panorama, 'mora', (rows, todo) => {
    const r = rows[0] || {}
    const g1 = todo?.generales1?.[0] || {}
    const n = (v) => parseInt(v ?? 0, 10)
    const recientesSecop1 = n(g1.venc_recientes)
    return {
      total: n(r.total),
      // null y no 0 si la respuesta es de antes de estos campos (el Panorama
      // nacional guardado): un 0 se leería como «nada por facturar».
      sinFacturarRecientes: r.f_recientes != null
        ? Math.max(0, parseFloat(r.v_recientes ?? 0) - parseFloat(r.f_recientes))
        : null,
      facturaronTodo: leerFacturaronTodo(r),
      valorRecientes: r.v_recientes != null ? parseFloat(r.v_recientes) : null,
      recientes: n(r.recientes),
      medios: n(r.medios),
      antiguos: n(r.antiguos),
      recientesSecop1,
      tieneSecop1: recientesSecop1 > 0,
    }
  })

  // Qué se contrata — detalle de "Valor contratado", con las dos fuentes
  const queSeContrata = useCategorias(filters, abiertas.has('valor'))

  // Top entidades con más contratos en mora
  const entidadesMora = useQuery({
    queryKey: ['dash', 'entidadesMora', filters],
    enabled: abiertas.has('vencidos'),
    queryFn: () => {
      const where = buildWhere(whereFromFilters(filters, moraConditions()))
      return socrataQuery(
        DS,
        `SELECT nombre_entidad, count(id_contrato) as n, sum(valor_del_contrato) as v, sum(${FACTURADO_SOQL}) as f ${where} GROUP BY nombre_entidad ORDER BY n DESC LIMIT 10`,
      )
    },
    select: (rows) =>
      rows.map((r) => ({
        entidad: r.nombre_entidad,
        n: parseInt(r.n, 10),
        sinFacturar: Math.max(0, parseFloat(r.v ?? 0) - parseFloat(r.f ?? 0)),
      })),
  })

  // ¿Cuántos contratos se cierran bien?
  //
  // El universo son los contratos cuyo plazo YA TERMINÓ: solo esos pueden estar
  // cerrados, y meter los vigentes haría ver mal a quien simplemente sigue
  // trabajando. De ahí se mira cuántos quedaron con el expediente completo
  // —estado cerrado y pago registrado por el total— frente a los que quedaron a
  // medias, y de qué forma.
  const cierre = usarPedazo(panorama, 'cierre', (rows) => {
    const r = rows[0] || {}
    const n = (v) => parseInt(v ?? 0, 10)
    const total = n(r.total)
    const completo = n(r.completo)
    const parcial = n(r.parcial)
    const sinPago = n(r.sin_pago)
    const sinCerrar = n(r.sin_cerrar)
    return {
      total,
      completo,
      parcial,
      sinPago,
      sinCerrar,
      // El resto son estados intermedios (suspendido, modificado) y contratos
      // sin cuantía registrada, donde "pago completo" no significa nada.
      otros: Math.max(0, total - completo - parcial - sinPago - sinCerrar),
    }
  })

  // Cuánto del total está realmente vivo.
  //
  // El total del Panorama es actividad histórica acumulada: incluye contratos
  // terminados, cerrados y "Modificado" (que en un 86% ya venció). Esta consulta
  // saca la parte viva, para mostrarla junto a la cifra grande. Solo cuenta quien
  // tiene el plazo corriendo: el estado "En ejecución" no es de fiar, porque el
  // 79,5% de esos contratos ya venció (medido nov 2026) y sigue así solo porque
  // nadie cerró el registro. Aquí SECOP I sí suma: sus concesiones son contratos
  // vivos, y sin ellas faltarían $82 billones.
  const ejecucion = usarPedazo(panorama, 'ejecucion', (rows, todo) => {
    const r = rows[0] || {}
    const g1 = todo?.generales1?.[0] || {}
    const i = (v) => parseInt(v ?? 0, 10)
    const f = (v) => parseFloat(v ?? 0)
    return {
      nVigente: i(r.n_vig) + i(g1.n_vig) - repetidos.filasVigentes,
      valorVigente: f(r.v_vig) + f(g1.v_vig) - repetidos.valorVigentes,
      nVigenteSecop2: i(r.n_vig),
      valorVigenteSecop2: f(r.v_vig),
      // Terminaron hace menos de 30 días (0 en un resumen de antes de este campo).
      nReciente: i(r.n_rec),
      valorReciente: f(r.v_rec),
    }
  })

  return {
    generales, entidadesActoras, contratistasActores, porEstado, mora,
    ejecucionVencidos, queSeContrata, entidadesMora, porModalidad, cierre, ejecucion,
    repetidos,
    // Fecha del resumen guardado, solo si tiene más de dos días: entonces el
    // recálculo diario viene fallando y hay que decirlo.
    resumenViejo: Date.now() - Date.parse(fechaDelResumen(panorama.data)) > 2 * 86_400_000 ? fechaDelResumen(panorama.data) : null,
  }
}
