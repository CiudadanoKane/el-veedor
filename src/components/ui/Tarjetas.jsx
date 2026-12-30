import { createContext, useContext } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Icon } from './Icon'
import { TONO } from '../../lib/tonos'
import { formatPct, unidadDeBarras } from '../../lib/formatters'
import { useVisto, useContador } from '../../hooks/useVisto'

// Piezas de las tarjetas por preguntas: las usa el Panorama y las páginas que
// siguen su estilo (perfil de entidad, de contratista…). Tarjeta blanca con
// sombra, pregunta arriba, una cifra grande que contesta y lo demás en apoyo.

// Si la tarjeta ya entró en pantalla: lo leen las cifras para contar.
export const VistoCtx = createContext(true)

export const Modulo = ({ pregunta, marca, tono = 'primary', icono, className = '', children, pie }) => {
  const c = TONO[tono]
  const [ref, visto] = useVisto()
  return (
    <div ref={ref} data-tono={tono} data-entrada="" data-visto={visto ? '' : undefined} className={`modulo ${c.fondo} rounded-xl p-5 sm:p-6 flex flex-col ${className}`}>
     <VistoCtx.Provider value={visto}>
      <div className="modulo-cab flex flex-wrap items-center gap-x-3 gap-y-2">
        {icono && (
          <span className={`h-8 w-8 rounded-full grid place-items-center shrink-0 ${c.icono}`} aria-hidden="true">
            <Icon name={icono} className="h-4 w-4" />
          </span>
        )}
        <h2 className="text-cuerpo font-bold text-textPrimary">{pregunta}</h2>
        {marca && (
          <span className="text-nota font-bold text-bg bg-warning rounded-full px-2.5 leading-6">{marca}</span>
        )}
      </div>
      <div className="mt-4 flex-1">{children}</div>
      {pie && <div className="pt-4">{pie}</div>}
     </VistoCtx.Provider>
    </div>
  )
}

// La cifra cuenta desde cero cuando su tarjeta entra en pantalla. El ancho se
// reserva con el texto final (invisible) para que nada salte mientras cuenta.
export const Cifra = ({ children, tono = 'primary', grande }) => {
  const visto = useContext(VistoCtx)
  const texto = useContador(children, visto)
  return (
    <div className={`font-display font-extrabold tracking-[-0.03em] leading-none tabular-nums ${TONO[tono].texto} ${grande ? 'text-[2.5rem] sm:text-[3rem]' : 'text-[2rem] sm:text-[2.25rem]'}`}>
      {typeof children === 'string' ? (
        <span className="inline-grid">
          <span className="invisible col-start-1 row-start-1" aria-hidden="true">{children}</span>
          <span className="col-start-1 row-start-1" aria-label={children}>{visto ? texto : children}</span>
        </span>
      ) : children}
    </div>
  )
}

export const Leyenda = ({ children }) => <p className="text-nota text-textSecondary mt-2 [&_b]:font-bold [&_b]:text-textPrimary [&_b]:whitespace-nowrap">{children}</p>

// Etiqueta sólida, como un estado: fondo pleno y letra clara en negrita. Para
// lo que conviene ver de un golpe (cómo está frente al país).
export const ETIQUETA = {
  primary: 'bg-primary', warning: 'bg-warning', danger: 'bg-danger', success: 'bg-success', gris: 'bg-textSecondary',
}
export const Etiqueta = ({ color = 'primary', children }) => (
  <span className={`inline-block align-middle rounded-full px-2.5 leading-6 text-nota font-bold text-bg whitespace-nowrap ${ETIQUETA[color]}`}>
    {children}
  </span>
)

// Frente al país, con el porcentaje del país al lado: «5 puntos menos» no decía
// puntos de qué. `altoEsMalo`: si más es lo que conviene mirar.
// Menos de 2 puntos de diferencia se lee como "igual al país".
export function FrenteAlPais({ valor, pais, altoEsMalo = true }) {
  if (valor == null || pais == null) return null
  const d = valor - pais
  if (Math.abs(d) < 2) return <Etiqueta color="gris">Como el país</Etiqueta>
  const malo = altoEsMalo ? d > 0 : d < 0
  return (
    <Etiqueta color={malo ? 'danger' : 'success'}>
      {d > 0 ? 'Más' : 'Menos'} que el país ({formatPct(pais)})
    </Etiqueta>
  )
}

// Para tasas pequeñas, la comparación en veces y no en puntos: 0,1% frente a
// 0,36% es "menos de la mitad", aunque en puntos parezca "como el país".
// `contra`: con qué se compara ("el país", "el promedio").
export function VecesElPais({ valor, pais, contra = 'el país' }) {
  if (valor == null || !pais) return null
  if (valor === 0) return <Etiqueta color="success">Ninguno</Etiqueta>
  const v = valor / pais
  if (v >= 1.5) return <Etiqueta color="danger">{v >= 10 ? Math.round(v) : v.toLocaleString('es-CO', { maximumFractionDigits: 1 })} veces {contra}</Etiqueta>
  if (v <= 0.67) return <Etiqueta color="success">Menos que {contra}</Etiqueta>
  return <Etiqueta color="gris">Como {contra}</Etiqueta>
}

// Cifra grande con su frase y, al lado, la etiqueta frente al país.
export const Titular = ({ cifra, tono, frase, etiqueta }) => (
  <div className="mb-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Cifra tono={tono}>{cifra}</Cifra>
      {etiqueta}
    </div>
    <p className="text-cuerpo mt-2 [&_b]:font-bold">{frase}</p>
  </div>
)

// Barra con la marca del país rotulada sobre ella, sin leyenda aparte.
// `detalle`: la cantidad detrás del porcentaje ("381 de 875", "$1,2 billones").
export function FilaPais({ etiqueta, detalle, valor, pais, tono = 'warning', rotulo = 'País' }) {
  const v = Math.max(0, Math.min(100, valor ?? 0))
  const p = pais != null ? Math.max(0, Math.min(100, pais)) : null
  return (
    <div>
      <div className="flex justify-between gap-3 text-cuerpo">
        <span className="min-w-0">{etiqueta}{detalle != null && <>: <b className="font-bold tabular-nums whitespace-nowrap">{detalle}</b></>}</span>
        <span className="shrink-0 font-bold tabular-nums">{formatPct(valor)}</span>
      </div>
      <div className="pista-pais relative h-3 bg-surface rounded-full mt-1" aria-hidden="true">
        <div className={`crecer absolute inset-y-0 left-0 rounded-full ${TONO[tono].barra}`} style={{ width: `${Math.max(v, 0.8)}%` }} />
        {p != null && (
          <div className="absolute -top-1 -bottom-1 w-[3px] rounded-full bg-textPrimary" style={{ left: `calc(${p}% - 1.5px)` }} />
        )}
      </div>
      {p != null && (
        <div className="relative h-5 mt-0.5 text-nota text-textSecondary tabular-nums">
          <span
            className="absolute whitespace-nowrap"
            style={p > 70 ? { right: `${100 - p}%`, transform: 'translateX(50%)' } : { left: `${p}%`, transform: 'translateX(-50%)' }}
          >
            {rotulo} {formatPct(pais)}
          </span>
        </div>
      )}
    </div>
  )
}

// Barras por año sin ejes, con el valor encima: da el tiempo a una cifra total
// sin ocupar una sección. `v1` (SECOP I) va apilada y más clara; el último año
// va resaltado. filas: [{ anio, v2, v1 }].
export function BarrasAnios({ filas, nota = '', titulo = 'Firmado cada año' }) {
  if (!filas?.length) return <div className="h-24 bg-border/40 rounded-md animate-pulse" />
  const max = Math.max(...filas.map((f) => (f.v2 ?? 0) + (f.v1 ?? 0)), 1)
  const unidad = unidadDeBarras(max)
  return (
    <div>
      <p className="text-nota text-textSecondary mb-2">{titulo}, en {unidad.nombre}{nota}</p>
      <div className="flex items-end gap-2 h-24" aria-hidden="true">
        {filas.map((f, i) => {
          const ultimo = i === filas.length - 1
          const tot = (f.v2 ?? 0) + (f.v1 ?? 0)
          return (
            <div key={f.anio} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center">
              <span className={`text-[11px] tabular-nums mb-1 whitespace-nowrap ${ultimo ? 'font-bold text-textPrimary' : 'text-textSecondary'}`}>
                {unidad.cifra(tot)}
              </span>
              <div className="w-full max-w-[3rem] flex flex-col justify-end rounded-t-md overflow-hidden" style={{ height: `${(tot / max) * 100}%` }}>
                {f.v1 > 0 && <div className="bg-primary/35" style={{ height: `${(f.v1 / tot) * 100}%` }} />}
                <div className={`flex-1 ${ultimo ? 'bg-primary' : 'bg-primary/70'}`} />
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex gap-2 mt-1">
        {filas.map((f, i) => (
          <span key={f.anio} className={`flex-1 text-center text-[11px] tabular-nums ${i === filas.length - 1 ? 'font-bold text-textPrimary' : 'text-textSecondary'}`}>{f.anio}</span>
        ))}
      </div>
    </div>
  )
}

// El contenido de una tarjeta que llega por su cuenta (ver usePartes): bloque
// gris mientras carga, y un aviso con reintento si falló.
export function Parte({ estado, alto = 'h-40', children }) {
  const cliente = useQueryClient()
  if (!estado) return children
  if (estado === 'cargando') {
    return <div className={`${alto} rounded-md bg-border/60 animate-pulse`} role="status"><span className="sr-only">Cargando…</span></div>
  }
  return (
    <p className="text-cuerpo text-textSecondary" role="status">
      SECOP no respondió esta parte.{' '}
      <button
        type="button"
        onClick={() => cliente.refetchQueries({ queryKey: ['perfil'], type: 'active', predicate: (q) => q.state.status === 'error' })}
        className="toque font-semibold text-primary enlace-visible"
      >
        Reintentar
      </button>
    </p>
  )
}
