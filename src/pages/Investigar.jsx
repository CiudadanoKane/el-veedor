import { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../components/layout/Layout'
import { ContractDetail } from '../components/ui/ContractDetail'
import { EnlaceEntidad, EnlaceContratista } from '../components/ui/EnlacePerfil'
import { TipoContrato } from '../components/ui/TipoContrato'
import { Methodology } from '../components/ui/Methodology'
import { Selector, FraseControl } from '../components/alertas/PiezasAlerta'
import { useFilters } from '../context/FiltersContext'
import { useGeo, esperarCatalogoGeo } from '../hooks/useGeoOptions'
import {
  useTablaInvestigar, useTotalInvestigar, useGraficaInvestigar, armarWhere, enlaceCsv, AGRUPACIONES, POR_PAGINA,
} from '../hooks/useInvestigar'
import { esIdentificador } from '../hooks/useBusqueda'
import { extraerIdentificador } from '../lib/busquedaId'
import { resolverLugar, soloLugaresNombrados } from '../lib/geoResolver'
import { MODALIDADES, TIPOS_CONTRATO, ESTADOS_CONTRATO, etiquetaModalidad, etiquetaTipo, etiquetaEstado } from '../lib/catalogos'
import { formatCOPCorto, formatFechaCorta } from '../lib/formatters'
import { limpiarTexto, limpiarNombre } from '../lib/textoVisible'

// Investigar: la herramienta central. Una tabla con todos los contratos de
// SECOP, la caja de búsqueda encima (una IA convierte la frase en filtros) y
// la opción de graficar lo filtrado. Todo vive en la URL: cualquier vista se
// comparte o se enlaza desde otra página. Arranca con el año en curso para
// que la primera carga sea rápida; quitarlo consulta todo el historial.
//
// La búsqueda de antes (prensa, documentos anexos, palabras sueltas, números
// de proceso) sigue en /investigar/ampliada.

const ANIO = new Date().getFullYear()

function leerFiltros(params) {
  const desde = params.get('desde') || ''
  const hasta = params.get('hasta') || ''
  const todo = params.get('periodo') === 'todo'
  return {
    fuente: params.get('fuente') === '1' ? '1' : '2',
    q: params.get('q') || '',
    desde: desde || hasta || todo ? desde : `${ANIO}-01-01`,
    hasta,
    porDefecto: !desde && !hasta && !todo,
    entidad: params.get('entidad') || '',
    contratista: params.get('contratista') || '',
    modalidad: params.get('modalidad') || '',
    tipo: params.get('tipo') || '',
    estados: (params.get('estado') || '').split(',').filter(Boolean),
    valorMin: params.get('valorMin') || '',
    valorMax: params.get('valorMax') || '',
    segmento: /^\d{2,8}$/.test(params.get('segmento') || '') ? params.get('segmento') : '',
    orden: params.get('orden') === 'fecha' ? 'fecha' : 'valor',
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    pagina: Math.max(1, Number(params.get('p')) || 1),
  }
}

const millones = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? formatCOPCorto(n) : v
}

export function Investigar() {
  const { filters } = useFilters()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const geoCat = useGeo()
  const f = useMemo(() => leerFiltros(params), [params])
  const geo = useMemo(() => ({ department: filters.department || '', city: filters.city || '' }), [filters.department, filters.city])
  const vista = params.get('vista') === 'grafica' ? 'grafica' : 'tabla'
  const agrupar = AGRUPACIONES[params.get('agrupar')] ? params.get('agrupar') : 'mes'
  const medida = params.get('medida') === 'contratos' ? 'contratos' : 'valor'

  // Cambiar un filtro vuelve a la página 1; cambiar de página no toca lo demás.
  const cambiar = (cambios, { mantenerPagina = false } = {}) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    for (const [k, v] of Object.entries(cambios)) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) next.delete(k)
      else next.set(k, Array.isArray(v) ? v.join(',') : v)
    }
    if (!mantenerPagina) next.delete('p')
    next.delete('abierto')
    return next
  })

  const tabla = useTablaInvestigar(f, geo)
  const total = useTotalInvestigar(f, geo)
  const grafica = useGraficaInvestigar(f, geo, agrupar, medida, vista === 'grafica')
  const { noAplica } = armarWhere(f, geo)

  // ---- Caja de búsqueda con IA ----
  const [borrador, setBorrador] = useState(f.q)
  useEffect(() => setBorrador(f.q), [f.q])
  const [interpretando, setInterpretando] = useState(false)
  const [aviso, setAviso] = useState('')

  const buscar = async (texto) => {
    const limpio = texto.trim()
    setAviso('')
    if (!limpio) { cambiar({ q: '' }); return }
    // Un número de proceso o de contrato no está en el objeto: va a la
    // búsqueda ampliada, que lo busca en las dos fuentes y en los procesos.
    const id = esIdentificador(limpio) ? limpio : extraerIdentificador(limpio)
    if (id) { navigate(`/investigar/ampliada?${new URLSearchParams({ q: id })}`); return }
    setInterpretando(true)
    try {
      const hoy = new Date().toLocaleDateString('sv-SE')
      const res = await fetch(`/api/buscar-ia?${new URLSearchParams({ interpretar: '1', q: limpio, d: hoy })}`)
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) throw new Error('sin IA')
      const ia = await res.json()
      const catalogo = geoCat.data ?? await esperarCatalogoGeo(queryClient)
      const lugar = resolverLugar(catalogo, soloLugaresNombrados(limpio, ia))
      setParams((prev) => {
        const next = new URLSearchParams()
        // Se conserva la fuente, la vista y el lugar; lo demás lo decide la frase.
        for (const k of ['fuente', 'vista', 'agrupar', 'medida', 'departamento', 'ciudad']) if (prev.get(k)) next.set(k, prev.get(k))
        const poner = (k, v) => { if (v) next.set(k, Array.isArray(v) ? v.join(',') : String(v)) }
        poner('q', ia.texto)
        poner('modalidad', ia.modalidad)
        poner('tipo', ia.tipo)
        poner('estado', ia.estados)
        poner('valorMin', ia.valorMin)
        poner('valorMax', ia.valorMax)
        poner('desde', ia.fechaDesde)
        poner('hasta', ia.fechaHasta)
        poner('entidad', ia.entidad)
        poner('contratista', ia.contratista)
        if (lugar.department) {
          next.set('departamento', lugar.department)
          if (lugar.city) next.set('ciudad', lugar.city)
          else next.delete('ciudad')
        }
        return next
      })
    } catch {
      // Sin la IA (o fuera de producción), la frase se busca tal cual.
      cambiar({ q: limpio })
    } finally {
      setInterpretando(false)
    }
  }

  // Lo que llega de la búsqueda de la barra superior (ia=1) se interpreta igual.
  const yaInterpretado = useRef(null)
  useEffect(() => {
    if (params.get('ia') !== '1' || !params.get('q')) return
    const q = params.get('q')
    if (yaInterpretado.current === q) return
    yaInterpretado.current = q
    setParams((prev) => { const n = new URLSearchParams(prev); n.delete('ia'); return n }, { replace: true })
    buscar(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  // ---- Filtros aplicados como etiquetas ----
  const etiquetas = [
    f.porDefecto && { k: 'periodo', t: `Firmados en ${ANIO}`, quitar: { periodo: 'todo' } },
    !f.porDefecto && (f.desde || f.hasta) && {
      k: 'fechas',
      t: f.desde && f.hasta ? `Del ${formatFechaCorta(f.desde)} al ${formatFechaCorta(f.hasta)}`
        : f.desde ? `Desde el ${formatFechaCorta(f.desde)}` : `Hasta el ${formatFechaCorta(f.hasta)}`,
      quitar: { desde: '', hasta: '', periodo: 'todo' },
    },
    f.q && { k: 'q', t: `Dice «${f.q}»`, quitar: { q: '' } },
    f.entidad && { k: 'entidad', t: `Entidad: ${limpiarNombre(f.entidad)}`, quitar: { entidad: '' } },
    f.contratista && { k: 'contratista', t: `Contratista: ${limpiarNombre(f.contratista)}`, quitar: { contratista: '' } },
    f.modalidad && { k: 'modalidad', t: etiquetaModalidad(f.modalidad), quitar: { modalidad: '' } },
    f.tipo && { k: 'tipo', t: etiquetaTipo(f.tipo), quitar: { tipo: '' } },
    f.estados.length > 0 && { k: 'estado', t: f.estados.map(etiquetaEstado).join(' o '), quitar: { estado: '' } },
    (f.valorMin || f.valorMax) && {
      k: 'valor',
      t: f.valorMin && f.valorMax ? `Entre ${millones(f.valorMin)} y ${millones(f.valorMax)}`
        : f.valorMin ? `Más de ${millones(f.valorMin)}` : `Hasta ${millones(f.valorMax)}`,
      quitar: { valorMin: '', valorMax: '' },
    },
    f.segmento && { k: 'segmento', t: `Categoría UNSPSC ${f.segmento}`, quitar: { segmento: '' } },
  ].filter(Boolean)

  const [panel, setPanel] = useState(false)
  const lugar = geo.city || geo.department

  const desde1 = (f.pagina - 1) * POR_PAGINA + 1
  const totalN = total.data?.total
  const paginas = totalN != null ? Math.max(1, Math.ceil(totalN / POR_PAGINA)) : null
  const filas = tabla.data ?? []
  const abierto = params.get('abierto')
  const abrir = (id) => setParams((prev) => {
    const n = new URLSearchParams(prev)
    if (id && id !== abierto) n.set('abierto', id)
    else n.delete('abierto')
    return n
  }, { replace: true })
  const arribaTabla = useRef(null)
  const irPagina = (p) => {
    cambiar({ p: p > 1 ? String(p) : '' }, { mantenerPagina: true })
    arribaTabla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const ordenarPor = (campo) => {
    const dir = f.orden === campo ? (f.dir === 'desc' ? 'asc' : 'desc') : 'desc'
    cambiar({ orden: campo === 'valor' ? '' : campo, dir: dir === 'desc' ? '' : 'asc' })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Investigar"
        compacto
        subtitle="Todos los contratos de SECOP en una tabla: busca, filtra, ordena, grafica y descarga."
      />

      {/* Caja de búsqueda */}
      <form
        onSubmit={(e) => { e.preventDefault(); buscar(borrador) }}
        className="flex gap-2"
        role="search"
      >
        <label htmlFor="investigar-q" className="sr-only">Qué buscar</label>
        <input
          id="investigar-q"
          type="search"
          value={borrador}
          onChange={(e) => setBorrador(e.target.value)}
          placeholder="Pregunta como lo dirías: «obras en Soledad de más de 500 millones»"
          className="min-w-0 flex-1 rounded-full bg-surface px-4 py-2.5 text-cuerpo ring-1 ring-border focus:ring-2 focus:ring-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={interpretando}
          className="shrink-0 rounded-full bg-primary px-5 text-cuerpo font-semibold text-bg disabled:opacity-60"
        >
          {interpretando ? 'Interpretando…' : 'Buscar'}
        </button>
      </form>
      {aviso && <p className="-mt-3 text-nota text-textSecondary">{aviso}</p>}

      {/* Filtros aplicados */}
      <div className="-mt-1 flex flex-wrap items-center gap-2">
        {lugar && (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-nota font-semibold text-primary">
            {lugar}
          </span>
        )}
        {etiquetas.map((e) => (
          <button
            key={e.k}
            type="button"
            onClick={() => cambiar(e.quitar)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-nota font-semibold text-primary hover:bg-primary/20"
            aria-label={`Quitar filtro: ${e.t}`}
          >
            {e.t} <span aria-hidden="true">×</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPanel((v) => !v)}
          aria-expanded={panel}
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-nota font-semibold text-primary ring-1 ring-border hover:ring-primary/50"
        >
          {panel ? 'Cerrar filtros' : '+ Filtros'}
        </button>
        <Link
          to={`/investigar/ampliada${f.q ? `?${new URLSearchParams({ q: f.q })}` : ''}`}
          className="ml-auto text-nota font-semibold text-primary enlace-sutil"
        >
          Búsqueda ampliada (prensa, documentos, n.º de proceso) →
        </Link>
      </div>

      {panel && <PanelFiltros f={f} cambiar={cambiar} />}

      {noAplica.length > 0 && (
        <p className="text-nota text-warning font-semibold">
          SECOP I no tiene equivalente para el filtro de {noAplica.join(' y ')}: la tabla no lo aplica.
        </p>
      )}

      {/* Resumen y controles */}
      <div ref={arribaTabla} className="scroll-mt-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="m-0 text-cuerpo">
          {total.isLoading ? (
            <span className="text-textSecondary">
              Contando…{f.q && !geo.city && ' Con texto en todo el país puede tardar unos 20 segundos; la tabla ya está abajo.'}
            </span>
          ) : total.isError ? (
            <span className="text-textSecondary">No se pudo contar.</span>
          ) : (
            <>
              <b className="text-titulo-2 font-extrabold tabular-nums">{totalN.toLocaleString('es-CO')}</b>{' '}
              {totalN === 1 ? 'contrato' : 'contratos'}
              {total.data.valor > 0 && <> · <b className="font-bold tabular-nums">{formatCOPCorto(total.data.valor)}</b></>}
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Pastillas
            valor={f.fuente}
            opciones={[['2', 'SECOP II'], ['1', 'SECOP I']]}
            onChange={(v) => cambiar({ fuente: v === '2' ? '' : v })}
            etiqueta="Fuente"
          />
          <Pastillas
            valor={vista}
            opciones={[['tabla', 'Tabla'], ['grafica', 'Gráfica']]}
            onChange={(v) => cambiar({ vista: v === 'tabla' ? '' : v }, { mantenerPagina: true })}
            etiqueta="Vista"
          />
          <a
            href={enlaceCsv(f, geo)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-nota font-semibold text-primary ring-1 ring-border hover:ring-primary/50"
            title="Descarga directa desde datos.gov.co, con estos mismos filtros (hasta 50.000 filas)"
          >
            <span aria-hidden="true">↓</span> CSV
          </a>
        </div>
      </div>

      {vista === 'tabla' ? (
        <>
          <TablaContratos
            filas={filas}
            cargando={tabla.isLoading}
            error={tabla.isError}
            reintentar={() => tabla.refetch()}
            actualizando={tabla.isFetching && !tabla.isLoading}
            f={f}
            ordenarPor={ordenarPor}
            abierto={abierto}
            abrir={abrir}
            desde={desde1}
          />
          {(f.pagina > 1 || filas.length === POR_PAGINA) && (
            <nav className="flex items-center justify-center gap-3 text-cuerpo" aria-label="Páginas">
              <BotonPagina disabled={f.pagina <= 1} onClick={() => irPagina(f.pagina - 1)} etiqueta="Página anterior">‹</BotonPagina>
              <span className="tabular-nums text-textSecondary">
                {desde1.toLocaleString('es-CO')}–{(desde1 + filas.length - 1).toLocaleString('es-CO')}
                {totalN != null && <> de {totalN.toLocaleString('es-CO')}</>}
              </span>
              <BotonPagina disabled={paginas != null ? f.pagina >= paginas : filas.length < POR_PAGINA} onClick={() => irPagina(f.pagina + 1)} etiqueta="Página siguiente">›</BotonPagina>
            </nav>
          )}
        </>
      ) : (
        <Grafica
          q={grafica}
          agrupar={agrupar}
          medida={medida}
          onAgrupar={(v) => cambiar({ agrupar: v === 'mes' ? '' : v }, { mantenerPagina: true })}
          onMedida={(v) => cambiar({ medida: v === 'valor' ? '' : v }, { mantenerPagina: true })}
          onElegir={(g) => {
            // Tocar una barra la vuelve filtro y muestra esos contratos.
            const c = { vista: '' }
            if (agrupar === 'anio') Object.assign(c, { desde: `${g}-01-01`, hasta: `${g}-12-31`, periodo: '' })
            else if (agrupar === 'mes') {
              const [a, m] = String(g).slice(0, 7).split('-')
              const fin = new Date(Number(a), Number(m), 0).getDate()
              Object.assign(c, { desde: `${a}-${m}-01`, hasta: `${a}-${m}-${String(fin).padStart(2, '0')}`, periodo: '' })
            } else c[agrupar] = g
            cambiar(c)
          }}
        />
      )}

      <Methodology>
        La tabla consulta en vivo los datos abiertos de SECOP en datos.gov.co, una fuente a la vez:{' '}
        <strong>SECOP II</strong> (2015 en adelante) por defecto, y <strong>SECOP I</strong> en su pestaña. Así el
        total, el orden y las páginas son exactos. Arranca con los contratos <strong>firmados este año</strong> para
        que cargue rápido; quita esa etiqueta para ver todo el historial (tarda más).
        <br />
        <br />
        La caja de búsqueda entiende frases: una IA convierte «obras en Soledad de más de 500 millones» en filtros
        (tipo, lugar, valor), que aparecen como etiquetas que se pueden quitar. Lo que queda de texto se busca en el
        objeto del contrato. La IA nunca decide qué contrato mostrar, solo cómo filtrar.
        <br />
        <br />
        El lugar es la <strong>sede de la entidad</strong>, no el sitio de la obra: así lo registra SECOP. Se excluyen
        por defecto los contratos cancelados o en borrador y los valores imposibles (ver Errores en SECOP). En SECOP I
        un mismo contrato aparece a veces en varias filas: se cuentan una vez, pero la suma de valores puede incluirlas.
        <br />
        <br />
        <strong>CSV:</strong> descarga directa desde datos.gov.co con los mismos filtros, hasta 50.000 filas, con los
        nombres de columna del conjunto de datos.
      </Methodology>
    </div>
  )
}

function Pastillas({ valor, opciones, onChange, etiqueta }) {
  return (
    <div role="group" aria-label={etiqueta} className="inline-flex rounded-full bg-surface p-0.5 ring-1 ring-border">
      {opciones.map(([v, l]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={valor === v}
          className={`rounded-full px-3 py-1 text-nota font-semibold transition-colors ${
            valor === v ? 'bg-primary text-bg' : 'text-textSecondary hover:text-textPrimary'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

function BotonPagina({ children, disabled, onClick, etiqueta }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={etiqueta}
      className="h-10 w-10 rounded-full text-titulo-2 font-bold text-primary ring-1 ring-border hover:ring-primary disabled:opacity-30 disabled:hover:ring-border"
    >
      {children}
    </button>
  )
}

function PanelFiltros({ f, cambiar }) {
  const [entidad, setEntidad] = useState(f.entidad)
  const [contratista, setContratista] = useState(f.contratista)
  const [vMin, setVMin] = useState(f.valorMin ? String(Number(f.valorMin) / 1e6) : '')
  const [vMax, setVMax] = useState(f.valorMax ? String(Number(f.valorMax) / 1e6) : '')
  const campo = 'w-full rounded-lg bg-bg px-3 py-2 text-cuerpo ring-1 ring-border focus:ring-2 focus:ring-primary focus:outline-none'
  const rotulo = 'block text-micro font-semibold uppercase tracking-[0.06em] text-textSecondary mb-1'
  const aplicarTexto = () => cambiar({
    entidad: entidad.trim(),
    contratista: contratista.trim(),
    valorMin: vMin ? String(Math.round(Number(vMin) * 1e6)) : '',
    valorMax: vMax ? String(Math.round(Number(vMax) * 1e6)) : '',
  })
  return (
    <div className="rounded-2xl bg-bg p-4 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_14px_rgba(0,0,0,0.06)] ring-1 ring-border">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="block"><span className={rotulo}>Modalidad</span>
          <select className={campo} value={f.modalidad} onChange={(e) => cambiar({ modalidad: e.target.value })}>
            <option value="">Todas</option>
            {MODALIDADES.map((m) => <option key={m} value={m}>{etiquetaModalidad(m)}</option>)}
          </select>
        </label>
        <label className="block"><span className={rotulo}>Tipo de contrato</span>
          <select className={campo} value={f.tipo} onChange={(e) => cambiar({ tipo: e.target.value })}>
            <option value="">Todos</option>
            {TIPOS_CONTRATO.map((m) => <option key={m} value={m}>{etiquetaTipo(m)}</option>)}
          </select>
        </label>
        <label className="block"><span className={rotulo}>Estado</span>
          <select className={campo} value={f.estados[0] || ''} onChange={(e) => cambiar({ estado: e.target.value })}>
            <option value="">Válidos (sin cancelados)</option>
            {ESTADOS_CONTRATO.map((m) => <option key={m} value={m}>{etiquetaEstado(m)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className={rotulo}>Firmado desde</span>
            <input type="date" className={campo} value={f.porDefecto ? '' : f.desde} onChange={(e) => cambiar({ desde: e.target.value, periodo: e.target.value ? '' : 'todo' })} />
          </label>
          <label className="block"><span className={rotulo}>Hasta</span>
            <input type="date" className={campo} value={f.hasta} onChange={(e) => cambiar({ hasta: e.target.value })} />
          </label>
        </div>
      </div>
      <form
        className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
        onSubmit={(e) => { e.preventDefault(); aplicarTexto() }}
      >
        <label className="block"><span className={rotulo}>Entidad (contiene)</span>
          <input className={campo} value={entidad} onChange={(e) => setEntidad(e.target.value)} placeholder="ICBF, Gobernación…" />
        </label>
        <label className="block"><span className={rotulo}>Contratista o NIT</span>
          <input className={campo} value={contratista} onChange={(e) => setContratista(e.target.value)} placeholder="Nombre o documento" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className={rotulo}>Valor mín. (millones)</span>
            <input inputMode="numeric" className={campo} value={vMin} onChange={(e) => setVMin(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
          <label className="block"><span className={rotulo}>Máx. (millones)</span>
            <input inputMode="numeric" className={campo} value={vMax} onChange={(e) => setVMax(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
        </div>
        <button type="submit" className="min-h-[42px] rounded-full bg-primary px-5 text-cuerpo font-semibold text-bg">
          Aplicar
        </button>
      </form>
    </div>
  )
}

function Encabezado({ campo, f, ordenarPor, children, className = '' }) {
  const activo = f.orden === campo
  return (
    <th scope="col" className={`py-2 px-2 font-semibold ${className}`} aria-sort={activo ? (f.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => ordenarPor(campo)} className={`inline-flex items-center gap-1 ${activo ? 'text-primary' : 'hover:text-textPrimary'}`}>
        {children}
        <span aria-hidden="true" className={activo ? '' : 'opacity-30'}>{activo && f.dir === 'asc' ? '▲' : '▼'}</span>
      </button>
    </th>
  )
}

function TablaContratos({ filas, cargando, error, reintentar, actualizando, f, ordenarPor, abierto, abrir, desde }) {
  if (cargando) {
    return (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-12 rounded-lg bg-border/50 animate-pulse" />)}
      </div>
    )
  }
  if (error) {
    return (
      <p className="text-cuerpo text-textSecondary">
        No se pudo consultar SECOP.{' '}
        <button type="button" onClick={reintentar} className="font-semibold text-primary enlace-sutil">Reintentar</button>
      </p>
    )
  }
  if (!filas.length) {
    return <p className="text-cuerpo text-textSecondary">Ningún contrato cumple estos filtros. Prueba quitando alguno.</p>
  }
  return (
    <div className={`transition-opacity ${actualizando ? 'opacity-50' : ''}`}>
      {/* Escritorio: tabla de ancho fijo, sin desplazamiento lateral */}
      <table className="hidden lg:table w-full table-fixed text-cuerpo">
        <colgroup>
          <col className="w-[7%]" /><col className="w-[9%]" /><col className="w-[20%]" /><col className="w-[20%]" />
          <col className="w-[30%]" /><col className="w-[14%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border text-left text-nota text-textSecondary">
            <th scope="col" className="py-2 px-2 font-semibold">#</th>
            <Encabezado campo="fecha" f={f} ordenarPor={ordenarPor}>Firma</Encabezado>
            <th scope="col" className="py-2 px-2 font-semibold">Entidad</th>
            <th scope="col" className="py-2 px-2 font-semibold">Contratista</th>
            <th scope="col" className="py-2 px-2 font-semibold">Objeto</th>
            <Encabezado campo="valor" f={f} ordenarPor={ordenarPor} className="text-right">Valor</Encabezado>
          </tr>
        </thead>
        <tbody>
          {filas.map((r, i) => {
            const abiertoAqui = abierto === r.id
            return [
              <tr
                key={r.id}
                onClick={(e) => { if (!e.target.closest('a,button')) abrir(r.id) }}
                className={`cursor-pointer border-b border-border/60 align-top hover:bg-primary/5 ${abiertoAqui ? 'bg-primary/5' : ''}`}
              >
                <td className="py-2.5 px-2 text-nota text-textSecondary tabular-nums">{(desde + i).toLocaleString('es-CO')}</td>
                <td className="py-2.5 px-2 text-nota tabular-nums whitespace-nowrap">{formatFechaCorta(r.signDate)}</td>
                <td className="py-2.5 px-2 text-nota break-words"><EnlaceEntidad nombre={r.entityName} /></td>
                <td className="py-2.5 px-2 text-nota break-words"><EnlaceContratista nombre={r.contractorName} documento={r.contractorId} /></td>
                <td className="py-2.5 px-2 text-nota">
                  <TipoContrato tipo={r.contractType} objeto={r.description} />
                  <span className="line-clamp-2">{limpiarTexto(r.description)}</span>
                  <span className="text-micro text-textSecondary">{etiquetaModalidad(r.modality)}</span>
                </td>
                <td className="py-2.5 px-2 text-right font-bold tabular-nums whitespace-nowrap">{formatCOPCorto(r.contractValue)}</td>
              </tr>,
              abiertoAqui && (
                <tr key={`${r.id}-detalle`}>
                  <td colSpan={6} className="p-0 pb-3"><ContractDetail contract={r} /></td>
                </tr>
              ),
            ]
          })}
        </tbody>
      </table>

      {/* Teléfono y tablet: filas compactas de tres renglones */}
      <ul className="lg:hidden divide-y divide-border/70 border-y border-border/70">
        <li className="flex items-center justify-between py-2 text-nota text-textSecondary">
          <span>Ordenar:</span>
          <span className="flex gap-3">
            {[['valor', 'Valor'], ['fecha', 'Firma']].map(([c, l]) => (
              <button key={c} type="button" onClick={() => ordenarPor(c)} className={`font-semibold ${f.orden === c ? 'text-primary' : ''}`}>
                {l} {f.orden === c ? (f.dir === 'asc' ? '▲' : '▼') : ''}
              </button>
            ))}
          </span>
        </li>
        {filas.map((r) => {
          const abiertoAqui = abierto === r.id
          return (
            <li key={r.id} className={abiertoAqui ? 'bg-primary/5' : ''}>
              <div
                role="button"
                tabIndex={0}
                onClick={(e) => { if (!e.target.closest('a,button')) abrir(r.id) }}
                onKeyDown={(e) => { if (e.key === 'Enter') abrir(r.id) }}
                className="py-3 cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <b className="text-cuerpo font-extrabold tabular-nums">{formatCOPCorto(r.contractValue)}</b>
                  <span className="text-nota text-textSecondary tabular-nums">{formatFechaCorta(r.signDate)}</span>
                </div>
                <p className="m-0 mt-0.5 text-nota line-clamp-2">
                  <TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}
                </p>
                <p className="m-0 mt-1 text-nota text-textSecondary break-words">
                  <EnlaceEntidad nombre={r.entityName} /> <span aria-hidden="true">→</span>{' '}
                  <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />
                </p>
              </div>
              {abiertoAqui && <div className="pb-3"><ContractDetail contract={r} /></div>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Grafica({ q, agrupar, medida, onAgrupar, onMedida, onElegir }) {
  const tiempo = AGRUPACIONES[agrupar].tiempo
  const datos = q.data ?? []
  const max = Math.max(1, ...datos.map((d) => d.m))
  const fmt = (v) => (medida === 'valor' ? formatCOPCorto(v) : Math.round(v).toLocaleString('es-CO'))
  const etiquetaG = (g) => {
    if (agrupar === 'mes') {
      const d = new Date(String(g).slice(0, 10) + 'T12:00:00')
      return d.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' })
    }
    if (agrupar === 'modalidad') return etiquetaModalidad(g)
    if (agrupar === 'tipo') return etiquetaTipo(g)
    if (agrupar === 'entidad' || agrupar === 'contratista') return limpiarNombre(g)
    return String(g)
  }
  return (
    <div className="rounded-2xl bg-bg p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_14px_rgba(0,0,0,0.06)] ring-1 ring-border">
      <FraseControl>
        <Selector id="inv-medida" etiqueta="Medida" value={medida} onChange={onMedida}
          opciones={[['valor', 'Valor contratado'], ['contratos', 'Número de contratos']]} />
        <Selector id="inv-agrupar" etiqueta="Agrupar" value={agrupar} onChange={onAgrupar}
          opciones={Object.entries(AGRUPACIONES).map(([k, a]) => [k, a.label])} />
      </FraseControl>

      {q.isLoading ? (
        <div className="mt-6 h-56 rounded-lg bg-border/50 animate-pulse" />
      ) : q.isError ? (
        <p className="mt-6 text-cuerpo text-textSecondary">
          No se pudo consultar.{' '}
          <button type="button" onClick={() => q.refetch()} className="font-semibold text-primary enlace-sutil">Reintentar</button>
        </p>
      ) : !datos.length ? (
        <p className="mt-6 text-cuerpo text-textSecondary">Sin datos para graficar con estos filtros.</p>
      ) : tiempo ? (
        <div className="mt-6">
          <div className="flex h-56 items-end gap-[3px]" role="list">
            {datos.map((d) => (
              <button
                key={d.g}
                type="button"
                role="listitem"
                onClick={() => onElegir(agrupar === 'anio' ? String(d.g) : d.g)}
                title={`${etiquetaG(d.g)}: ${fmt(d.m)} — toca para ver esos contratos`}
                className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
              >
                <span
                  className="crecer-alto block w-full rounded-t-md bg-primary/80 group-hover:bg-primary"
                  style={{ height: `${Math.max(1.5, (d.m / max) * 100)}%` }}
                />
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-[3px] text-micro text-textSecondary">
            {datos.map((d, i) => {
              const cada = Math.ceil(datos.length / 8)
              return (
                <span key={d.g} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                  {i % cada === 0 ? etiquetaG(d.g) : ''}
                </span>
              )
            })}
          </div>
          <p className="m-0 mt-3 text-nota text-textSecondary">
            Máximo: <b className="text-textPrimary">{fmt(max)}</b>. Toca una barra para ver esos contratos en la tabla.
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {datos.map((d) => (
            <li key={d.g}>
              <button type="button" onClick={() => onElegir(d.g)} className="group block w-full text-left">
                <span className="flex justify-between gap-3 text-nota">
                  <span className="min-w-0 truncate font-semibold group-hover:text-primary">{etiquetaG(d.g)}</span>
                  <b className="shrink-0 tabular-nums">{fmt(d.m)}</b>
                </span>
                <span className="mt-1 block h-3 rounded-full bg-surface">
                  <span className="crecer block h-full rounded-full bg-primary/80 group-hover:bg-primary" style={{ width: `${Math.max(1, (d.m / max) * 100)}%` }} />
                </span>
              </button>
            </li>
          ))}
          <li className="text-nota text-textSecondary">Los 12 primeros. Toca uno para filtrar la tabla por él.</li>
        </ol>
      )}
    </div>
  )
}

