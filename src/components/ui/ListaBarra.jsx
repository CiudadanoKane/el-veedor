import { useState } from 'react'
import { pct, formatPct } from '../../lib/formatters'
import { Ayuda } from './Ayuda'

// Lista jerarquizada con barra proporcional.
//
// Reemplaza a treemaps y gráficas de barras para rankings y proporciones:
// los nombres van completos (no truncados), las cifras siempre visibles (sin
// depender del cursor) y en pantallas pequeñas se apila sin romperse.
//
// items: [{ clave, label, valor, valorTexto?, secundario?, nota?, color?, ayuda?, etiqueta? }]
//
// `ayuda` es el término del glosario a explicar junto a la etiqueta (ver
// Ayuda.jsx). Va aparte de `label` a propósito: `label` también se usa dentro
// de un atributo `title`, donde un nodo de React se imprimiría como
// "[object Object]".
//
// `etiqueta` es lo que se pinta en lugar de `label` cuando el nombre tiene que
// ser algo más que texto —hoy, el enlace al perfil del contratista en el
// Panorama de un municipio—. Misma razón que `ayuda` para no meterlo en
// `label`: ese sigue siendo la cadena limpia que viaja al `title`.
// `relativa`: la barra mide frente al primero de la lista, no frente al total.
// Para un top 5 dentro de un universo grande: si cada uno es el 1% del total,
// todas las barras salen iguales de cortas y no se ve quién pesa más. El
// porcentaje escrito sigue siendo sobre el total.
// La barra de conjunto. Tocar un tramo (o pasar el cursor) dice qué es, en un
// globo del ancho de la barra con la punta sobre el tramo: así nunca se sale de
// la pantalla. Se elige por posición y no por tramo: los hay de 1 px. Para
// lectores de pantalla sobra, porque la lista de abajo dice lo mismo.
function BarraApilada({ items, suma, colorDe }) {
  const [elegida, setElegida] = useState(null)
  const tramos = []
  let inicio = 0
  items.forEach((it, i) => {
    const ancho = (it.valor / suma) * 100
    if (ancho > 0) tramos.push({ it, clave: it.clave ?? it.label, inicio, ancho, color: colorDe(it, i) || 'rgb(var(--c-text))' })
    inicio += ancho
  })
  const enX = (e) => {
    const caja = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - caja.left) / caja.width) * 100
    return tramos.find((t) => x < t.inicio + t.ancho)?.clave ?? null
  }
  const t = tramos.find((x) => x.clave === elegida)
  const centro = t ? Math.min(97, Math.max(3, t.inicio + t.ancho / 2)) : 0
  return (
    <div className="mb-5" aria-hidden="true">
      <div
        className="cursor-pointer py-2"
        onClick={(e) => setElegida(enX(e))}
        onPointerMove={(e) => { if (e.pointerType === 'mouse') setElegida(enX(e)) }}
      >
        <div className="lb-apilada flex w-full overflow-hidden">
          {tramos.map((x) => (
            <div
              key={x.clave}
              className={`transition-opacity duration-150 ${t && t !== x ? 'opacity-35' : ''}`}
              style={{ width: `${x.ancho}%`, background: x.color }}
            />
          ))}
        </div>
      </div>
      {t ? (
        <div className="relative mt-1 rounded-lg bg-textPrimary px-3 py-2 text-bg">
          <span className="absolute -top-1 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-textPrimary" style={{ left: `${centro}%` }} />
          <div className="flex items-center gap-2.5 text-nota leading-snug">
            <span className="h-3 w-3 shrink-0 rounded-sm ring-1 ring-bg/60" style={{ background: t.color }} />
            <span className="min-w-0 flex-1 font-semibold">{t.it.label}</span>
            <span className="shrink-0 text-right font-bold tabular-nums">
              {t.it.valorTexto ?? t.it.valor.toLocaleString('es-CO')} · {formatPct(t.ancho)}
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-nota text-textSecondary">Toca un tramo de la barra para saber qué es.</p>
      )}
    </div>
  )
}

export function ListaBarra({ items, total, apilada = false, colores, relativa = false, sinPorcentaje = false }) {
  const suma = total ?? items.reduce((a, x) => a + x.valor, 0)
  const mayor = Math.max(...items.map((x) => x.valor), 0)
  if (!suma) return <p className="text-cuerpo text-textSecondary">Sin datos.</p>

  const colorDe = (item, i) =>
    item.color || (colores ? colores[i % colores.length] : null)

  return (
    <div>
      {/* Vista de conjunto: el todo de un vistazo */}
      {apilada && (
        <BarraApilada items={items} suma={suma} colorDe={colorDe} />
      )}

      <ul className="divide-y divide-border">
        {items.map((it, i) => {
          const porcentaje = pct(it.valor, suma)
          const color = colorDe(it, i)
          return (
            <li key={it.clave ?? it.label} className="py-3 group">
              <div className="flex items-baseline gap-3">
                {color && (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm translate-y-[-1px]"
                    style={{ background: color }}
                  />
                )}
                <span className="flex-1 min-w-0 text-cuerpo text-textPrimary leading-snug">
                  {it.etiqueta ?? it.label}
                  {it.ayuda && <Ayuda termino={it.ayuda} />}
                </span>
                <span className="shrink-0 text-cuerpo font-bold tabular-nums text-textPrimary">
                  {it.valorTexto ?? it.valor.toLocaleString('es-CO')}
                </span>
                {!sinPorcentaje && (
                  <span className="shrink-0 w-14 text-right text-cuerpo tabular-nums text-textSecondary">
                    {formatPct(porcentaje)}
                  </span>
                )}
              </div>

              {/* Barra proporcional */}
              <div className="lb-pista mt-2 h-1 w-full bg-muted overflow-hidden">
                <div
                  className="lb-barra crecer h-full transition-[width] duration-500 ease-out"
                  style={{
                    width: `${relativa && mayor ? (it.valor / mayor) * 100 : porcentaje}%`,
                    background: color || 'rgb(var(--c-text))',
                  }}
                />
              </div>

              {(it.nota || it.secundario) && (
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  {it.nota && (
                    <p className="text-nota text-textSecondary leading-snug">
                      {it.nota}
                    </p>
                  )}
                  {it.secundario && (
                    <span className="shrink-0 text-nota text-textSecondary tabular-nums">
                      {it.secundario}
                    </span>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
