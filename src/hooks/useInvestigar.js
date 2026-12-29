import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { socrataBusqueda } from '../lib/socrataClient'
import { DATASETS, CONTRACT_FIELDS, CONTRACT_FIELDS_SECOP1 } from '../lib/constants'
import {
  esc, whereFromFilters, whereFromFiltrosSecop1, condicionEstado, condicionEstadoSecop1,
  contratosListablesSecop1, cuantiaPosibleSecop1, valorCoherenteConElPresupuestoSecop1,
  rangoNumerico, rangoFecha, rangoValorSecop1,
} from '../lib/soql'
import { SENALES, condicionesSenales } from '../lib/senalesInvestigar'
import { variantesDeFrase } from '../lib/acentos'
import { condicionEntidad, condicionContratista } from '../lib/nombresEntidad'
import { adaptList as adaptListSecop2 } from '../adapters/secop2Adapter'
import { adaptList as adaptListSecop1 } from '../adapters/secop1Adapter'
import { MODALIDAD_A_SECOP1, TIPO_A_SECOP1, ESTADO_A_SECOP1 } from '../lib/catalogosSecop1'

// Investigar: los contratos de SECOP como una tabla de base de datos. Una sola
// fuente a la vez (SECOP II por defecto), porque así el total, el orden por
// columna y las páginas son exactos: con las dos mezcladas no hay forma de
// saltar a la página 40 sin traer las 39 anteriores de cada una.
//
// Medido (dic 2026, todo el país, firmados en 2026): página de 50 en 0,5 s
// (también la 101), total en 1,8 s, gráfica agrupada en ~2 s, texto en el
// objeto en 2,3 s. Sin el filtro de año todo es más lento; por eso la página
// arranca con el año en curso.

export const POR_PAGINA = 50

const DS2 = DATASETS.CONTRATOS
const DS1 = DATASETS.PROCESOS_SECOP1

const CAMPOS = {
  '2': {
    fecha: 'fecha_de_firma', valor: 'valor_del_contrato', id: 'id_contrato',
    entidad: 'nombre_entidad', contratista: 'proveedor_adjudicado', documento: 'documento_proveedor',
    modalidad: 'modalidad_de_contratacion', tipo: 'tipo_de_contrato',
    texto: ['objeto_del_contrato', 'descripcion_del_proceso'],
    sumaValor: 'sum(valor_del_contrato)', cuenta: 'count(*)',
  },
  '1': {
    fecha: 'fecha_de_firma_del_contrato', valor: 'cuantia_contrato', id: 'uid',
    entidad: 'nombre_entidad', contratista: 'nom_razon_social_contratista', documento: 'identificacion_del_contratista',
    modalidad: 'modalidad_de_contratacion', tipo: 'tipo_de_contrato',
    texto: ['detalle_del_objeto_a_contratar'],
    sumaValor: 'sum(coalesce(valor_contrato_con_adiciones, cuantia_contrato))',
    // SECOP I repite un mismo contrato en varias filas (mismo uid).
    cuenta: 'count(distinct uid)',
  },
}

// Condición de texto: la frase en cualquiera de sus escrituras de tilde, en
// el objeto o en el nombre del contratista: «EDUBAR» dejaba por fuera sus
// propios contratos. Va en el WHERE (no en el índice $q) para que el total y
// las páginas sean exactos: es una sola consulta. `terminos`: otras formas de
// decirlo que propuso la IA, solo contra el objeto.
function condicionTexto(q, { texto, contratista }, terminos = []) {
  const variantes = variantesDeFrase(q).slice(0, 4)
  if (!variantes.length) return null
  const dice = (campos, vs) => vs.flatMap((v) => campos.map((c) => `caseless_contains(${c}, '${esc(v)}')`))
  return '(' + [
    ...dice([...texto, contratista], variantes),
    ...terminos.flatMap((t) => dice(texto, variantesDeFrase(t, { confiable: true }).slice(0, 3))),
  ].join(' OR ') + ')'
}

// Las condiciones de la búsqueda para la fuente elegida. `noAplica` dice qué
// filtro no existe en SECOP I (una modalidad sin equivalente), para avisar en
// vez de devolver cero en silencio.
export function armarWhere(f, geo) {
  const c = CAMPOS[f.fuente]
  const partes = []
  const noAplica = []
  if (f.fuente === '2') {
    partes.push(condicionEstado(f.estados))
    partes.push(...rangoNumerico(c.valor, f.valorMin, f.valorMax))
    if (f.modalidad) partes.push(`${c.modalidad} = '${esc(f.modalidad)}'`)
    if (f.tipo) partes.push(`${c.tipo} = '${esc(f.tipo)}'`)
    if (f.segmento) partes.push(`codigo_de_categoria_principal LIKE 'V1.${esc(f.segmento)}%'`)
  } else {
    const estados = f.estados?.length ? [...new Set(f.estados.flatMap((e) => ESTADO_A_SECOP1[e] || []))] : null
    if (estados && !estados.length) noAplica.push('estado')
    // Un estado sin equivalente no se aplica, y la página lo avisa. Antes
    // devolvía cero aunque el aviso decía que no se aplicaba.
    partes.push(!estados?.length
      ? [contratosListablesSecop1(), cuantiaPosibleSecop1(), valorCoherenteConElPresupuestoSecop1()].join(' AND ')
      : condicionEstadoSecop1(estados))
    partes.push(...rangoValorSecop1(f.valorMin, f.valorMax))
    if (f.modalidad) {
      const m = MODALIDAD_A_SECOP1[f.modalidad]
      if (m) partes.push(`${c.modalidad} = '${esc(m)}'`)
      else noAplica.push('modalidad')
    }
    if (f.tipo) {
      const t = TIPO_A_SECOP1[f.tipo]
      if (t) partes.push(`${c.tipo} = '${esc(t)}'`)
      else noAplica.push('tipo')
    }
    if (f.segmento) partes.push(`id_familia LIKE '${esc(f.segmento)}%'`)
  }
  partes.push(...rangoFecha(c.fecha, f.desde, f.hasta))
  partes.push(...condicionesSenales(f))
  // Contiene, no igual: llega escrito a mano o por la IA («Gobernación del
  // Atlántico»), y también exacto desde un perfil o una gráfica.
  if (f.entidad) partes.push(condicionEntidad(c.entidad, f.entidad))
  if (f.contratista) {
    partes.push(/^\d[\d.-]*$/.test(f.contratista)
      ? `${c.documento} = '${esc(f.contratista.replace(/[.-]/g, ''))}'`
      : condicionContratista(c.contratista, f.contratista))
  }
  if (f.q) {
    const t = condicionTexto(f.q, c, f.terminos)
    if (t) partes.push(t)
  }
  const where = (f.fuente === '2' ? whereFromFilters(geo, partes) : whereFromFiltrosSecop1(geo, partes)).join(' AND ')
  return { where, noAplica }
}

const llave = (f, geo) => [f.fuente, f.q, (f.terminos || []).join('|'), f.desde, f.hasta, f.entidad, f.contratista, f.modalidad, f.tipo,
  (f.estados || []).join(','), f.valorMin, f.valorMax, f.segmento, ...SENALES.map((k) => f[k]), geo.department || '', geo.city || '']

export function useTablaInvestigar(f, geo, activa = true) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-filas', ...llave(f, geo), f.orden, f.dir, f.pagina],
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
      const { where } = armarWhere(f, geo)
      const campo = f.orden === 'fecha' ? c.fecha : c.valor
      const filas = await socrataBusqueda(f.fuente === '2' ? DS2 : DS1, {
        where,
        select: f.fuente === '2' ? CONTRACT_FIELDS : CONTRACT_FIELDS_SECOP1,
        order: `${campo} ${f.dir === 'asc' ? 'ASC' : 'DESC'}, ${c.id}`,
        limit: POR_PAGINA,
        offset: (f.pagina - 1) * POR_PAGINA,
        tiempoMaximo: 60_000,
      })
      return f.fuente === '2' ? adaptListSecop2(filas) : adaptListSecop1(filas)
    },
  })
}

export function useTotalInvestigar(f, geo, activa = true) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-total', ...llave(f, geo)],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
      const { where } = armarWhere(f, geo)
      const [r] = await socrataBusqueda(f.fuente === '2' ? DS2 : DS1, {
        where, select: `${c.cuenta} as n, ${c.sumaValor} as v`, tiempoMaximo: 90_000,
      })
      return { total: Number(r?.n) || 0, valor: Number(r?.v) || 0 }
    },
  })
}

// De quién es un NIT, como entidad que contrata y como contratista, para
// ofrecer sus contratos: en la caja se trataba solo como número de proceso.
// Solo documentos tipo NIT: el nombre detrás de una cédula no se ofrece.
export function useDuenoDelNit(numero) {
  const nit = /^\d{8,10}$/.test(numero || '') ? numero : ''
  return useQuery({
    enabled: !!nit,
    queryKey: ['dueno-nit', nit],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const [e, c] = await Promise.all([
        ['nombre_entidad', `nit_entidad = '${nit}'`],
        ['proveedor_adjudicado', `documento_proveedor = '${nit}' AND tipodocproveedor = 'NIT'`],
      ].map(([campo, donde]) => socrataBusqueda(DS2, {
        where: `${condicionEstado()} AND ${donde}`, select: `${campo} as nombre, count(*) as n`, group: campo, order: 'n DESC', limit: 20,
      })))
      const resumir = (filas) => (filas.length ? { nombre: filas[0].nombre, n: filas.reduce((s, r) => s + Number(r.n), 0) } : null)
      return { entidad: resumir(e.slice(0, 1)), contratista: resumir(c) }
    },
  })
}

export const AGRUPACIONES = {
  anio: { label: 'por año', tiempo: true },
  mes: { label: 'por mes', tiempo: true },
  entidad: { label: 'por entidad' },
  contratista: { label: 'por contratista' },
  modalidad: { label: 'por modalidad' },
  tipo: { label: 'por tipo de contrato' },
}

export function useGraficaInvestigar(f, geo, agrupar, medida, activa) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-grafica', ...llave(f, geo), agrupar, medida],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
      const { where } = armarWhere(f, geo)
      const expr = {
        anio: `date_extract_y(${c.fecha})`,
        mes: `date_trunc_ym(${c.fecha})`,
        entidad: c.entidad,
        contratista: c.contratista,
        modalidad: c.modalidad,
        tipo: c.tipo,
      }[agrupar]
      const metrica = medida === 'contratos' ? c.cuenta : c.sumaValor
      const tiempo = AGRUPACIONES[agrupar].tiempo
      const filas = await socrataBusqueda(f.fuente === '2' ? DS2 : DS1, {
        where: `${where} AND ${expr} IS NOT NULL`,
        select: `${expr} as g, ${metrica} as m`,
        group: expr,
        order: tiempo ? 'g' : 'm DESC',
        limit: tiempo ? 400 : 12,
        tiempoMaximo: 90_000,
      })
      return filas.map((r) => ({ g: r.g, m: Number(r.m) || 0 })).filter((r) => r.g != null && r.g !== '')
    },
  })
}

// Enlace de descarga directa desde datos.gov.co con los mismos filtros: hasta
// 50.000 filas, sin pasar por nuestras funciones. Las columnas salen con los
// nombres del conjunto de datos, tal cual.
export function enlaceCsv(f, geo) {
  const c = CAMPOS[f.fuente]
  const { where } = armarWhere(f, geo)
  const p = new URLSearchParams({
    $select: f.fuente === '2' ? CONTRACT_FIELDS : CONTRACT_FIELDS_SECOP1,
    $where: where,
    $order: `${f.orden === 'fecha' ? c.fecha : c.valor} ${f.dir === 'asc' ? 'ASC' : 'DESC'}`,
    $limit: '50000',
  })
  return `https://www.datos.gov.co/resource/${f.fuente === '2' ? DS2 : DS1}.csv?${p}`
}
