// Los filtros de Investigar que no son un campo tal cual, sino una regla sobre
// uno o varios: quién recibe, plazo, prórroga, competencia y nivel de la
// entidad. Cada uno con su versión en SECOP II y SECOP I.
import { HOY } from './constants.js'
import { haceDias, moraConditions, moraConditionsSecop1, esc } from './soql.js'
import { DIRECTA_SIN_CREDITOS } from './dashboardQueries.js'
import { MODALIDAD_SIN_COMPETENCIA_SECOP1 } from './catalogosSecop1.js'

const lista = (xs) => xs.map((x) => `'${esc(x)}'`).join(', ')

// Un documento de persona no basta: hay consorcios y empresas registrados con
// la cédula de su representante (el mayor «contratista persona» de 2026 era
// Aseocolba S.A.). Se sacan los que nombran una figura jurídica; un comerciante
// con nombre comercial sí es persona natural y se queda. Y los consorcios más
// grandes llevan documento «No Definido»: por eso «empresa» es todo lo que no
// es persona, no «tiene NIT».
const FIGURAS = [
  '%CONSORCIO%', '%UNION TEMPORAL%', '%UNIÓN TEMPORAL%', 'UT %', 'U.T%', '%PROMESA DE%',
  '% S.A', '% S.A.%', '% SAS', '% SAS %', '% S A S%', '% LTDA%', '% E.S.P%', '% E.S.E%', '% ESP',
  'FUNDACI%', 'CORPORACI%', 'ASOCIACI%', 'COOPERATIVA%', 'JUNTA DE%', 'EMPRESA %',
  '% Y CIA%', 'CAJA DE COMPENSACI%', 'ALCALD%', 'MUNICIPIO DE%', 'DEPARTAMENTO DE%', 'N A',
]
const DOCS_PERSONA = [
  'Cédula de Ciudadanía', 'Cédula de Extranjería', 'Permiso por Protección Temporal', 'Pasaporte',
  'Tarjeta de Identidad', 'Permiso especial de permanencia', 'Registro Civil',
]
const DOCS_PERSONA_SECOP1 = [
  'Cédula de Ciudadanía', 'Nit de Persona Natural', 'Cédula de Extranjería', 'Carné Diplomático', 'Pasaporte',
  'Tarjeta de Identidad', 'Nuip',
]
const esPersona = (doc, docs, nombre) =>
  `(${doc} IN (${lista(docs)}) AND NOT (${FIGURAS
    .map((p) => `upper(${nombre}) LIKE '${p}'`).join(' OR ')}))`
const PERSONA = {
  2: esPersona('tipodocproveedor', DOCS_PERSONA, 'proveedor_adjudicado'),
  1: esPersona('tipo_identifi_del_contratista', DOCS_PERSONA_SECOP1, 'nom_razon_social_contratista'),
}

const terminaPronto = (campo) => [`${campo} >= '${HOY()}T00:00:00'`, `${campo} <= '${haceDias(-30)}'`]

const REGLAS = {
  quien: {
    persona: (s) => [PERSONA[s]],
    empresa: (s) => [`NOT ${PERSONA[s]}`],
  },
  plazo: {
    // La misma definición de «Contratos vencidos», para que cuadren.
    vencido: (s) => (s === '2' ? moraConditions() : moraConditionsSecop1()),
    pronto: (s) => (s === '2'
      ? ["estado_contrato IN ('En ejecución', 'Modificado', 'Prorrogado')", ...terminaPronto('fecha_de_fin_del_contrato')]
      : ["estado_del_proceso = 'Celebrado'", ...terminaPronto('fecha_fin_ejec_contrato')]),
  },
  prorroga: {
    // Solo sí o no: los días que declara SECOP II no acumulan todas.
    si: (s) => [s === '2' ? 'dias_adicionados > 0' : '(tiempo_adiciones_en_dias > 0 OR tiempo_adiciones_en_meses > 0)'],
  },
  competencia: {
    sin: (s) => [s === '2' ? DIRECTA_SIN_CREDITOS : `modalidad_de_contratacion = '${esc(MODALIDAD_SIN_COMPETENCIA_SECOP1)}'`],
  },
  nivel: {
    territorial: (s) => [s === '2' ? "orden = 'Territorial'" : "nivel_entidad = 'TERRITORIAL'"],
    nacional: (s) => [s === '2' ? "orden = 'Nacional'" : "nivel_entidad = 'NACIONAL'"],
  },
}

export const ROTULOS_SENALES = {
  quien: { persona: 'Personas', empresa: 'Empresas' },
  plazo: { vencido: 'Plazo vencido', pronto: 'Termina en 30 días' },
  prorroga: { si: 'Con prórroga' },
  competencia: { sin: 'Sin competencia' },
  nivel: { territorial: 'Entidades territoriales', nacional: 'Entidades nacionales' },
}
export const SENALES = Object.keys(REGLAS)

// De la URL: un valor desconocido se ignora.
export const leerSenales = (params) => Object.fromEntries(SENALES.map((k) => {
  const v = params.get(k) || ''
  return [k, Object.hasOwn(REGLAS[k], v) ? v : '']
}))

export const condicionesSenales = (f) => SENALES.flatMap((k) => (f[k] ? REGLAS[k][f[k]](f.fuente) : []))
export const haySenales = (f) => SENALES.some((k) => f[k])
