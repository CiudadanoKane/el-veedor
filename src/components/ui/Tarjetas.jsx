import { createContext, useContext } from 'react'
import { Icon } from './Icon'
import { TONO } from '../../lib/tonos'
import { formatPct, formatCOPCorto } from '../../lib/formatters'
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

// Frente al país, en puntos. `altoEsMalo`: si más es lo que conviene mirar.
// Menos de 2 puntos de diferencia se lee como "igual al país".
export function FrenteAlPais({ valor, pais, altoEsMalo = true }) {
  if (valor == null || pais == null) return null
  const d = valor - pais
  if (Math.abs(d) < 2) return <Etiqueta color="gris">Como el país</Etiqueta>
  const malo = altoEsMalo ? d > 0 : d < 0
  const pts = Math.round(Math.abs(d))
  return (
    <Etiqueta color={malo ? 'danger' : 'success'}>
      {pts} {pts === 1 ? 'punto' : 'puntos'} {d > 0 ? 'más' : 'menos'} que el país
    </Etiqueta>
  )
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

// Comparación explícita frente al país: dos barras rotuladas, una para el
// lugar, entidad o contratista ("sujeto") y otra gris para el promedio del
// país. Antes era una sola barra con una marca negra y el rótulo "País 77,8%",
// y no se entendía qué se comparaba con qué.
export function FilaPais({ etiqueta, valor, pais, sujeto = 'Aquí', tono = 'warning' }) {
  const ancho = (x) => `${Math.max(Math.max(0, Math.min(100, x ?? 0)), 0.8)}%`
  const fila = (nombre, x, clase, fuerte) => (
    <div className="grid grid-cols-[6.5rem_1fr_3.25rem] sm:grid-cols-[8rem_1fr_3.5rem] items-center gap-2">
      <span className={`text-nota truncate ${fuerte ? 'font-semibold text-textPrimary' : 'text-textSecondary'}`} title={nombre}>{nombre}</span>
      <div className="h-3 bg-surface rounded-full" aria-hidden="true">
        <div className={`crecer h-full rounded-full ${clase}`} style={{ width: ancho(x) }} />
      </div>
      <span className={`text-right tabular-nums ${fuerte ? 'text-cuerpo font-bold' : 'text-nota text-textSecondary'}`}>{formatPct(x)}</span>
    </div>
  )
  return (
    <div>
      <p className="text-cuerpo font-semibold mb-1.5">{etiqueta}</p>
      <div className="space-y-1.5">
        {fila(sujeto, valor, TONO[tono].barra, true)}
        {pais != null && fila('Promedio del país', pais, 'bg-textSecondary/40', false)}
      </div>
    </div>
  )
}

// Barras por año sin ejes, con el valor encima: da el tiempo a una cifra total
// sin ocupar una sección. `v1` (SECOP I) va apilada y más clara; el último año
// va resaltado. filas: [{ anio, v2, v1 }].
//
// Etiqueta corta encima de cada barra: "$1,5 bill.", "$373 mil M", "$58,9 mil M".
// Antes salía "$58.939 M" (millones con punto de miles) junto a "$373 mil M",
// y se leía como si 58.939 fuera más que 373.
function etiquetaBarra(v) {
  const n = (x) => x.toLocaleString('es-CO', { maximumFractionDigits: x < 100 ? 1 : 0 })
  if (v >= 1e12) return `$${n(v / 1e12)} bill.`
  if (v >= 1e9) return `$${n(v / 1e9)} mil M`
  if (v >= 1e6) return `$${n(v / 1e6)} M`
  return formatCOPCorto(v)
}

export function BarrasAnios({ filas, nota = '', titulo = 'Firmado cada año' }) {
  if (!filas?.length) return <div className="h-24 bg-border/40 rounded-md animate-pulse" />
  const max = Math.max(...filas.map((f) => (f.v2 ?? 0) + (f.v1 ?? 0)), 1)
  return (
    <div>
      <p className="text-nota text-textSecondary mb-2">{titulo}{nota}</p>
      <div className="flex items-end gap-2 h-24" aria-hidden="true">
        {filas.map((f, i) => {
          const ultimo = i === filas.length - 1
          const tot = (f.v2 ?? 0) + (f.v1 ?? 0)
          return (
            <div key={f.anio} className="flex-1 h-full flex flex-col justify-end items-center">
              <span className={`text-[11px] tabular-nums mb-1 whitespace-nowrap ${ultimo ? 'font-bold text-textPrimary' : 'text-textSecondary'}`}>
                {etiquetaBarra(tot)}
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
