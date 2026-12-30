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
import { consultasPalabras } from '../lib/busquedaAproximada'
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
// arranca con los últimos 12 meses.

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
// propios contratos. `terminos`: otras formas de decirlo que propuso la IA,
// solo contra el objeto.
//
// Sola en el WHERE recorre toda la tabla: «puente Chirajara» en todo el país no
// respondía en 55 s. Por eso la frase va además al índice ($q), ver
// consultasDeTexto; esta condición queda para el CSV y para los `terminos`.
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
    const t = f.sueltas ? consultasPalabras(f.q, c.texto, { confiable: true }).todas : condicionTexto(f.q, c, f.terminos)
    if (t) partes.push(t)
  }
  const where = (f.fuente === '2' ? whereFromFilters(geo, partes) : whereFromFiltrosSecop1(geo, partes)).join(' AND ')
  return { where, noAplica }
}

// Las consultas que juntas dan los contratos de la búsqueda. Con texto, una por
// escritura de tilde: el índice ($q) distingue tildes y no admite un «o». Cada
// una excluye lo que ya trajeron las anteriores, así que se pueden sumar y los
// totales siguen siendo exactos. Medido (30 dic 2026): «alumbrado público» en
// Cali, de más de 50 s a 0,5 s; mismos resultados salvo palabras a medias
// («hospital» ya no trae «hospitalario»: 1.956 de 1.969 en Malambo).
// Con `sueltas`, las que tienen todas las palabras en cualquier orden.
export function consultasDeTexto(f, geo) {
  if (f.q && f.sueltas) {
    const sin = armarWhere({ ...f, q: '' }, geo).where
    return consultasPalabras(f.q, CAMPOS[f.fuente].texto, { confiable: true }).consultas
      .map((k) => ({ q: k.q, where: [sin, k.where].filter(Boolean).join(' AND ') }))
  }
  const variantes = f.q && !f.terminos?.length ? variantesDeFrase(f.q).slice(0, 4) : []
  if (!variantes.length) return [{ where: armarWhere(f, geo).where }]
  const c = CAMPOS[f.fuente]
  const base = armarWhere({ ...f, q: '' }, geo).where
  const campos = [...c.texto, c.contratista]
  // coalesce: sin él, un campo vacío vuelve nula la negación y pierde la fila.
  const dice = (v, campo) => `(${campos.map((x) => `caseless_contains(${campo(x)}, '${esc(v)}')`).join(' OR ')})`
  return variantes.map((v, i) => ({
    q: v,
    where: [base, dice(v, (x) => x), ...variantes.slice(0, i).map((a) => `NOT ${dice(a, (x) => `coalesce(${x}, '')`)}`)].filter(Boolean).join(' AND '),
  }))
}

// Une filas de varias consultas en el orden pedido; lo vacío, al final.
export function unirOrdenadas(listas, campo, id, dir) {
  if (listas.filter((l) => l.length).length <= 1) return listas.flat()
  const num = (v) => (v == null || v === '' ? null : /^-?[\d.]+$/.test(v) ? Number(v) : v)
  const signo = dir === 'asc' ? 1 : -1
  return listas.flat().sort((a, b) => {
    const x = num(a[campo]); const y = num(b[campo])
    if (x === y) return String(a[id]).localeCompare(String(b[id]))
    if (x == null) return 1
    if (y == null) return -1
    return (x < y ? -1 : 1) * signo
  })
}

const llave = (f, geo) => [f.fuente, f.q, f.sueltas ? 'sueltas' : '', (f.terminos || []).join('|'), f.desde, f.hasta, f.entidad, f.contratista, f.modalidad, f.tipo,
  (f.estados || []).join(','), f.valorMin, f.valorMax, f.segmento, ...SENALES.map((k) => f[k]), geo.department || '', geo.city || '']

export function useTablaInvestigar(f, geo, activa = true) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-filas', ...llave(f, geo), f.orden, f.dir, f.pagina],
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
      const consultas = consultasDeTexto(f, geo)
      const campo = f.orden === 'fecha' ? c.fecha : c.valor
      const ds = f.fuente === '2' ? DS2 : DS1
      const select = f.fuente === '2' ? CONTRACT_FIELDS : CONTRACT_FIELDS_SECOP1
      const order = `${campo} ${f.dir === 'asc' ? 'ASC' : 'DESC'}, ${c.id}`
      const desde = (f.pagina - 1) * POR_PAGINA
      const pedir = (extra) => Promise.all(consultas.map((k) => socrataBusqueda(ds, { ...k, order, tiempoMaximo: 60_000, ...extra })))
      let filas
      if (consultas.length === 1) {
        [filas] = await pedir({ select, limit: POR_PAGINA, offset: desde })
      } else if (!desde) {
        filas = unirOrdenadas(await pedir({ select, limit: POR_PAGINA }), campo, c.id, f.dir).slice(0, POR_PAGINA)
      } else {
        // Otra página: primero solo los ids en orden y luego las 50 filas.
        const ids = unirOrdenadas(await pedir({ select: `${c.id}, ${campo}`, limit: desde + POR_PAGINA }), campo, c.id, f.dir)
          .slice(desde, desde + POR_PAGINA).map((r) => r[c.id])
        filas = ids.length
          ? await socrataBusqueda(ds, { where: `${c.id} IN (${ids.map((x) => `'${esc(x)}'`).join(',')})`, select, order, limit: POR_PAGINA, tiempoMaximo: 60_000 })
          : []
      }
      return f.fuente === '2' ? adaptListSecop2(filas) : adaptListSecop1(filas)
    },
  })
}

export function useTotalInvestigar(f, geo, activa = true) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-total', ...llave(f, geo)],
    // Sin repetir: agotados los 90 s volvía a empezar en silencio, y la página
    // se quedaba tres minutos en «Contando…».
    retry: false,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
      const partes = (await Promise.all(consultasDeTexto(f, geo).map((k) => socrataBusqueda(f.fuente === '2' ? DS2 : DS1, {
        ...k, select: `${c.cuenta} as n, ${c.sumaValor} as v`, tiempoMaximo: 90_000,
      })))).map(([r]) => r)
      const sumar = (k) => partes.reduce((s, r) => s + (Number(r?.[k]) || 0), 0)
      return { total: sumar('n'), valor: sumar('v') }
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
  tipo: { label: 'por tipo de contrato', corto: 'por tipo' },
}

export function useGraficaInvestigar(f, geo, agrupar, medida, activa) {
  return useQuery({
    enabled: activa,
    queryKey: ['investigar-grafica', ...llave(f, geo), agrupar, medida],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const c = CAMPOS[f.fuente]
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
      const consultas = consultasDeTexto(f, geo)
      const listas = await Promise.all(consultas.map((k) => socrataBusqueda(f.fuente === '2' ? DS2 : DS1, {
        ...k,
        where: `${k.where} AND ${expr} IS NOT NULL`,
        select: `${expr} as g, ${metrica} as m`,
        group: expr,
        order: tiempo ? 'g' : 'm DESC',
        // Con varias consultas, el grupo 13 de una puede entrar al sumar.
        limit: tiempo ? 400 : consultas.length > 1 ? 1000 : 12,
        tiempoMaximo: 90_000,
      })))
      const suma = new Map()
      for (const r of listas.flat()) if (r.g != null && r.g !== '') suma.set(r.g, (suma.get(r.g) || 0) + (Number(r.m) || 0))
      const grupos = [...suma].map(([g, m]) => ({ g, m }))
      return tiempo
        ? grupos.sort((a, b) => (String(a.g) < String(b.g) ? -1 : 1))
        : grupos.sort((a, b) => b.m - a.m).slice(0, 12)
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
