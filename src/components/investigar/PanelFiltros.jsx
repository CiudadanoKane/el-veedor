import { Fragment, useEffect, useRef, useState } from 'react'
import { useFilters } from '../../context/FiltersContext'
import { useDepartamentos, useCiudades } from '../../hooks/useGeoOptions'
import { nombreCiudad } from '../../lib/nombreLugar'
import { useEsMovil } from '../../hooks/useEsMovil'
import { MODALIDADES, TIPOS_CONTRATO, ESTADOS_CONTRATO, etiquetaModalidad, etiquetaTipo, etiquetaEstado } from '../../lib/catalogos'
import { SEGMENTOS } from '../../lib/unspsc'
import { formatCOPCorto } from '../../lib/formatters'
import { leerMillones, escribirMillones } from '../../lib/interpretacion'
import { Icon } from '../ui/Icon'

// La ventana de filtros: cada grupo es una pregunta y lo más usado se toca, en
// vez de una hoja de casillas y listas desplegables. En el teléfono sube desde
// abajo, con el botón siempre a la vista; en pantalla ancha va en la página.
// Lo que se toca filtra enseguida; lo que se escribe, al aplicar.

const ANIO = new Date().getFullYear()
const CATEGORIAS = Object.entries(SEGMENTOS).sort((a, b) => a[1].localeCompare(b[1], 'es'))

const TIPOS = [
  ['Obra', 'casco'], ['Prestación de servicios', 'persona', 'Servicios'], ['Suministros', 'caja'],
  ['Compraventa', 'billete'], ['Consultoría', 'documento'], ['Interventoría', 'lupa'],
]
const MODALIDADES_A_MANO = ['Contratación directa', 'Licitación pública', 'Licitación pública Obra Publica', 'Mínima cuantía', 'Contratación régimen especial']
const ESTADOS_A_MANO = { 2: ['En ejecución', 'Modificado', 'Suspendido', 'terminado', 'Cerrado'], 1: ['Celebrado (SECOP I)', 'terminado'] }
const ROTULO_ESTADO_1 = { 'Celebrado (SECOP I)': 'Celebrado', terminado: 'Terminado o liquidado' }
const VALORES = [[1e8, '100 millones'], [1e9, '1.000 millones'], [1e10, '10.000 millones']]

const TONOS = {
  primary: 'bg-primary/10 text-primary', warning: 'bg-warning/10 text-warning',
  success: 'bg-success/10 text-success', danger: 'bg-danger/10 text-danger',
}
function Pregunta({ titulo, icono, tono = 'primary', className = '', children }) {
  return (
    <fieldset className={`m-0 min-w-0 border-0 p-0 ${className}`}>
      <legend className="mb-3 flex items-center gap-2.5 p-0 font-display text-lectura font-bold">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONOS[tono]}`}><Icon name={icono} className="h-4 w-4" strokeWidth={2} /></span>
        {titulo}
      </legend>
      {children}
    </fieldset>
  )
}

const puestoSi = (p) => (p ? 'bg-primary/10 font-bold text-primary ring-2 ring-primary' : 'bg-bg font-semibold text-textPrimary ring-1 ring-border hover:ring-textPrimary/40')
function Opcion({ puesta, onClick, children }) {
  return (
    <button type="button" aria-pressed={puesta} onClick={onClick} className={`min-h-[40px] rounded-xl px-3.5 py-2 text-cuerpo leading-tight ${puestoSi(puesta)}`}>
      {children}
    </button>
  )
}
const Opciones = ({ children }) => <div className="flex flex-wrap gap-2">{children}</div>

const CAMPO = 'w-full min-w-0 rounded-xl bg-bg px-3.5 py-2.5 text-lectura ring-1 ring-border focus:ring-2 focus:ring-primary focus:outline-none'
// Lo menos usado de cada grupo, en una lista al final de las opciones.
function Otras({ rotulo, valor, opciones, onChange }) {
  const puesta = opciones.some(([v]) => v === valor)
  return (
    <select aria-label={rotulo} value={puesta ? valor : ''} onChange={(e) => onChange(e.target.value)}
      className={`min-h-[40px] min-w-0 max-w-full cursor-pointer rounded-xl py-2 pl-3.5 pr-8 text-cuerpo focus:outline-none focus:ring-2 focus:ring-primary ${puestoSi(puesta)}`}>
      <option value="">{rotulo}</option>
      {opciones.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )
}

const VACIOS = {
  modalidad: '', tipo: '', estado: '', segmento: '', entidad: '', nivel: '', contratista: '', prorroga: '',
  desde: '', hasta: '', periodo: 'todo', valorMin: '', valorMax: '', quien: '', plazo: '', competencia: '',
}

export function PanelFiltros({ f, cambiar, cerrar, aplicar, total }) {
  const { filters } = useFilters()
  const movil = useEsMovil('(max-width: 1023px)')
  const ancha = useEsMovil('(min-width: 1280px)')
  const departamentos = useDepartamentos()
  const ciudades = useCiudades(filters.department)
  const [entidad, setEntidad] = useState(f.entidad)
  const [contratista, setContratista] = useState(f.contratista)
  const [vMin, setVMin] = useState(escribirMillones(f.valorMin))
  const [vMax, setVMax] = useState(escribirMillones(f.valorMax))
  // Si el filtro cambia por fuera (una opción de aquí mismo, «Quitar todos»).
  useEffect(() => setEntidad(f.entidad), [f.entidad])
  useEffect(() => setContratista(f.contratista), [f.contratista])
  useEffect(() => setVMin(escribirMillones(f.valorMin)), [f.valorMin])
  useEffect(() => setVMax(escribirMillones(f.valorMax)), [f.valorMax])

  const pesos = (t) => { const m = leerMillones(t); return m ? String(Math.round(m * 1e6)) : '' }
  const escrito = { entidad: entidad.trim(), contratista: contratista.trim(), valorMin: pesos(vMin), valorMax: pesos(vMax) }
  const sinAplicar = Object.keys(escrito).some((k) => escrito[k] !== f[k])
  const alternar = (k, v) => cambiar({ [k]: f[k] === v ? '' : v })
  const estado = f.estados.length === 1 ? f.estados[0] : ''

  // ¿Qué período está puesto? El año en curso no lleva fecha de fin.
  const anio = f.porDefecto ? ANIO
    : [ANIO, ANIO - 1, ANIO - 2].find((a) => f.desde === `${a}-01-01` && (f.hasta === `${a}-12-31` || (a === ANIO && !f.hasta)))
  const [fechas, setFechas] = useState(!!(f.desde || f.hasta) && !anio)
  const ponerAnio = (a) => {
    setFechas(false)
    cambiar(a === ANIO ? { desde: '', hasta: '', periodo: '' } : { desde: `${a}-01-01`, hasta: `${a}-12-31`, periodo: '' })
  }

  const masPuestos = [f.segmento, f.nivel, f.prorroga].filter(Boolean).length
  const [mas, setMas] = useState(masPuestos > 0)
  const hay = f.porDefecto || f.desde || f.hasta || f.estados.length || Object.keys(VACIOS).some((k) => k !== 'periodo' && f[k])

  const preguntas = {
    donde: (
      <Pregunta titulo="¿Dónde?" icono="lugar">
        <div className="space-y-2.5">
          <label className="block text-nota text-textSecondary">Departamento
            <select className={`${CAMPO} mt-1 text-cuerpo text-textPrimary`} value={filters.department} disabled={departamentos.isLoading}
              onChange={(e) => cambiar({ departamento: e.target.value, ciudad: '' })}>
              <option value="">{departamentos.isLoading ? 'Cargando…' : 'Todo el país'}</option>
              {(departamentos.data || []).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          {filters.department && (
            <label className="block text-nota text-textSecondary">Municipio
              <select className={`${CAMPO} mt-1 text-cuerpo text-textPrimary`} value={filters.city} disabled={ciudades.isLoading}
                onChange={(e) => cambiar({ ciudad: e.target.value })}>
                <option value="">{ciudades.isLoading ? 'Cargando…' : 'Todo el departamento'}</option>
                {(ciudades.data || []).map((c) => <option key={c} value={c}>{nombreCiudad(c, filters.department)}</option>)}
              </select>
            </label>
          )}
        </div>
      </Pregunta>
    ),
    cuando: (
      <Pregunta titulo="¿Cuándo se firmó?" icono="calendario" tono="success">
        <Opciones>
          {[ANIO, ANIO - 1, ANIO - 2].map((a) => <Opcion key={a} puesta={anio === a && !fechas} onClick={() => ponerAnio(a)}>{a}</Opcion>)}
          <Opcion puesta={!f.desde && !f.hasta && !fechas} onClick={() => { setFechas(false); cambiar({ desde: '', hasta: '', periodo: 'todo' }) }}>Todos los años</Opcion>
          <Opcion puesta={fechas} onClick={() => setFechas(true)}>Otras fechas</Opcion>
        </Opciones>
        {fechas && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <label className="min-w-0 text-nota text-textSecondary">Desde
              <input type="date" className={`${CAMPO} mt-1 text-cuerpo text-textPrimary`} value={f.porDefecto ? '' : f.desde} onChange={(e) => cambiar({ desde: e.target.value, periodo: e.target.value ? '' : 'todo' })} />
            </label>
            <label className="min-w-0 text-nota text-textSecondary">Hasta
              <input type="date" className={`${CAMPO} mt-1 text-cuerpo text-textPrimary`} value={f.hasta} onChange={(e) => cambiar({ hasta: e.target.value, ...(!e.target.value && !f.desde && { periodo: 'todo' }) })} />
            </label>
          </div>
        )}
      </Pregunta>
    ),
    tipo: (
      <Pregunta titulo="¿Qué tipo de contrato?" icono="categorias" tono="warning">
        <div className="grid grid-cols-3 gap-2">
          {TIPOS.map(([v, icono, corto]) => (
            <button key={v} type="button" aria-pressed={f.tipo === v} onClick={() => alternar('tipo', v)}
              className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-3 text-center text-nota leading-tight ${puestoSi(f.tipo === v)}`}>
              <Icon name={icono} className={`h-6 w-6 ${f.tipo === v ? '' : 'text-primary'}`} strokeWidth={1.7} />{corto || etiquetaTipo(v)}
            </button>
          ))}
        </div>
        <div className="mt-2">
          <Otras rotulo="Otro tipo…" valor={f.tipo} onChange={(v) => cambiar({ tipo: v })}
            opciones={TIPOS_CONTRATO.filter((t) => !TIPOS.some(([x]) => x === t)).map((t) => [t, etiquetaTipo(t)])} />
        </div>
      </Pregunta>
    ),
    cuanto: (
      <Pregunta titulo="¿De cuánto?" icono="billete">
        <div className="grid grid-cols-3 gap-2">
          {VALORES.map(([n, l]) => {
            const puesta = f.valorMin === String(n) && !f.valorMax
            const [cifra, unidad] = l.split(' ')
            return (
              <button key={n} type="button" aria-pressed={puesta} onClick={() => cambiar({ valorMin: puesta ? '' : String(n), valorMax: '' })}
                className={`min-w-0 rounded-xl px-1 py-2.5 text-center text-nota leading-tight ${puestoSi(puesta)}`}>
                Más de <b className="block font-display text-lectura font-extrabold tabular-nums">{'$'}{cifra}</b> {unidad}
              </button>
            )
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[['Desde', vMin, setVMin], ['Hasta', vMax, setVMax]].map(([l, v, set]) => (
            <label key={l} className="min-w-0 text-nota text-textSecondary">{l} (en millones)
              <input inputMode="decimal" className={`${CAMPO} mt-1 text-textPrimary`} value={v} onChange={(e) => set(e.target.value.replace(/[^\d.,]/g, ''))} />
              {/* Lo que se entendió, para que no quede duda de los ceros. */}
              {pesos(v) && <span className="mt-1 block font-semibold text-primary">= {formatCOPCorto(Number(pesos(v)))}</span>}
            </label>
          ))}
        </div>
      </Pregunta>
    ),
    quien: (
      <Pregunta titulo="¿Quién contrata y quién recibe?" icono="edificio">
        <div className="space-y-2.5">
          <label className="block text-nota text-textSecondary">La entidad que contrata
            <input className={`${CAMPO} mt-1 text-textPrimary`} value={entidad} onChange={(e) => setEntidad(e.target.value)} placeholder="ICBF, Gobernación…" />
          </label>
          <label className="block text-nota text-textSecondary">El contratista que recibe
            <input className={`${CAMPO} mt-1 text-textPrimary`} value={contratista} onChange={(e) => setContratista(e.target.value)} placeholder="Nombre o NIT" />
          </label>
        </div>
      </Pregunta>
    ),
    como: (
      <Pregunta titulo="¿Cómo se escogió al contratista?" icono="manos" tono="warning">
        <Opciones>
          {MODALIDADES_A_MANO.map((m) => <Opcion key={m} puesta={f.modalidad === m} onClick={() => alternar('modalidad', m)}>{etiquetaModalidad(m)}</Opcion>)}
          <Otras rotulo="Otra forma…" valor={f.modalidad} onChange={(v) => cambiar({ modalidad: v })}
            opciones={MODALIDADES.filter((m) => !MODALIDADES_A_MANO.includes(m)).map((m) => [m, etiquetaModalidad(m)])} />
        </Opciones>
      </Pregunta>
    ),
    estado: (
      <Pregunta titulo="¿En qué va?" icono="reloj" tono="success">
        <Opciones>
          {ESTADOS_A_MANO[f.fuente].map((e) => (
            <Opcion key={e} puesta={estado === e} onClick={() => cambiar({ estado: estado === e ? '' : e })}>{(f.fuente === '1' && ROTULO_ESTADO_1[e]) || etiquetaEstado(e)}</Opcion>
          ))}
          <Otras rotulo="Otro estado…" valor={estado} onChange={(v) => cambiar({ estado: v })}
            opciones={(f.fuente === '1' ? ['Cancelado', 'Borrador'] : ESTADOS_CONTRATO.filter((e) => !ESTADOS_A_MANO[2].includes(e))).map((e) => [e, etiquetaEstado(e)])} />
        </Opciones>
      </Pregunta>
    ),
    mas: (
      <div className="min-w-0">
        <button type="button" onClick={() => setMas((v) => !v)} aria-expanded={mas} className="flex min-h-[40px] items-center gap-2 text-left text-cuerpo font-bold text-primary">
          <Icon name="chevron" className={`h-3.5 w-3.5 transition-transform ${mas ? '-rotate-90' : 'rotate-90'}`} strokeWidth={3} />
          Qué se compra, nivel de la entidad y prórrogas{masPuestos > 0 && ` (${masPuestos})`}
        </button>
        {mas && (
          <div className="mt-3 space-y-3">
            <label className="block text-nota text-textSecondary">Qué se compra
              <select className={`${CAMPO} mt-1 text-cuerpo text-textPrimary`} value={f.segmento} onChange={(e) => cambiar({ segmento: e.target.value })}>
                <option value="">Todas las categorías</option>
                {f.segmento && !SEGMENTOS[f.segmento] && <option value={f.segmento}>Categoría UNSPSC {f.segmento}</option>}
                {CATEGORIAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <Opciones>
              <Opcion puesta={f.nivel === 'territorial'} onClick={() => alternar('nivel', 'territorial')}>Alcaldías y gobernaciones</Opcion>
              <Opcion puesta={f.nivel === 'nacional'} onClick={() => alternar('nivel', 'nacional')}>Entidades nacionales</Opcion>
              <Opcion puesta={f.prorroga === 'si'} onClick={() => alternar('prorroga', 'si')}>Con prórroga</Opcion>
            </Opciones>
          </div>
        )}
      </div>
    ),
  }
  // Columnas sueltas, no cuadrícula: las preguntas miden muy distinto y, alineadas
  // por filas, dejaban huecos. El reparto es fijo para que ninguna salte de
  // columna al abrir «Otras fechas».
  const columnas = movil
    ? [['donde', 'cuando', 'tipo', 'cuanto', 'quien', 'como', 'estado', 'mas']]
    : ancha
      ? [['donde', 'cuando', 'cuanto'], ['tipo', 'quien', 'mas'], ['como', 'estado']]
      : [['donde', 'cuando', 'cuanto', 'quien'], ['tipo', 'como', 'estado', 'mas']]
  const acomodo = (
    <div className="flex items-start gap-x-10">
      {columnas.map((c) => (
        <div key={c[0]} className="min-w-0 flex-1 space-y-8">
          {c.map((k) => <Fragment key={k}>{preguntas[k]}</Fragment>)}
        </div>
      ))}
    </div>
  )

  const cabecera = (
    <div className="flex items-center justify-between gap-3">
      {/* Recibe el foco al abrir: si no, quedaba en «Quitar todos». */}
      <h2 autoFocus={movil} tabIndex={-1} className="m-0 focus:outline-none font-display text-titulo-2 font-extrabold tracking-tight">Filtros</h2>
      <div className="flex items-center gap-3">
        {hay && <button type="button" onClick={() => cambiar(VACIOS)} className="min-h-[40px] text-cuerpo font-semibold text-primary enlace-sutil">Quitar todos</button>}
        <button type="button" onClick={cerrar} aria-label="Cerrar los filtros" className="grid h-10 w-10 place-items-center rounded-full bg-surface text-titulo-2 leading-none text-textPrimary hover:bg-border">×</button>
      </div>
    </div>
  )
  // El botón dice cuántos contratos esperan; si hay algo escrito sin aplicar,
  // esa cuenta aún no lo incluye.
  const boton = (
    <button type="submit" className="min-h-[48px] w-full rounded-full bg-primary px-8 text-lectura font-bold text-bg lg:w-auto">
      {sinAplicar || total == null ? 'Aplicar' : `Ver ${total.toLocaleString('es-CO')} ${total === 1 ? 'contrato' : 'contratos'}`}
    </button>
  )
  const enviar = (e) => {
    e.preventDefault()
    if (sinAplicar) cambiar(escrito)
    aplicar()
  }

  if (movil) return <Hoja cerrar={cerrar} enviar={enviar} cabecera={cabecera} boton={boton}>{acomodo}</Hoja>
  return (
    <form onSubmit={enviar} className="rounded-2xl bg-bg p-6 shadow-[0_0_0_1px_rgb(var(--c-border)/0.8),5px_6px_16px_-6px_rgb(0_0_0/0.18)]">
      <div className="mb-6">{cabecera}</div>
      {acomodo}
      <div className="mt-8 border-t border-border pt-5">{boton}</div>
    </form>
  )
}

// <dialog> nativo: queda encima de todo, atrapa el foco y se cierra con Escape.
function Hoja({ cerrar, enviar, cabecera, boton, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    d.showModal()
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = antes; d.close() }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="Filtros"
      onCancel={(e) => { e.preventDefault(); cerrar() }}
      onClick={(e) => { if (e.target === ref.current) cerrar() }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 h-[92dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-3xl border-0 bg-bg p-0 text-textPrimary backdrop:bg-black/50 sm:mx-auto sm:max-w-2xl"
    >
      <form onSubmit={enviar} className="flex h-full flex-col">
        <div className="shrink-0 border-b border-border px-5 py-3">{cabecera}</div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-6">{children}</div>
        <div className="shrink-0 border-t border-border bg-bg px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">{boton}</div>
      </form>
    </dialog>
  )
}
