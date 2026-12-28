import { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../components/layout/Layout'
import { TablaContratos } from '../components/investigar/TablaContratos'
import { useEsMovil } from '../hooks/useEsMovil'
import { SENALES, ROTULOS_SENALES, leerSenales } from '../lib/senalesInvestigar'
import { SEGMENTOS, nombreSegmento } from '../lib/unspsc'
import { agrupacionSegun, agrupacionesFijas } from '../lib/filtrosInvestigar'
import { ResultadosPorNumero, MasDeLaBusqueda } from '../components/investigar/BusquedaCompleta'
import { Icon } from '../components/ui/Icon'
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
import { limpiarNombre } from '../lib/textoVisible'

// Investigar: la herramienta central. Una tabla con todos los contratos de
// SECOP, la caja de búsqueda encima (una IA convierte la frase en filtros) y
// la opción de graficar lo filtrado. Todo vive en la URL: cualquier vista se
// comparte o se enlaza desde otra página. Arranca con el año en curso para
// que la primera carga sea rápida; quitarlo consulta todo el historial.
//
// La búsqueda completa ocurre aquí mismo (components/investigar/BusquedaCompleta):
// un número de proceso abre sus contratos en lugar de la tabla, y con texto se
// suman debajo los documentos anexos, las palabras no juntas, lo que nombra la
// prensa y las noticias. Hasta dic 2026 eso era otra página, /investigar/ampliada,
// que hoy redirige aquí.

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
    ...leerSenales(params),
    orden: params.get('orden') === 'fecha' ? 'fecha' : 'valor',
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    pagina: Math.max(1, Number(params.get('p')) || 1),
  }
}

// Los filtros a la vista, de un toque; los demás, en «+ Filtros».
const FILA_RAPIDA = [
  ['quien', 'persona'], ['quien', 'empresa'], ['plazo', 'vencido'], ['plazo', 'pronto'], ['competencia', 'sin'],
]
// Cada filtro rápido con su ícono y el color de su tema, los del Panorama:
// azul = quién, rojo = plazo vencido, verde = por cerrar, ámbar = cómo se escoge.
const ASPECTO = {
  persona: { icono: 'persona', suave: 'bg-primary/10 text-primary', lleno: 'bg-primary text-bg', texto: 'text-primary', aro: 'ring-primary' },
  empresa: { icono: 'edificio', suave: 'bg-primary/10 text-primary', lleno: 'bg-primary text-bg', texto: 'text-primary', aro: 'ring-primary' },
  vencido: { icono: 'calendario', suave: 'bg-danger/10 text-danger', lleno: 'bg-danger text-bg', texto: 'text-danger', aro: 'ring-danger' },
  pronto: { icono: 'reloj', suave: 'bg-success/10 text-success', lleno: 'bg-success text-bg', texto: 'text-success', aro: 'ring-success' },
  sin: { icono: 'categorias', suave: 'bg-warning/10 text-warning', lleno: 'bg-warning text-bg', texto: 'text-warning', aro: 'ring-warning' },
}
const RAPIDAS = FILA_RAPIDA.map(([k]) => k)
const CATEGORIAS = Object.entries(SEGMENTOS).sort((a, b) => a[1].localeCompare(b[1], 'es'))

const millones = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? formatCOPCorto(n) : v
}

export function Investigar() {
  const { filters } = useFilters()
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const geoCat = useGeo()
  const f = useMemo(() => leerFiltros(params), [params])
  const geo = useMemo(() => ({ department: filters.department || '', city: filters.city || '' }), [filters.department, filters.city])
  const vista = params.get('vista') === 'grafica' ? 'grafica' : 'tabla'
  // Sin elección propia, la gráfica se agrupa según lo ya filtrado.
  const fijas = agrupacionesFijas(f)
  const elegida = params.get('agrupar')
  const agrupar = AGRUPACIONES[elegida] && !fijas.includes(elegida) ? elegida : agrupacionSegun(f)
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
  // En la caja queda lo buscado: la frase, o el número de proceso.
  const enLaCaja = f.q || params.get('numero') || ''
  const [borrador, setBorrador] = useState(enLaCaja)
  useEffect(() => setBorrador(enLaCaja), [enLaCaja])
  const [interpretando, setInterpretando] = useState(false)
  const [aviso, setAviso] = useState('')

  const buscar = async (texto) => {
    const limpio = texto.trim()
    setAviso('')
    if (!limpio) { cambiar({ q: '' }); return }
    // Un número de proceso o de contrato no está en el objeto: se busca aparte,
    // en las dos fuentes y en los procesos, y se muestra en lugar de la tabla.
    const id = esIdentificador(limpio) ? limpio : extraerIdentificador(limpio)
    if (id) {
      setParams((prev) => {
        const next = new URLSearchParams()
        for (const k of ['departamento', 'ciudad']) if (prev.get(k)) next.set(k, prev.get(k))
        next.set('numero', id)
        return next
      })
      return
    }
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
        for (const k of ['fuente', 'vista', 'medida', 'departamento', 'ciudad']) if (prev.get(k)) next.set(k, prev.get(k))
        const poner = (k, v) => { if (v) next.set(k, Array.isArray(v) ? v.join(',') : String(v)) }
        poner('q', ia.texto)
        // El barrio o sector solo amplía la búsqueda en los documentos anexos,
        // y el tema (una pregunta de juicio) solo pone un aviso.
        poner('sector', ia.sector)
        poner('tema', ia.tema)
        poner('modalidad', ia.modalidad)
        poner('tipo', ia.tipo)
        poner('estado', ia.estados)
        poner('valorMin', ia.valorMin)
        poner('valorMax', ia.valorMax)
        poner('desde', ia.fechaDesde)
        poner('hasta', ia.fechaHasta)
        // Sin fecha en la frase, todos los años: con el año en curso, «túnel
        // peatonal en Caribe Verde» daba 0 (es de 2025).
        if (!ia.fechaDesde && !ia.fechaHasta) next.set('periodo', 'todo')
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
      cambiar({ q: limpio, ...(f.porDefecto && { periodo: 'todo' }) })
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
    f.q && { k: 'q', t: `Dice «${f.q}»`, quitar: { q: '', sector: '', tema: '' } },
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
    f.segmento && { k: 'segmento', t: nombreSegmento(f.segmento) || `Categoría UNSPSC ${f.segmento}`, quitar: { segmento: '' } },
    // Las de la fila rápida ya se ven en su botón: no se repiten como etiqueta.
    ...SENALES.map((k) => f[k] && { k, t: ROTULOS_SENALES[k][f[k]], quitar: { [k]: '' }, rapida: RAPIDAS.includes(k) }),
  ].filter(Boolean)

  const [panel, setPanel] = useState(false)
  const numero = params.get('numero') || ''
  const sector = params.get('sector') || ''
  const tema = params.get('tema') || ''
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
  // Al aplicar los filtros: con el panel ya cerrado, los resultados a la vista.
  // Antes de que se cierre, la posición sería la de más abajo.
  const irAResultados = useRef(false)
  useEffect(() => {
    if (panel || !irAResultados.current) return
    irAResultados.current = false
    arribaTabla.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [panel])
  const irPagina = (p) => {
    cambiar({ p: p > 1 ? String(p) : '' }, { mantenerPagina: true })
    arribaTabla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  // Sin sentido explícito, tocar la misma columna lo invierte (escritorio); el
  // menú del teléfono lo dice siempre.
  const ordenarPor = (campo, sentido) => {
    const dir = sentido || (f.orden === campo ? (f.dir === 'desc' ? 'asc' : 'desc') : 'desc')
    cambiar({ orden: campo === 'valor' ? '' : campo, dir: dir === 'desc' ? '' : 'asc' })
  }

  const angosta = useEsMovil('(max-width: 1023px)')

  return (
    <div className="space-y-5">
      <div>
        <PageHeader title="Investigar" compacto />
        <p className="m-0 -mt-2 text-cuerpo text-textSecondary max-w-3xl leading-snug">
          Escribe como lo dirías, por ejemplo «vías en Nariño de más de 1.000 millones», o pega un número de proceso.
          La frase se vuelve filtros que puedes quitar, y la búsqueda también revisa los documentos anexos y la prensa.
        </p>
      </div>

      {/* Caja de búsqueda */}
      <form
        onSubmit={(e) => { e.preventDefault(); buscar(borrador) }}
        className="flex items-center gap-2 rounded-full bg-bg p-1.5 pl-4 shadow-[0_6px_20px_-8px_rgb(0_0_0/0.28)] ring-2 ring-primary/80 focus-within:ring-primary"
        role="search"
      >
        <label htmlFor="investigar-q" className="sr-only">Qué buscar</label>
        <Icon name="lupa" className="h-5 w-5 shrink-0 text-primary" strokeWidth={2.2} />
        <input
          id="investigar-q"
          type="search"
          value={borrador}
          onChange={(e) => setBorrador(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-2 text-lectura focus:outline-none"
        />
        <button
          type="submit"
          disabled={interpretando}
          className="shrink-0 rounded-full bg-primary px-5 py-2.5 text-cuerpo font-bold text-bg disabled:opacity-60"
        >
          {interpretando ? 'Interpretando…' : 'Buscar'}
        </button>
      </form>
      {aviso && <p className="-mt-3 text-nota text-textSecondary">{aviso}</p>}

      {numero ? (
        <>
          <div className="-mt-1 flex flex-wrap items-center gap-2">
            {lugar && (
              <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-nota font-semibold text-primary">
                {lugar} primero
              </span>
            )}
            <button
              type="button"
              onClick={() => cambiar({ numero: '' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-nota font-semibold text-primary hover:bg-primary/20"
              aria-label={`Quitar el número ${numero} y volver a la tabla`}
            >
              N.º {numero} <span aria-hidden="true">×</span>
            </button>
          </div>
          <ResultadosPorNumero numero={numero} geo={geo} abierto={abierto} abrir={abrir} />
        </>
      ) : (<>
      {/* Filtros aplicados */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {lugar && (
          <span className="inline-flex items-center gap-1 rounded-md bg-textPrimary px-2.5 py-1 text-nota font-bold text-bg">
            <Icon name="lugar" className="h-3.5 w-3.5" strokeWidth={2.2} />{lugar}
          </span>
        )}
        {etiquetas.filter((e) => !e.rapida).map((e) => (
          <button
            key={e.k}
            type="button"
            onClick={() => cambiar(e.quitar)}
            className="inline-flex items-center gap-2 rounded-md bg-muted px-2.5 py-1 text-left text-nota font-semibold text-textPrimary ring-1 ring-border hover:ring-textPrimary/40"
            aria-label={`Quitar filtro: ${e.t}`}
          >
            {e.t} <span aria-hidden="true" className="text-cuerpo leading-none text-textSecondary">×</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPanel((v) => !v)}
          aria-expanded={panel}
          className="inline-flex items-center gap-1 py-1 text-nota font-bold text-primary sm:px-1"
        >
          <Icon name="ajustes" className="h-4 w-4" strokeWidth={2} />{panel ? 'Cerrar' : 'Filtros'}
        </button>
      </div>

      <div className="-mx-1.5 grid grid-cols-5 gap-0.5 sm:mx-0 sm:flex sm:flex-wrap sm:gap-2.5" role="group" aria-label="Filtros rápidos">
        {FILA_RAPIDA.map(([k, v]) => {
          const puesto = f[k] === v
          const a = ASPECTO[v]
          return (
            <button
              key={v}
              type="button"
              aria-pressed={puesto}
              // El plazo se mira hoy, no por el año de firma: con «Firmados en
              // 2026» puesto, faltarían los vencidos firmados antes.
              onClick={() => cambiar({ [k]: puesto ? '' : v, ...(k === 'plazo' && !puesto && f.porDefecto && { periodo: 'todo' }) })}
              className={`group flex min-w-0 flex-col items-center gap-1.5 text-center text-[11.5px] leading-tight tracking-[-0.02em] sm:flex-row sm:tracking-normal sm:rounded-full sm:py-1 sm:pl-1 sm:pr-4 sm:text-left sm:text-cuerpo sm:ring-1 ${
                puesto ? `font-bold ${a.texto} sm:ring-2 ${a.aro}` : 'font-semibold text-textPrimary ring-border sm:hover:ring-textPrimary/40'
              }`}
            >
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full transition-colors sm:h-8 sm:w-8 ${puesto ? a.lleno : a.suave}`}>
                <Icon name={a.icono} className="h-[22px] w-[22px] sm:h-4 sm:w-4" strokeWidth={1.9} />
              </span>
              {ROTULOS_SENALES[k][v]}
            </button>
          )
        })}
      </div>

      {f.fuente === '1' && f.plazo === 'vencido' && (
        <p className="-mt-2 text-nota text-textSecondary max-w-3xl">
          En SECOP I casi todo sale vencido: no reporta pagos y muchas entidades nunca cerraron el registro. No es prueba de retraso.
        </p>
      )}

      {panel && (
        <PanelFiltros
          f={f}
          cambiar={cambiar}
          // Aplicar cierra el panel y deja a la vista los resultados.
          cerrar={() => {
            irAResultados.current = true
            setPanel(false)
          }}
        />
      )}

      {noAplica.length > 0 && (
        <p className="text-nota text-warning font-semibold">
          SECOP I no tiene equivalente para el filtro de {noAplica.join(' y ')}: la tabla no lo aplica.
        </p>
      )}

      {/* Resumen y controles */}
      <div ref={arribaTabla} className="scroll-mt-20 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-t border-border pt-4">
        <p className="m-0 text-lectura">
          {total.isLoading ? (
            <span className="text-textSecondary">
              Contando…{f.q && !geo.city && (f.desde
                ? ' Con texto puede tardar unos 20 segundos; la tabla no espera al conteo.'
                : ' Con texto en todos los años puede tardar más de un minuto; la tabla no espera al conteo.')}
            </span>
          ) : total.isError ? (
            <span className="text-textSecondary">No se pudo contar.</span>
          ) : (
            <>
              <b className="font-display text-[1.9rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-primary">{totalN.toLocaleString('es-CO')}</b>{' '}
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
            opciones={[['tabla', angosta ? 'Lista' : 'Tabla', 'lista'], ['grafica', 'Gráfica', 'rankings']]}
            onChange={(v) => cambiar({ vista: v === 'tabla' ? '' : v }, { mantenerPagina: true })}
            etiqueta="Vista"
          />
          <a
            href={enlaceCsv(f, geo)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-1.5 py-1.5 text-nota font-bold text-primary"
            title="Descarga directa desde datos.gov.co, con estos mismos filtros (hasta 50.000 filas)"
          >
            <Icon name="descarga" className="h-4 w-4" strokeWidth={2} /> CSV
          </a>
          {angosta && vista === 'tabla' && (
            <Selector
              id="inv-orden"
              etiqueta="Ordenar"
              value={`${f.orden}-${f.dir}`}
              onChange={(v) => ordenarPor(...v.split('-'))}
              opciones={[['valor-desc', 'Mayor valor'], ['valor-asc', 'Menor valor'], ['fecha-desc', 'Más recientes'], ['fecha-asc', 'Más antiguos']]}
            />
          )}
        </div>
      </div>

      {vista === 'tabla' ? (
        <>
          <TablaPrincipal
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
          fijas={fijas}
          alcance={[lugar || 'Todo el país', ...etiquetas.map((e) => e.t), !f.desde && !f.hasta && 'Todos los años'].filter(Boolean)}
          conTexto={Boolean(f.q)}
          agrupar={agrupar}
          medida={medida}
          onAgrupar={(v) => cambiar({ agrupar: v }, { mantenerPagina: true })}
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

      {(f.q || sector || tema) && (
        <MasDeLaBusqueda
          f={f}
          sector={sector}
          tema={tema}
          geo={geo}
          lugar={lugar}
          totalN={totalN}
          vistos={new Set(filas.map((r) => r.id))}
          abierto={abierto}
          abrir={abrir}
        />
      )}
      </>)}

      <Methodology>
        La tabla consulta en vivo los datos abiertos de SECOP en datos.gov.co, una fuente a la vez:{' '}
        <strong>SECOP II</strong> (2015 en adelante) por defecto, y <strong>SECOP I</strong> en su pestaña. Así el
        total, el orden y las páginas son exactos. Arranca con los contratos <strong>firmados este año</strong> para
        que cargue rápido; quita esa etiqueta para ver todo el historial (tarda más). Al buscar una frase sin fecha, se
        busca en <strong>todos los años</strong>.
        <br />
        <br />
        La caja de búsqueda entiende frases: una IA convierte «obras en Soledad de más de 500 millones» en filtros
        (tipo, lugar, valor), que aparecen como etiquetas que se pueden quitar. Lo que queda de texto se busca en el
        objeto del contrato. La IA nunca decide qué contrato mostrar, solo cómo filtrar.
        <br />
        <br />
        Con texto, debajo de la tabla se suma lo que ella no alcanza a ver: los contratos cuyos{' '}
        <strong>documentos anexos</strong> nombran lo buscado (SECOP II, desde 2021), y si la frase exacta encontró
        menos de cinco, los que tienen todas sus palabras aunque no juntas y los que nombra la prensa. También lo
        adjudicado que todavía no tiene contrato y las noticias sobre el tema. Un <strong>número de proceso o de
        contrato</strong> se busca en SECOP II, SECOP I y los procesos, sin los filtros de la tabla.
        <br />
        <br />
        <strong>Filtros que son una regla:</strong> «Personas» son los contratistas con cédula u otro documento
        personal, sin los que nombran una figura jurídica (S.A., consorcio, fundación…) aunque estén registrados con
        una cédula; «Empresas» es todo lo demás.
        «Plazo vencido» usa la misma definición de Alertas, y «Termina en 30 días», la fecha de fin registrada.
        «Con prórroga» dice si hubo alguna, no cuántos días suma. «Sin competencia» son las modalidades de contratación
        directa, sin los créditos con bancos; en SECOP I no incluye el régimen especial, que mezcla ambos casos. En «Nivel de la entidad», las corporaciones
        autónomas no están en ninguno de los dos grupos.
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
    <div role="group" aria-label={etiqueta} className="inline-flex rounded-lg bg-textPrimary/[0.07] p-[3px]">
      {opciones.map(([v, l, icono]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={valor === v}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-nota transition-colors ${
            valor === v ? 'bg-bg font-bold text-textPrimary shadow-[0_1px_3px_rgb(0_0_0/0.22)]' : 'font-semibold text-textSecondary hover:text-textPrimary'
          }`}
        >
          {icono && <Icon name={icono} className={`h-3.5 w-3.5 ${valor === v ? 'text-primary' : ''}`} strokeWidth={2.2} />}{l}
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

function PanelFiltros({ f, cambiar, cerrar }) {
  const [entidad, setEntidad] = useState(f.entidad)
  const [contratista, setContratista] = useState(f.contratista)
  const [vMin, setVMin] = useState(f.valorMin ? String(Number(f.valorMin) / 1e6) : '')
  const [vMax, setVMax] = useState(f.valorMax ? String(Number(f.valorMax) / 1e6) : '')
  const campo = 'w-full rounded-lg bg-bg px-3 py-2 text-cuerpo ring-1 ring-border focus:ring-2 focus:ring-primary focus:outline-none'
  const rotulo = 'block text-nota text-textSecondary mb-1'
  const aplicarTexto = () => cambiar({
    entidad: entidad.trim(),
    contratista: contratista.trim(),
    valorMin: vMin ? String(Math.round(Number(vMin) * 1e6)) : '',
    valorMax: vMax ? String(Math.round(Number(vMax) * 1e6)) : '',
  })
  return (
    <form
      className="rounded-xl bg-bg p-5 shadow-[0_0_0_1px_rgb(var(--c-border)/0.8),5px_6px_16px_-6px_rgb(0_0_0/0.18)]"
      onSubmit={(e) => { e.preventDefault(); aplicarTexto(); cerrar() }}
    >
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-3">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-3 flex items-center gap-2.5 p-0 text-cuerpo font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-warning/15 text-warning"><Icon name="documento" className="h-4 w-4" /></span>El contrato
          </legend>
          <div className="space-y-3">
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
<label className="block"><span className={rotulo}>Qué se compra</span>
          <select className={campo} value={f.segmento} onChange={(e) => cambiar({ segmento: e.target.value })}>
            <option value="">Todas las categorías</option>
            {f.segmento && !SEGMENTOS[f.segmento] && <option value={f.segmento}>Categoría UNSPSC {f.segmento}</option>}
            {CATEGORIAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
          </div>
        </fieldset>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-3 flex items-center gap-2.5 p-0 text-cuerpo font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/15 text-primary"><Icon name="edificio" className="h-4 w-4" /></span>Quién contrata y quién recibe
          </legend>
          <div className="space-y-3">
<label className="block"><span className={rotulo}>Entidad (contiene)</span>
          <input className={campo} value={entidad} onChange={(e) => setEntidad(e.target.value)} placeholder="ICBF, Gobernación…" />
        </label>
<label className="block"><span className={rotulo}>Nivel de la entidad</span>
          <select className={campo} value={f.nivel} onChange={(e) => cambiar({ nivel: e.target.value })}>
            <option value="">Todos</option>
            <option value="territorial">Territorial (alcaldías, gobernaciones…)</option>
            <option value="nacional">Nacional (ministerios, INVÍAS…)</option>
          </select>
        </label>
<label className="block"><span className={rotulo}>Contratista o NIT</span>
          <input className={campo} value={contratista} onChange={(e) => setContratista(e.target.value)} placeholder="Nombre o documento" />
        </label>
          </div>
        </fieldset>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-3 flex items-center gap-2.5 p-0 text-cuerpo font-bold">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-success/15 text-success"><Icon name="billete" className="h-4 w-4" /></span>Cuándo y cuánto
          </legend>
          <div className="space-y-3">
<div className="grid grid-cols-2 gap-2">
<label className="block"><span className={rotulo}>Firmado desde</span>
            <input type="date" className={campo} value={f.porDefecto ? '' : f.desde} onChange={(e) => cambiar({ desde: e.target.value, periodo: e.target.value ? '' : 'todo' })} />
          </label>
<label className="block"><span className={rotulo}>Hasta</span>
            <input type="date" className={campo} value={f.hasta} onChange={(e) => cambiar({ hasta: e.target.value })} />
          </label>
</div>
<label className="block"><span className={rotulo}>Prórrogas</span>
          <select className={campo} value={f.prorroga} onChange={(e) => cambiar({ prorroga: e.target.value })}>
            <option value="">Con o sin prórroga</option>
            <option value="si">Con prórroga</option>
          </select>
        </label>
<div className="grid grid-cols-2 gap-2">
<label className="block"><span className={rotulo}>Valor mín. (millones)</span>
            <input inputMode="numeric" className={campo} value={vMin} onChange={(e) => setVMin(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
<label className="block"><span className={rotulo}>Máx. (millones)</span>
            <input inputMode="numeric" className={campo} value={vMax} onChange={(e) => setVMax(e.target.value.replace(/[^\d.]/g, ''))} />
          </label>
</div>
          </div>
        </fieldset>
      </div>
      <button type="submit" className="mt-5 min-h-[42px] w-full rounded-full bg-primary px-8 text-cuerpo font-bold text-bg sm:w-auto">
        Aplicar
      </button>
    </form>
  )
}

function TablaPrincipal({ filas, cargando, error, reintentar, actualizando, f, ordenarPor, abierto, abrir, desde }) {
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
    <div className={`transition-opacity lg:overflow-hidden lg:rounded-xl lg:shadow-[0_0_0_1px_rgb(var(--c-border)/0.8),5px_6px_16px_-6px_rgb(0_0_0/0.18)] ${actualizando ? 'opacity-50' : ''}`}>
      <TablaContratos filas={filas} f={f} ordenarPor={ordenarPor} abierto={abierto} abrir={abrir} desde={desde} />
    </div>
  )
}

function Grafica({ q, fijas, alcance, conTexto, agrupar, medida, onAgrupar, onMedida, onElegir }) {
  const tiempo = AGRUPACIONES[agrupar].tiempo
  const datos = q.data ?? []
  const max = Math.max(1, ...datos.map((d) => d.m))
  // Con muchas barras la separación se comía el ancho y no se veía ninguna.
  const separacion = datos.length > 100 ? 'gap-0' : datos.length > 40 ? 'gap-px' : 'gap-[3px]'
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
      <p className="m-0 mb-3 text-nota text-textSecondary">
        Graficando lo filtrado: <b className="font-semibold text-textPrimary">{alcance.join(' · ')}</b>
      </p>
      <FraseControl>
        <Selector id="inv-medida" etiqueta="Medida" value={medida} onChange={onMedida}
          opciones={[['valor', 'Valor contratado'], ['contratos', 'Número de contratos']]} />
        <Selector id="inv-agrupar" etiqueta="Agrupar" value={agrupar} onChange={onAgrupar}
          opciones={Object.entries(AGRUPACIONES).filter(([k]) => !fijas.includes(k)).map(([k, a]) => [k, a.label])} />
      </FraseControl>

      {q.isLoading ? (
        <div className="mt-6 h-56 rounded-lg bg-border/50 animate-pulse" />
      ) : q.isError ? (
        <p className="mt-6 text-cuerpo text-textSecondary">
          No se pudo consultar.{' '}
          <button type="button" onClick={() => q.refetch()} className="font-semibold text-primary enlace-sutil">Reintentar</button>
        </p>
      ) : !datos.length ? (
        <p className="mt-6 text-cuerpo text-textSecondary">{conTexto
          ? 'Ningún contrato dice eso en su objeto, así que no hay qué graficar. Los que aparecen abajo salen de otras fuentes y la gráfica no los cuenta.'
          : 'Sin datos para graficar con estos filtros.'}</p>
      ) : tiempo ? (
        <div className="mt-6">
          <div className={`flex h-56 items-end ${separacion}`} role="list">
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
          <div className={`mt-1 flex ${separacion} text-micro text-textSecondary`}>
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
            Máximo: <b className="text-textPrimary">{fmt(max)}</b>. Toca una barra para ver esos contratos.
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
          <li className="text-nota text-textSecondary">Los 12 primeros. Toca uno para ver sus contratos.</li>
        </ol>
      )}
    </div>
  )
}

