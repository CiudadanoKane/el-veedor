import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { TONO } from '../../lib/tonos'
import { CASOS, FECHA_CASOS } from '../../lib/casosAprende'

const BOTON = 'inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-cuerpo font-semibold text-bg hover:bg-primary/90'
const CLAVE = 'veedor-aprende-casos'

const leerHechos = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || [] } catch { return [] }
}

// Primero se decide y después se explica: cinco contratos reales, uno a la vez.
export function Casos() {
  const [hechos, setHechos] = useState(leerHechos)
  const [actual, setActual] = useState(0)
  const camino = useRef(null)
  const titulo = useRef(null)
  const movido = useRef(false)

  const resolver = (i) => setHechos((xs) => {
    if (xs.includes(i)) return xs
    const nuevos = [...xs, i]
    try { localStorage.setItem(CLAVE, JSON.stringify(nuevos)) } catch { /* sin almacenamiento: no se recuerda */ }
    return nuevos
  })
  const ir = (i) => { movido.current = true; setActual(i) }

  useEffect(() => {
    if (!movido.current) return
    titulo.current?.focus({ preventScroll: true })
    camino.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [actual])

  const caso = CASOS[actual]
  const t = TONO[caso.tono]
  return (
    <section>
      <nav ref={camino} aria-label="Casos" className="relative mt-4 grid scroll-mt-24 grid-cols-5 py-2">
        <span aria-hidden="true" className="absolute left-[10%] right-[10%] top-[34px] h-[3px] bg-border" />
        {CASOS.map((c, i) => {
          const aqui = i === actual
          const hecho = hechos.includes(i)
          const tc = TONO[c.tono]
          return (
            <button
              key={c.nombre}
              type="button"
              aria-current={aqui ? 'step' : undefined}
              onClick={() => ir(i)}
              className={`relative flex flex-col items-center gap-2 px-0.5 text-center text-nota leading-tight ${aqui ? 'font-extrabold text-textPrimary' : 'font-semibold text-textSecondary'}`}
            >
              <span className={`grid h-[52px] w-[52px] place-items-center rounded-full border-[3px] transition-transform ${
                aqui ? `${tc.barra} ${tc.filete} scale-110 text-bg` : hecho ? `bg-bg ${tc.filete} ${tc.texto}` : 'border-border bg-bg'
              }`}>
                <Icon name={c.icono} className="h-6 w-6" />
              </span>
              {hecho && (
                <span className="absolute -top-1 left-[calc(50%+13px)] grid h-5 w-5 place-items-center rounded-full bg-success text-bg">
                  <Icon name="visto" className="h-3 w-3" />
                  <span className="sr-only">Resuelto</span>
                </span>
              )}
              {c.nombre}
            </button>
          )
        })}
      </nav>

      <div className={`mt-4 rounded-2xl p-5 md:p-8 ${t.fondo}`}>
        <h2 ref={titulo} tabIndex={-1} className="text-balance font-display text-titulo-2 font-extrabold leading-tight tracking-[-0.02em] outline-none">
          {caso.titulo}
        </h2>
        <Caso key={actual} caso={caso} t={t} alResolver={() => resolver(actual)} siguiente={actual < CASOS.length - 1 ? () => ir(actual + 1) : null} />
      </div>
      <p className="mt-3 text-nota text-textSecondary">
        Contratos y cifras de SECOP II, consultados el {FECHA_CASOS}. Pueden haber cambiado.
      </p>
    </section>
  )
}

function Caso({ caso, t, alResolver, siguiente }) {
  const [ronda, setRonda] = useState(0)
  const [tocado, setTocado] = useState(null)
  const [elegida, setElegida] = useState(null)
  const respuesta = useRef(null)

  const r = caso.rondas?.[ronda]
  const acerto = r ? tocado === r.clave : elegida != null
  const ultima = !r || ronda === caso.rondas.length - 1

  // La respuesta puede quedar bajo el borde: se acerca lo justo.
  useEffect(() => {
    if (tocado || elegida != null) respuesta.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [tocado, elegida])

  const tocar = (k) => {
    setTocado(k)
    if (k === r.clave && ultima) alResolver()
  }
  const elegir = (i) => { setElegida(i); alResolver() }
  const rotulo = caso.datos.find(([k]) => k === tocado)?.[1]

  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-9">
      <div className="rounded-xl bg-bg p-4 shadow-lg sm:p-5">
        <p className="text-titulo-3 font-bold leading-snug">{caso.objeto}</p>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {caso.datos.map(([k, nombre, valor, ancho]) => {
            const clases = `block min-h-11 w-full rounded-lg border-2 p-2 text-left ${ancho ? 'col-span-2' : ''}`
            const dentro = (
              <>
                <span className="block text-nota font-semibold text-textSecondary">{nombre}</span>
                <span className="block text-cuerpo font-extrabold leading-snug">{valor}</span>
              </>
            )
            if (!r) return <div key={k} className={`${clases} border-transparent`}>{dentro}</div>
            const color = tocado !== k
              ? 'border-dashed border-border enabled:hover:border-textSecondary'
              : acerto ? 'border-success bg-success/10' : 'border-warning bg-warning/10'
            return (
              <button key={k} type="button" disabled={acerto} onClick={() => tocar(k)} className={`${clases} ${color}`}>
                {dentro}
              </button>
            )
          })}
        </div>
        {caso.dibujo && <Dibujo d={caso.dibujo} t={t} />}
      </div>

      <div>
        {r && caso.rondas.length > 1 && (
          <p className={`mb-1 text-nota font-bold ${t.texto}`}>{ronda + 1} de {caso.rondas.length} · toca la respuesta en la ficha</p>
        )}
        <p className="text-titulo-3 font-extrabold leading-snug">{r ? r.pregunta : caso.pregunta}</p>

        {!r && (
          <div className="mt-3.5 grid gap-2.5">
            {caso.opciones.map((o, i) => {
              const abierto = elegida == null
              const estado = abierto ? 'libre' : o.correcta ? 'si' : i === elegida ? 'no' : 'resto'
              return (
                <button
                  key={o.texto}
                  type="button"
                  disabled={!abierto}
                  onClick={() => elegir(i)}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 bg-bg px-3.5 py-3 text-left text-cuerpo font-semibold leading-snug ${
                    { libre: 'border-border hover:border-textSecondary', si: 'border-success', no: 'border-warning', resto: 'border-border opacity-55' }[estado]
                  }`}
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-nota font-extrabold ${
                    { si: 'bg-success text-bg', no: 'bg-warning text-bg' }[estado] || 'bg-muted'
                  }`}>
                    {estado === 'si' ? <Icon name="visto" className="h-3.5 w-3.5" /> : estado === 'no' ? '×' : 'ABC'[i]}
                  </span>
                  {o.texto}
                </button>
              )
            })}
          </div>
        )}

        <div ref={respuesta} role="status" className="mt-4 scroll-mb-24 space-y-3 text-cuerpo leading-relaxed">
          {r && tocado && !acerto && (
            <p className="font-semibold">{caso.pistas?.[tocado] || `Eso es «${rotulo.toLowerCase()}». Prueba con otro dato.`}</p>
          )}
          {acerto && (
            <>
              {r ? <p>{r.bien}</p> : <p className="text-titulo-3 font-extrabold leading-snug">{caso.opciones[elegida].respuesta}</p>}
              {!ultima && (
                <button type="button" className={BOTON} onClick={() => { setTocado(null); setRonda(ronda + 1) }}>Seguir</button>
              )}
              {ultima && (
                <>
                  {caso.cierre && <p className="text-titulo-3 font-extrabold leading-snug">{caso.cierre}</p>}
                  {caso.cita && (
                    <blockquote className={`border-l-4 py-1 pl-3.5 font-semibold ${t.filete}`}>
                      «{caso.cita.texto}»
                      <span className="block text-nota font-normal text-textSecondary">{caso.cita.nota}</span>
                    </blockquote>
                  )}
                  {caso.explica && <p>{caso.explica}</p>}
                  <p className={`rounded-xl px-4 py-3.5 font-bold leading-snug text-bg ${t.barra}`}>{caso.idea}</p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                    {siguiente
                      ? <button type="button" className={BOTON} onClick={siguiente}>Siguiente caso</button>
                      : <button type="button" className={BOTON} onClick={() => document.getElementById('preguntar')?.scrollIntoView({ behavior: 'smooth' })}>Ahora, pregunta tú</button>}
                    <Link to={`/investigar?numero=${caso.id}`} className="toque font-semibold text-primary enlace-visible">Ver el contrato →</Link>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Dibujo({ d, t }) {
  return (
    <div className="mt-4 border-t border-border pt-4">
      {d.tipo === 'plazo' ? (
        <>
          <div className="flex h-6 overflow-hidden rounded-md text-micro font-extrabold text-bg">
            <span className="grid place-items-center bg-primary" style={{ width: `${d.corte}%` }}>Plazo</span>
            <span className="grid flex-1 place-items-center bg-danger">{d.tramo}</span>
          </div>
          <div className="relative mt-1.5 flex justify-between text-nota text-textSecondary">
            <span>{d.marcas[0]}</span>
            <span className="absolute" style={{ left: `${d.corte}%` }}>{d.marcas[1]}</span>
            <span>{d.marcas[2]}</span>
          </div>
        </>
      ) : (
        <div className="grid gap-2.5">
          {[['Al adjudicarlo', d.antes, d.proporcion, 'bg-textSecondary'], ['Hoy', d.hoy, 100, t.barra]].map(([nombre, valor, ancho, color]) => (
            <div key={nombre}>
              <span className="mb-1 block text-nota font-semibold text-textSecondary">{nombre}</span>
              <span className={`flex h-8 items-center whitespace-nowrap rounded-md px-2.5 text-nota font-extrabold text-bg ${color}`} style={{ width: `${ancho}%` }}>{valor}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
