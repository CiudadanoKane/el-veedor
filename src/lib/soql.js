import { ABIERTO_SOQL, CUANTIA_IMPOSIBLE, DIAS_DE_MARGEN } from './constants.js'
import { TIPO_CREDITO_PUBLICO } from './catalogos.js'
import { departamentoSecop1, municipiosSecop1 } from './lugaresSecop1.js'
import { TODOS_LOS_CEROS_DE_MAS } from './cerosDeMas.js'

// Escapa comillas simples para SoQL (se duplican)
export function esc(value) {
  return String(value).replace(/'/g, "''")
}

// Construye cláusula WHERE a partir de los filtros globales.
// Devuelve solo las condiciones (sin la palabra WHERE), o '' si no hay.
export function whereFromFilters(filters = {}, extra = []) {
  const parts = [...extra]
  if (filters.department) parts.push(`departamento = '${esc(filters.department)}'`)
  if (filters.city) parts.push(`ciudad = '${esc(filters.city)}'`)
  // Filtro por entidad. No tiene selector propio porque son más de 5.000: se
  // activa al llegar desde otra pantalla, como el índice de calidad, donde ya
  // se sabe qué entidad interesa.
  if (filters.entity) parts.push(`nombre_entidad = '${esc(filters.entity)}'`)
  return parts
}

export function buildWhere(conditions) {
  return conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
}

// Rango numérico sobre un campo (0, 1 o 2 condiciones). Coacciona a número y
// descarta lo que no lo sea: así ningún texto libre —venga de la URL o de la
// IA— entra crudo al SoQL. Devuelve un array de condiciones ya seguras.
export function rangoNumerico(campo, min, max) {
  const cond = []
  const nMin = Number(min)
  const nMax = Number(max)
  if (min != null && min !== '' && Number.isFinite(nMin)) cond.push(`${campo} >= ${nMin}`)
  if (max != null && max !== '' && Number.isFinite(nMax)) cond.push(`${campo} <= ${nMax}`)
  return cond
}

// Rango de valor para SECOP I sobre el mismo campo que se muestra: prioriza
// valor_contrato_con_adiciones y cae a cuantia_contrato solo si el primero es
// nulo (mismo criterio que VALOR_SECOP1_SOQL y secop1Adapter.js). No usa
// coalesce() en el WHERE —fuerza scan completo, ver cuantiaPosibleSecop1—,
// sino la misma descomposición en OR de las dos columnas (medido: igual de
// rápido). Antes el filtro corría sobre cuantia_contrato directo: un contrato
// con adición pasaba el máximo pedido por su valor inicial y se mostraba muy
// por encima de él (ej. filtrar "hasta $1.000 millones" mostraba contratos de
// $1.500 millones, verificado contra la fuente).
export function rangoValorSecop1(min, max) {
  const cond = []
  const nMin = Number(min)
  const nMax = Number(max)
  if (min != null && min !== '' && Number.isFinite(nMin)) {
    cond.push(
      `((valor_contrato_con_adiciones IS NOT NULL AND valor_contrato_con_adiciones >= ${nMin}) OR ` +
        `(valor_contrato_con_adiciones IS NULL AND cuantia_contrato >= ${nMin}))`,
    )
  }
  if (max != null && max !== '' && Number.isFinite(nMax)) {
    cond.push(
      `((valor_contrato_con_adiciones IS NOT NULL AND valor_contrato_con_adiciones <= ${nMax}) OR ` +
        `(valor_contrato_con_adiciones IS NULL AND cuantia_contrato <= ${nMax}))`,
    )
  }
  return cond
}

// Rango de fechas sobre un campo de fecha SoQL. Solo acepta 'YYYY-MM-DD'
// estricto (regex), nunca interpola texto libre. Cotas inclusivas.
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/
export function rangoFecha(campo, desde, hasta) {
  const cond = []
  if (FECHA_ISO.test(desde || '')) cond.push(`${campo} >= '${desde}T00:00:00'`)
  if (FECHA_ISO.test(hasta || '')) cond.push(`${campo} <= '${hasta}T23:59:59'`)
  return cond
}

// Condición de "en mora": sigue abierto (ver ESTADOS_ABIERTOS) y su fecha fin pasó
// hace más de DIAS_DE_MARGEN días (ver constants.js).
// Cota inferior 2000-01-01 descarta fechas basura de SECOP (año 205, 25, etc.)
// que generan "días en mora" absurdos y contaminan el ranking.
// fin >= inicio descarta ~645 contratos con fechas invertidas (error de
// digitación en SECOP: fin anterior al inicio, ej. firmado 2026, "fin" 2012),
// que no pueden estar realmente en mora.
//
// Y el guardia de cuantías imposibles, que faltaba (oct 2026). Esta función no
// pasa por soloContratosValidos(), así que no lo heredaba: el "Valor en riesgo"
// sumaba el pendiente de contratos que el denominador —el valor comprometido,
// que sí lo aplica— había excluido por absurdos. Cinco contratos vencidos con
// cuantía imposible (uno de $12.858 billones, 25 veces el presupuesto de la
// Nación) hacían que la portada mostrara $20.063 billones en riesgo, el 2.241%
// del comprometido. Sin ellos: $48,6 billones, 5,5%. La versión de SECOP I
// (moraConditionsSecop1) ya lo tenía.
//
// Los créditos con bancos tampoco entran (dic 2026): un préstamo no se factura
// ni se entrega, y su «fecha de fin» no dice que algo esté atrasado.
export const ES_CREDITO = `tipo_de_contrato = '${TIPO_CREDITO_PUBLICO}'`
export const NO_ES_CREDITO = `(tipo_de_contrato IS NULL OR NOT (${ES_CREDITO}))`
export const NO_ES_CREDITO_SECOP1 = `(tipo_de_contrato IS NULL OR tipo_de_contrato != 'Crédito')`

export function moraConditions() {
  return [
    ABIERTO_SOQL,
    NO_ES_CREDITO,
    `fecha_de_fin_del_contrato >= '2000-01-01T00:00:00'`,
    `fecha_de_fin_del_contrato < '${finVencido()}'`,
    `fecha_de_fin_del_contrato >= fecha_de_inicio_del_contrato`,
    SIN_EVIDENCIA_DE_TERMINADO,
    cuantiaPosibleSecop2(),
  ]
}

// Un contrato pagado al 100% casi con certeza ya se ejecutó, aunque su estado
// siga abierto porque nadie lo actualizó. Excluirlo deja una cifra
// más limpia: contratos vencidos SIN evidencia de haber terminado.
//
// El razonamiento es asimétrico a propósito: un pago completo SÍ es evidencia
// de que terminó, mientras que la ausencia de datos de pago NO es evidencia de
// lo contrario (el campo está muy incompleto en SECOP). Por eso solo excluimos
// cuando hay evidencia positiva.
//
// La condición de valor > 0 evita descartar los contratos sin cuantía, donde
// "pagado >= valor" se cumpliría trivialmente con ambos en cero.
export const SIN_EVIDENCIA_DE_TERMINADO =
  `(valor_del_contrato <= 0 OR valor_pagado < valor_del_contrato)`

// Fecha de hace N días, en formato SoQL.
export function haceDias(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return `${d.toISOString().split('T')[0]}T00:00:00`
}

// Lo que terminó desde esta fecha todavía no cuenta como vencido.
export const finVencido = () => haceDias(DIAS_DE_MARGEN)

// Rangos de antigüedad del vencimiento. «Recientes» va de 1 a 6 meses: el margen
// lo pone moraConditions(). La distinción importa: un contrato
// vencido hace un mes es muy probablemente un retraso real; uno vencido hace
// cinco años casi siempre es un registro que la entidad nunca cerró.
export const RANGOS_VENCIMIENTO = {
  todos: [],
  recientes: [`fecha_de_fin_del_contrato >= '${haceDias(180)}'`],
  medios: [
    `fecha_de_fin_del_contrato < '${haceDias(180)}'`,
    `fecha_de_fin_del_contrato >= '${haceDias(365)}'`,
  ],
  antiguos: [`fecha_de_fin_del_contrato < '${haceDias(365)}'`],
}

// Estados que NO representan un contrato real y vigente:
//   Borrador          → aún no es un contrato
//   Cancelado         → se canceló; no compromete recursos ($1.156 billones!)
//   enviado Proveedor → enviado al proveedor, sin formalizar
//   En aprobación     → en trámite, sin formalizar
// Incluirlos infla las cifras públicas de forma severa.
export const ESTADOS_NO_VIGENTES = [
  'Borrador',
  'Cancelado',
  'enviado Proveedor',
  'En aprobación',
]

// Filtro estándar para toda cifra agregada de contratación.
//
// Excluye dos clases de registro que no son contratación real: los estados de
// arriba y las CUANTÍAS IMPOSIBLES. Lo segundo se añadió el 31/7/2026, cuando
// 33 registros con valores absurdos —sumaban 7,7 × 10^20 pesos— entraron en
// SECOP y rompieron TODAS las cifras a la vez: "Valor contratado" pasó de
// $1.035 B a $768.424.235 B, y los rankings empezaron a nombrar al contratista
// y a la entidad equivocados. El guardia (`cuantiaPosibleSecop2`) ya existía en
// este archivo pero estaba definido y sin usar en ninguna parte; solo se
// aplicaba la variante de SECOP I.
//
// Va AQUÍ, y no en cada consulta, precisamente por eso: cada agregado nuevo lo
// hereda y ninguno puede olvidarlo. Medido antes de decidir: no cuesta
// rendimiento (10,6 s con guardia contra 10,8 s sin él, en dos pasadas).
//
// Los registros excluidos no se ocultan: se listan aparte en "Errores en SECOP
// → Valores implausibles", que los busca con `cuantiaImposibleSecop2()` y no
// pasa por esta función.
export function soloContratosValidos() {
  return `${soloContratosValidosSinListas()} AND ${sinCerosDeMasFrenteAlProceso()}`
}

// Las reglas, sin la lista de contratos con ceros de más. La usa el script que
// genera esa lista, que no puede partir de un universo que ya la excluye.
export function soloContratosValidosSinListas() {
  return `${soloEstadosVigentes()} AND ${cuantiaPosibleSecop2()} AND ${valorCoherenteConElPago()}
          AND ${valorPosibleParaUnaPersona()} AND ${honorariosPosiblesParaUnaPersona()}`
}

// Ver cerosDeMas.js. Una lista fija de ids y no una regla en SoQL: el valor del
// proceso vive en otro dataset (p6dx-8zbt) y SoQL no cruza datasets. Medido el 3
// nov 2026: la exclusión no encarece las consultas (15-23 s contra 24-48 s sin
// ella en el total nacional; la fuente varía más que eso).
const LISTA_CEROS_DE_MAS = TODOS_LOS_CEROS_DE_MAS.map(([id]) => `'${id}'`).join(', ')

export function sinCerosDeMasFrenteAlProceso() {
  return LISTA_CEROS_DE_MAS ? `id_contrato NOT IN (${LISTA_CEROS_DE_MAS})` : 'true'
}

export function conCerosDeMasFrenteAlProceso() {
  return LISTA_CEROS_DE_MAS ? `id_contrato IN (${LISTA_CEROS_DE_MAS})` : 'false'
}

// Techo por encima del cual un contrato a nombre de UNA PERSONA no es creíble.
export const TECHO_PERSONA_NATURAL = 100_000_000_000

// Una persona natural no tiene un contrato de cien mil millones.
//
// Salió de revisar a mano la lista de "Valor desproporcionado" (sep 2026), que
// se creó justamente como catálogo de trabajo para buscar patrones limpios.
// Apareció uno: de los 18 contratos de servicios más caros del país, los 6 con
// contratista persona natural eran basura sin excepción, y los de NIT eran en
// su mayoría legítimos.
//
// Ampliado a todos los tipos de contrato, el conjunto son 18 contratos y se
// revisaron los 18 uno por uno: TODOS son un cargo individual o un alquiler
// pequeño —"AUXILIAR DE ARCHIVO" por 12,96 billones, "MÉDICO ESPECIALISTA -
// ANESTESIÓLOGO" por 300 mil millones, "ARRENDAMIENTO DE VEHÍCULO" por 239 mil
// millones—. Cero falsos positivos, sobre la población completa y no sobre una
// muestra. Donde hay pago, es microscópico: 4 millones contra 19,81 billones.
//
// La justificación es categórica y no estadística, que es lo que permite
// excluir: una persona no puede ejecutar cien mil millones. Y la banda
// inmediatamente inferior confirma que la frontera es real y no está forzada —
// entre 1.000 y 10.000 millones los objetos son plausibles (obras de
// mitigación, construcción de vías, suministro de medicamentos) y varios tienen
// lo pagado igual a lo registrado.
//
// Efecto medido: saca 18 contratos y 89,6 billones. El valor contratado del
// país pasa de 974 a 884,4 billones. Coste: ninguno (14,1 s contra 13,1 s).
//
// SE USA EL TIPO EXACTO, no `<> 'NIT'`, aunque identidad.js trate como persona
// todo lo que no sea NIT. En esta banda hay además 88 contratos "No Definido" y
// 18 "Otro" (30,4 billones juntos) cuya naturaleza NO se verificó; barrerlos con
// una negación cómoda sería excluir sin haber mirado, que es exactamente lo que
// esta función pretende evitar.
//
// NO se cuenta en el Índice por entidad, y no por olvido: medido, la condición
// dentro de un GROUP BY sube la consulta de 18,1 s a 129,3 s, con el endpoint
// en un techo de 60 s. Comparar una cadena sobre 5,5 millones de filas cuesta
// más que dividir. En un WHERE plano, en cambio, sale gratis.
//
// AMPLIADO (oct 2026) a la persona que contrata con su cédula como NIT. Salió
// del ranking "Quién recibe más": de #5 en el país, ALBA MILENA FAJARDO ISAZA,
// "BACTERIÓLOGO(A) ESPECIALISTA EN EPIDEMIOLOGÍA" por 4,9 billones y $0 pagado.
// Se escapaba porque el contrato dice tipodocproveedor = 'NIT' —aunque el
// número, 52455395, es una cédula de 8 dígitos— y sin pago tampoco lo atrapa
// la comparación con lo pagado.
//
// El patrón AMPLIO no sirve, y se midió antes de descartarlo:
//   - Desde el techo, 5 contratos con NIT sin forma de NIT de empresa; basura,
//     solo 1. Los otros: dos empresas extranjeras (AHMSA, Broad Telecom), un
//     consorcio vial con documento "87654" y Parque Primavera (obra de la EDU).
//     Los 35 "No Definido" de la banda son todos consorcios y uniones
//     temporales.
//   - Entre 10 y 100 mil millones, en prestación de servicios, 12 de 2.034,
//     casi todos legítimos, incluido un comerciante persona natural (Grupo
//     Educativo Abel Mendoza) que factura de verdad 12-15 mil millones con su
//     cédula como NIT.
// Una persona con NIT puede tener contratos grandes reales; excluir por la
// forma del documento sacaría contratos buenos.
//
// Lo que sí es limpio es la intersección: NIT con forma de cédula (8 dígitos
// o menos, o 10 que empiezan por 1 —un NIT de empresa tiene 9 que empiezan por
// 8 o 9, más el dígito de verificación—) + PRESTACIÓN DE SERVICIOS + el mismo
// techo. Es la misma razón categórica de arriba: una persona no presta
// servicios por cien mil millones. Hoy atrapa exactamente 1 contrato. Ojo: la
// evidencia es ese caso, no 18 como en la regla de cédula; si aparecen más, hay
// que revisarlos antes de dar la regla por buena.
//
// Coste medido, intercalado: ninguno (3,6-5,3 s con y sin, total nacional y
// por departamento). Va dentro del mismo OR, detrás del mismo corte por valor.
// Número con forma de cédula: 8 dígitos o menos, o 10 que empiezan por 1. Un
// NIT de empresa tiene 9 que empiezan por 8 o 9 (más el dígito de verificación).
const FORMA_DE_CEDULA = `(documento_proveedor NOT LIKE '_________%' OR documento_proveedor LIKE '1_________')`

const CEDULA_COMO_NIT = `(tipodocproveedor = 'NIT'
          AND tipo_de_contrato = 'Prestación de servicios'
          AND ${FORMA_DE_CEDULA})`

export function valorPosibleParaUnaPersona() {
  return `NOT ((tipodocproveedor = 'Cédula de Ciudadanía' OR ${CEDULA_COMO_NIT})
          AND valor_del_contrato >= ${TECHO_PERSONA_NATURAL})`
}

// La contraria, para listarlos en "Errores en SECOP": lo que aquí se excluye,
// allá se muestra.
export function valorImposibleParaUnaPersona() {
  return `((tipodocproveedor = 'Cédula de Ciudadanía' OR ${CEDULA_COMO_NIT})
          AND valor_del_contrato >= ${TECHO_PERSONA_NATURAL})`
}

// Honorarios que una persona no cobra: prestación de servicios por veinte mil
// millones o más a nombre de una persona.
//
// Salió de revisar el caso de DIANA MOSQUERA MOSQUERA (oct 2026): "servicios
// profesionales para apoyar la gestión" de la ART por 7 meses, registrado en
// 36.000 millones con $0 pagado —casi seguro 36 millones con tres ceros de
// más—, que por sí solo era el 7,6% de todo lo contratado por la ART. No era un
// caso aislado. Por debajo del techo de 100 mil millones, la franja de
// prestación de servicios a nombre de una persona se mide así:
//   - 1-3 mil millones: de todo (esculturas, una feria ganadera, raciones);
//     mediana de 233 millones al mes. No se toca.
//   - 3-10 mil millones: sigue mezclado; mediana de 561 millones al mes.
//   - Desde 10 mil millones: casi solo oficios individuales —MÉDICO GENERAL
//     por 28 mil millones, enfermera, abogado, instrumentador quirúrgico— y
//     hasta el 10% más barato pasa de 1.300 millones al mes. Donde hay pago,
//     es un sueldo: 78 millones pagados de "96 mil millones".
//
// Las protecciones, todas baratas a propósito:
//   - Número con forma de cédula, también cuando el tipo dice "Cédula": así
//     no cae ASEOCOLBA S.A., una empresa con NIT 800146077 rotulado como cédula.
//   - `es_grupo` distinto de "Si": consorcios y uniones temporales.
//   - Desde 20 mil millones y no 10: entre 12 y 15 está Grupo Educativo Abel
//     Mendoza, un comerciante persona natural que factura de verdad con su
//     cédula (uno de sus contratos está pagado completo).
// Se probó también reconocer organizaciones por el NOMBRE (CONSORCIO, S.A.,
// LTDA…) y se descartó: trece comparaciones de cadena sobre cada fila
// duplicaban o triplicaban el conteo nacional de contratistas (6 s → 13-25 s).
//
// Efecto medido: 49 contratos y 2,07 billones, leídos uno por uno —todos
// oficios individuales, ninguna organización—. Coste: ninguno sistemático
// (conteo de contratistas, concentración y comparación de ciudades,
// intercalado, tres rondas).
export const TECHO_SERVICIOS_PERSONA = 20_000_000_000

const HONORARIOS_IMPOSIBLES = `(tipodocproveedor IN ('Cédula de Ciudadanía', 'NIT')
          AND documento_proveedor IS NOT NULL AND ${FORMA_DE_CEDULA}
          AND (es_grupo IS NULL OR es_grupo != 'Si')
          AND tipo_de_contrato = 'Prestación de servicios'
          AND valor_del_contrato >= ${TECHO_SERVICIOS_PERSONA})`

export function honorariosPosiblesParaUnaPersona() {
  return `NOT ${HONORARIOS_IMPOSIBLES}`
}

// La contraria, para listarlos en "Errores en SECOP".
export function honorariosImposiblesParaUnaPersona() {
  return HONORARIOS_IMPOSIBLES
}

// Multiplicadores de un error de digitación: alguien tecleó el valor en
// unidades equivocadas y le sobran ceros. Mismos que detectarErrorDigitacion
// (adiciones.js), ampliados a 10^5 y 10^6 porque contra el pago aparecen casos
// de esa magnitud.
const MULTIPLICADORES_DIGITACION = [100, 1000, 10000, 100000, 1000000]

// Tolerancia MUY estrecha, y esa estrechez es el corazón del filtro.
//
// Un contrato pagado al 1% da razón 100 sin que nada esté mal, así que la
// tolerancia del 0,1% que usa detectarErrorDigitacion aquí produciría miles de
// falsos positivos. A una millonésima, en cambio, la razón solo cae en el
// blanco si los DÍGITOS coinciden y lo único que se movió fue la coma:
// 4.085.800.000.000 contra 4.085.800.000. Medido: entre la tolerancia laxa y
// esta solo hay 9 contratos de diferencia, así que la estrechez no cuesta
// cobertura.
const TOLERANCIA_DIGITACION = 1e-6

// Contratos cuyo valor registrado es una potencia exacta de diez veces lo que
// de verdad se pagó. No es un contrato grande: es el mismo número con ceros de
// más.
//
// Se añadió en sep 2026, tras una pregunta del usuario sobre el ruido en los
// rankings. El tope de cuantía (50 billones) es un cortafuegos, no un
// detector: deja pasar todo lo que quede por debajo. Medido entonces: 37
// contratos por encima de 1 billón concentraban el 19,6% del valor contratado
// del país, y los mayores eran errores probados —ICANH registró 31,6 billones
// en un contrato de servicios profesionales de tesorería del que pagó 31,6
// millones—.
//
// Este filtro los caza sin necesidad de un umbral arbitrario, porque no
// pregunta "¿es demasiado grande?" sino "¿coincide con lo que se pagó?". Saca
// 65 contratos que registran 72 billones habiendo pagado 8,8 mil millones: el
// valor contratado del país pasa de 1.046 a 974 billones.
//
// Coste medido: 1,3-1,7 s sin la guarda contra 2,0-2,3 s con ella, sobre el
// agregado nacional. Va aquí, en el filtro compartido, por lo mismo que la
// cuantía imposible: cada agregado nuevo lo hereda y ninguno puede olvidarlo.
//
// NO se aplica en soloEstadosVigentes(), que es el universo del Índice por
// entidad: allá estos contratos tienen que verse para poder cobrárselos a
// quien los escribió.
export function valorCoherenteConElPago() {
  const ors = MULTIPLICADORES_DIGITACION
    .map((m) => `abs(valor_del_contrato / valor_pagado - ${m}) < ${m * TOLERANCIA_DIGITACION}`)
    .join(' OR ')
  return `NOT (valor_pagado > 0 AND valor_del_contrato > 0 AND (${ors}))`
}

// La contraria, para listarlos en "Errores en SECOP" y para cobrárselos a la
// entidad en el índice de calidad. Lo que aquí se excluye, allá se muestra.
export function valorIncoherenteConElPago() {
  const ors = MULTIPLICADORES_DIGITACION
    .map((m) => `abs(valor_del_contrato / valor_pagado - ${m}) < ${m * TOLERANCIA_DIGITACION}`)
    .join(' OR ')
  return `(valor_pagado > 0 AND valor_del_contrato > 0 AND (${ors}))`
}

// Solo la mitad de estados del filtro anterior, SIN el tope de cuantía.
//
// La usa el Índice por entidad de "Errores en SECOP", y es el único sitio donde
// tiene sentido. Ese índice mide quién registra mal, así que descartar las
// cuantías imposibles antes de contar lo dejaba ciego justo ante el peor
// registro posible: la entidad que anotó un contrato de 31,6 billones cuando
// pagó 31,6 millones no recibía ninguna penalización, porque su contrato
// desaparecía del numerador Y del denominador. Medía la calidad de lo que ya
// había pasado el filtro de calidad.
//
// Los estados sí se siguen excluyendo: un borrador no es un error de registro,
// es un registro que todavía no ha terminado de escribirse.
export function soloEstadosVigentes() {
  const lista = ESTADOS_NO_VIGENTES.map((e) => `'${esc(e)}'`).join(', ')
  return `estado_contrato NOT IN (${lista})`
}

// Cláusula de estado para el buscador, donde el ciudadano puede elegir uno o
// varios estados (acumulable, OR). Si eligió alguno, se filtra por esos
// exactamente —incluido Cancelado o Borrador si los pide, porque son
// precisamente los que alguien haciendo veeduría querría revisar—. Si no
// eligió ninguno, se mantiene el filtro por defecto que excluye los que no son
// contratos vigentes.
export function condicionEstado(estados) {
  if (estados?.length) {
    return `estado_contrato IN (${estados.map((e) => `'${esc(e)}'`).join(', ')})`
  }
  return soloContratosValidos()
}

// --- SECOP I (f789-7hwg): mismo propósito, nombres de campo distintos ---
//
// f789-7hwg es un dataset de PROCESOS, no de contratos: incluye etapas que
// nunca llegaron a formalizarse (Convocado, Borrador, Descartado, Adjudicado).
// Estos tres son los que sí representan un contrato real. Ver ROADMAP.md
// sección 8 para el resto de estados y por qué se excluyen.
const ESTADOS_CONTRATO_SECOP1 = ['Celebrado', 'Liquidado', 'Terminado sin Liquidar']

// Registros de prueba: la entidad "No Definido" son 1.301 filas y $25,6 billones
// que pasan todos los filtros. Una sola vale $25 billones (contrato 9999, objeto
// "PRUEBA", modalidad mínima cuantía); las demás dicen "ADSADSAD", "FFDS". Medido
// el 2 nov 2026.
export function sinRegistrosDePruebaSecop1() {
  return `nombre_entidad != 'No Definido'`
}

// Convenios que no contratan a nadie. El de cofinanciación de la Línea 2 del
// Metro de Bogotá ($34,9 billones) fija cuánto aportan la Nación y el Distrito, y
// además viene en cuatro filas. Sumarlo no mide contratación: solo este registro
// ponía $139,7 billones en la portada. Sigue visible en el Buscador.
const UID_SIN_CONTRATACION_SECOP1 = ['22-22-40040-12277957']

// Convenios registrados por las dos partes: mismo número, valor y fecha de
// firma, cada entidad con la otra como contratista (o dos entidades del mismo
// grupo con el mismo contratista). Sumados, cuentan dos veces el mismo dinero.
// Se excluye una copia y la otra queda. Medido el 2 dic 2026 sobre SECOP I
// desde $1.000 millones (debajo, 36 grupos que suman $0,04 billones; SECOP II
// no tiene casos en espejo):
//   202401193       Gobernación del Atlántico / Alcaldía de Barranquilla,
//                   plan de seguridad metropolitano a 10 años, $1,09 billones.
//                   Queda la de la Gobernación.
//   FNV-005-2023    MinVivienda / Fonvivienda con Vigía del Fuerte, $15.800 M
//   2201087         Enterritorio / Puerres, $2.700 M
//   2018-1332       Infivalle / Beneficencia del Valle (crédito), $2.500 M
//   019-2024        iNNpulsa / Cámara de Comercio de Pereira, $2.300 M
//   CONVENIO 010-2023  iNNpulsa / Cámara de Comercio de Pereira, $1.000 M
// Quedan fuera los dudosos: Sura y EPS Sura con Sodexo, Cenit y Oleoducto de
// Colombia con un mismo proveedor (pueden ser dos contratos de dos empresas).
// Para buscar casos nuevos: agrupar por numero_de_contrato, cuantia_contrato y
// fecha_de_firma_del_contrato con count(distinct nombre_entidad) > 1.
const UID_REGISTRO_DOBLE_SECOP1 = [
  '24-22-91435-13040024',
  '23-22-66000-12634808',
  '21-12-11535705-10673311',
  '18-4-8680109-7892422',
  '24-4-14075788-13048612',
  '23-4-13825708-12807023',
]

// Medido con el barrido de SECOP I y con la exclusión: Barranquilla 0,5 s,
// Colombia 8,8 s. No encarece las consultas.
export function soloContratosValidosSecop1() {
  const uids = [...UID_SIN_CONTRATACION_SECOP1, ...UID_REGISTRO_DOBLE_SECOP1].map((u) => `'${esc(u)}'`).join(', ')
  return `${contratosListablesSecop1()} AND uid NOT IN (${uids})`
}

// Lo que se puede mostrar en una lista: para sumar, soloContratosValidosSecop1.
export function contratosListablesSecop1() {
  const lista = ESTADOS_CONTRATO_SECOP1.map((e) => `'${esc(e)}'`).join(', ')
  return `estado_del_proceso IN (${lista}) AND ${sinRegistrosDePruebaSecop1()}`
}

// Análogo de condicionEstado para SECOP I: recibe estados ya traducidos a su
// vocabulario (ver ESTADO_A_SECOP1 en catalogosSecop1.js) y arma el IN. El
// llamador solo la usa cuando la lista trae al menos un estado.
export function condicionEstadoSecop1(estados) {
  const lista = estados.map((e) => `'${esc(e)}'`).join(', ')
  return `estado_del_proceso IN (${lista}) AND ${sinRegistrosDePruebaSecop1()}`
}

// Valor del contrato en SECOP I: cuantia_contrato es el valor inicial,
// valor_contrato_con_adiciones ya incluye las adiciones cuando las hubo. Mismo
// criterio que secop1Adapter.js. Se usa tanto en SELECT como en WHERE.
export const VALOR_SECOP1_SOQL = 'coalesce(valor_contrato_con_adiciones, cuantia_contrato)'

// Cuantías imposibles (ver CUANTIA_IMPOSIBLE en constants.js): error de dato,
// no contrato caro. Se excluyen de los rankings (cuantiaPosible*) y se listan
// aparte en Errores (cuantiaImposible*).
export function cuantiaImposibleSecop2() {
  return `valor_del_contrato >= ${CUANTIA_IMPOSIBLE}`
}
export function cuantiaPosibleSecop2() {
  return `(valor_del_contrato IS NULL OR valor_del_contrato < ${CUANTIA_IMPOSIBLE})`
}
// En SECOP I NO se usa coalesce() en el WHERE: sobre ese dataset fuerza un
// scan completo (medido 34s vs 0,4s). Se descompone en un OR de las dos
// columnas, que sí usa índice. Un contrato es basura si CUALQUIERA de las dos
// cuantías es imposible — criterio más amplio que coalesce, pero correcto:
// si un valor imposible aparece en cualquier columna, el registro es basura.
export function cuantiaImposibleSecop1() {
  return `(valor_contrato_con_adiciones >= ${CUANTIA_IMPOSIBLE} OR cuantia_contrato >= ${CUANTIA_IMPOSIBLE})`
}
export function cuantiaPosibleSecop1() {
  return `(valor_contrato_con_adiciones IS NULL OR valor_contrato_con_adiciones < ${CUANTIA_IMPOSIBLE}) AND (cuantia_contrato IS NULL OR cuantia_contrato < ${CUANTIA_IMPOSIBLE})`
}

// El valor del contrato es el presupuesto del proceso con ceros de más.
//
// SECOP I no trae pagos, así que valorCoherenteConElPago() no tiene con qué
// comparar; pero sí trae cuantia_proceso, el presupuesto con el que se abrió.
// Mismo criterio y misma tolerancia: no "¿es demasiado grande?" sino "¿son los
// mismos dígitos con la coma corrida?". El caso que lo motivó (oct 2026): un
// sendero peatonal en San Antero con proceso de $851.588.321 y contrato de
// $851.588.262.000, que encabezaba la búsqueda "obras en Córdoba". Medido
// entonces: 1.528 contratos y 17,6 billones de los 740 de SECOP I.
//
// Se aplica donde se aplica cuantiaPosibleSecop1 para sumar o listar: Buscador,
// Panorama (cifras y evolución), Rankings y perfiles. Primero fue solo el
// Buscador por un "1,5 s a 7 s" medido en el agregado nacional que resultó ser
// ruido de caché: medido de nuevo, 4,0 s con y sin ella. En Córdoba el valor
// de SECOP I bajó de 12,9 a 11,4 billones.
export function valorCoherenteConElPresupuestoSecop1() {
  const ors = MULTIPLICADORES_DIGITACION
    .map((m) => `abs(cuantia_contrato / cuantia_proceso - ${m}) < ${m * TOLERANCIA_DIGITACION}`)
    .join(' OR ')
  return `NOT (cuantia_proceso > 0 AND cuantia_contrato > 0 AND (${ors}))`
}

// La contraria, para listarlos en Errores en SECOP: lo que se excluye de las
// cifras se muestra allá.
export function valorIncoherenteConElPresupuestoSecop1() {
  return valorCoherenteConElPresupuestoSecop1().replace(/^NOT /, '')
}

// Filtros geográficos y de entidad para SECOP I, con sus propios nombres de
// campo (departamento_entidad / municipio_entidad, no departamento / ciudad).
//
// Los VALORES también cambian: el filtro llega con el nombre de SECOP II y
// SECOP I escribe distinto 2 departamentos y 97 municipios. Interpolarlo tal
// cual, como se hizo hasta oct 2026, daba cero contratos de SECOP I en Bogotá,
// Norte de Santander, Cúcuta, Tumaco, Itagüí… sin ningún aviso. Ver
// lugaresSecop1.js.
export function whereFromFiltrosSecop1(filters = {}, extra = []) {
  const parts = [...extra]
  if (filters.department) {
    parts.push(`departamento_entidad = '${esc(departamentoSecop1(filters.department))}'`)
  }
  const municipios = municipiosSecop1(filters.city, filters.department)
  if (municipios.length === 1) parts.push(`municipio_entidad = '${esc(municipios[0])}'`)
  else if (municipios.length > 1) {
    parts.push(`municipio_entidad IN (${municipios.map((m) => `'${esc(m)}'`).join(', ')})`)
  }
  if (filters.entity) parts.push(`nombre_entidad = '${esc(filters.entity)}'`)
  return parts
}

// "En mora" para SECOP I: el contrato se firmó (Celebrado), su plazo ya venció
// y NO se ha liquidado ni marcado terminado —esos dos estados son el cierre de
// SECOP I, ver ROADMAP.md sección 8—. Restringir a 'Celebrado' hace aquí el
// mismo trabajo que el filtro de pago hace en SECOP II: excluir lo ya cerrado.
//
// La diferencia que NO se puede salvar: SECOP II además descarta los contratos
// pagados al 100% (evidencia de que terminaron aunque nadie actualizó el
// estado). SECOP I no tiene datos de pago, así que su lista de vencidos incluye
// esa cola de contratos ejecutados que quedaron en 'Celebrado'. Se explica en
// la metodología, no se recorta.
//
// Mismas guardas de dato que SECOP II: piso de año 2000 (fechas basura) y
// fin >= inicio (fechas invertidas). Más el saneamiento de cuantías imposibles.
export function moraConditionsSecop1() {
  return [
    soloContratosValidosSecop1(),
    `estado_del_proceso = 'Celebrado'`,
    NO_ES_CREDITO_SECOP1,
    `fecha_fin_ejec_contrato >= '2000-01-01T00:00:00'`,
    `fecha_fin_ejec_contrato < '${finVencido()}'`,
    `fecha_fin_ejec_contrato >= fecha_ini_ejec_contrato`,
    cuantiaPosibleSecop1(),
  ]
}

// Rangos de antigüedad del vencimiento para SECOP I (fecha_fin_ejec_contrato),
// mismos cortes que RANGOS_VENCIMIENTO de SECOP II.
export const RANGOS_VENCIMIENTO_SECOP1 = {
  todos: [],
  recientes: [`fecha_fin_ejec_contrato >= '${haceDias(180)}'`],
  medios: [
    `fecha_fin_ejec_contrato < '${haceDias(180)}'`,
    `fecha_fin_ejec_contrato >= '${haceDias(365)}'`,
  ],
  antiguos: [`fecha_fin_ejec_contrato < '${haceDias(365)}'`],
}

