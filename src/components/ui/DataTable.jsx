import { Fragment, useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { useEsMovil } from '../../hooks/useEsMovil'

// Tabla genérica. columns: [{ key, header, render?, className? }]
// renderDetail?(row): si se pasa, cada fila es clicable y despliega un panel debajo.
//
// En el teléfono no hay tabla: cada fila se vuelve una tarjeta (ver Tarjetas,
// abajo). En pantallas medianas la tabla conserva un ancho mínimo legible y se
// desplaza en horizontal.
// Las columnas numéricas nunca parten en dos líneas: si una cifra se corta y
// la de al lado no, la fila se ve desalineada. Se aplica aquí y no en cada
// página para que valga en toda la plataforma.
function normalizarColumna(c) {
  const esNumerica = (c.className || '').includes('tabular-nums')
  if (!esNumerica || (c.className || '').includes('whitespace-nowrap')) return c
  return { ...c, className: `${c.className} whitespace-nowrap` }
}

// `tanda`: mostrar de a tantas filas, con un botón para ver más. Sin ella,
// en escritorio todas y en el teléfono de a TANDA tarjetas.
//
// `abierto` y `onAbrir`: quién decide qué fila está desplegada, si no es la
// tabla. El Buscador lo guarda en la URL: al seguir un enlace del detalle
// (el perfil de la entidad) y volver atrás, el detalle se había cerrado, y
// había que buscar de nuevo el contrato en la lista.
// `anchoMinimo`: clase del ancho mínimo de la tabla. 760 px por defecto; el
// Buscador, que comparte el ancho con el panel de prensa, pide menos y
// junta columnas para caber sin barra horizontal.
// `alFinal`: lo que va donde estaba «Ver más» cuando ya se ve todo (el
// Buscador pone ahí «Traer 100 más»).
export function DataTable({ columns: columnasCrudas, rows, keyField = 'id', renderDetail, tanda, abierto, onAbrir, anchoMinimo = 'min-w-[760px]', cuerpoTarjeta, alFinal = null }) {
  const controlado = typeof onAbrir === 'function'
  const [openKeyInterno, setOpenKeyInterno] = useState(null)
  const indiceAbierto = controlado && abierto != null ? rows.findIndex((r) => r[keyField] === abierto) : -1
  const openKey = controlado
    ? (indiceAbierto < 0 ? null : `${rows[indiceAbierto][keyField] ?? 'row'}-${indiceAbierto}`)
    : openKeyInterno
  // La clave de una fila es "<id>-<posición>": de ella sale el id.
  const setOpenKey = (cambio) => {
    const nueva = typeof cambio === 'function' ? cambio(openKey) : cambio
    if (!controlado) return setOpenKeyInterno(nueva)
    onAbrir(nueva == null ? null : nueva.replace(/-\d+$/, ''))
  }
  const [filasVisibles, quedanEnTabla, verMasEnTabla] = useTanda(rows, keyField, tanda ?? Infinity, indiceAbierto + 1)
  const esMovil = useEsMovil()
  // Si la tabla no cabe en su caja (pantallas medianas, o la tabla dentro de
  // una tarjeta), se pasa a tarjetas en vez de desplazarse de lado: la barra
  // horizontal quedaba al final de la lista, donde nadie llegaba a verla.
  const caja = useRef(null)
  const [anchoCaja, setAnchoCaja] = useState(null)
  useEffect(() => {
    const el = caja.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setAnchoCaja(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const minimoTabla = Number((anchoMinimo.match(/\[(\d+)px\]/) || [])[1]) || 0
  const noCabe = anchoCaja != null && anchoCaja < minimoTabla
  const columns = columnasCrudas.map(normalizarColumna)
  const expandable = typeof renderDetail === 'function'
  const cols = expandable
    ? [...columns, { key: '_chev', header: '', className: 'w-10 text-center' }]
    : columns

  const toggle = (key) => setOpenKey((cur) => (cur === key ? null : key))

  // Cerrar desde el final del detalle y volver a la fila donde se abrió.
  // El detalle de un contrato es largo —en el teléfono, varias pantallas—, y
  // para cerrarlo había que subir a buscar la fila; al cerrarlo, además, la
  // página se encogía y uno quedaba en un punto cualquiera de la lista, sin
  // saber por dónde iba. Ahora el botón cierra y deja la fila arriba, a la vista
  // (con margen para la cabecera, que reaparece al subir).
  const filas = useRef(new Map())
  const registrar = (key) => (el) => {
    if (el) filas.current.set(key, el)
    else filas.current.delete(key)
  }
  // Salto directo y no animado: desde el final de un detalle de varias
  // pantallas, un desplazamiento suave tarda y pasa por encima de todo lo
  // leído; además, al cerrar, la página se encoge bajo los pies. El
  // setTimeout espera a que React pinte la fila ya cerrada.
  const cerrarYVolver = (key) => {
    setOpenKey(null)
    setTimeout(() => {
      const el = filas.current.get(key)
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY - 130
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
    }, 0)
  }

  if (esMovil || noCabe) {
    return (
      <div ref={caja}>
      <Tarjetas
        columns={columns}
        rows={rows}
        keyField={keyField}
        renderDetail={expandable ? renderDetail : null}
        openKey={openKey}
        indiceAbierto={indiceAbierto}
        tanda={tanda ?? TANDA}
        toggle={toggle}
        registrar={registrar}
        cerrarYVolver={cerrarYVolver}
        cuerpoTarjeta={cuerpoTarjeta}
        alFinal={alFinal}
      />
      </div>
    )
  }

  return (
    <div ref={caja}>
      <div className="overflow-x-auto">
        <table className={`w-full ${anchoMinimo} text-cuerpo`}>
          <thead>
            <tr>
              {cols.map((c) => (
                <th
                  key={c.key}
                  // Puede partirse en dos renglones: con el rótulo en minúsculas
                  // y a 12,5 px, "Días vencido" en una línea empujaba la tabla
                  // 2 px fuera de una pantalla de 1366 (nov 2026).
                  className={`px-3 pb-2.5 font-semibold text-nota align-bottom
                              text-textSecondary text-left
                              border-b border-border ${c.className || ''}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filasVisibles.map((row, i) => {
              // Clave garantizada única (evita colisiones si el dato se repite)
              const key = `${row[keyField] ?? 'row'}-${i}`
              const isOpen = openKey === key
              return (
                <Fragment key={key}>
                  <tr
                    ref={registrar(key)}
                    // El id de la fila, a la vista en el DOM: con él la
                    // medición del Buscador (scripts/medir-buscador) reconoce
                    // qué contratos salieron, sin leer el texto.
                    data-fila={row[keyField]}
                    onClick={expandable ? () => toggle(key) : undefined}
                    className={`group border-b border-border/60 last:border-0 ${
                      expandable ? 'cursor-pointer' : ''
                    } ${isOpen ? 'bg-muted' : 'hover:bg-muted/70'}`}
                  >
                    {columns.map((c, ci) => (
                      <td
                        key={c.key}
                        className={`relative px-3 py-3.5 align-top leading-snug ${c.className || ''}`}
                      >
                        {/* Barra que se despliega desde la izquierda al pasar el cursor */}
                        {ci === 0 && (
                          <span
                            className={`absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-primary origin-top
                                        transition-transform duration-200 ease-out
                                        ${isOpen ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'}`}
                          />
                        )}
                        {c.render ? c.render(row) : row[c.key] ?? '—'}
                      </td>
                    ))}
                    {expandable && (
                      <td className="px-3 py-3.5 align-top text-center text-primary/70">
                        <Icon
                          name="chevron"
                          className={`h-4 w-4 inline-block transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-90 text-textPrimary'
                              : 'group-hover:translate-x-0.5 group-hover:text-textPrimary'
                          }`}
                        />
                      </td>
                    )}
                  </tr>
                  {expandable && isOpen && (
                    <tr className="bg-muted border-b border-border">
                      <td colSpan={cols.length} className="px-2 pb-6 pt-1">
                        {renderDetail(row)}
                        <BotonOcultar onClick={() => cerrarYVolver(key)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {quedanEnTabla > 0 ? <BotonVerMas quedan={quedanEnTabla} tanda={tanda} onClick={verMasEnTabla} /> : alFinal}
    </div>
  )
}

// En el teléfono cada fila es una tarjeta. La tabla de 760-980 px se
// desplazaba en horizontal dentro de 335: solo se veía la primera columna, y
// la cifra que daba sentido a la fila —el valor en Rankings, los días vencidos
// en Alertas— quedaba fuera de la pantalla. El aviso "Desliza la tabla" vivía
// debajo de la última fila, donde nadie llegaba a leerlo. Y el detalle
// desplegado heredaba el ancho de la tabla: "En palabras simples" se cortaba a
// mitad de renglón.
//
// Sin configuración por página: la columna "#" va de prefijo, la primera
// columna de datos es el título y el resto se lee como "etiqueta: valor".
// Las columnas sin encabezado (un semáforo, un enlace) van sin etiqueta.
const VALOR_PRINCIPAL = /^valor( del contrato| registrado| total| actual)?$/i

// `cuerpoTarjeta(row)`: reemplaza la cifra y los datos de la tarjeta por un
// armado propio (en un ranking, una barra frente al país; en una alerta, la
// cifra de la alerta).
function Tarjetas({ columns, rows, keyField, renderDetail, openKey, indiceAbierto = -1, tanda = TANDA, toggle, registrar, cerrarYVolver, cuerpoTarjeta, alFinal = null }) {
  const rango = columns.find((c) => c.header === '#')
  const datos = columns.filter((c) => c !== rango)
  const [titulo, ...demas] = datos
  // El valor del contrato va destacado bajo el título, no como una cifra más
  // entre las de abajo: es lo primero que se compara de un contrato al otro.
  // Solo las columnas que son "el" valor; "Valor original", "Valor añadido" o
  // "Valor sin ejecutar" siguen abajo, con las demás.
  const valor = demas.find((c) => c.destacar || VALOR_PRINCIPAL.test(c.header || ''))
  const resto = demas.filter((c) => c !== valor)
  const celda = (c, row) => (c.render ? c.render(row) : row[c.key] ?? '—')

  // De a TANDA tarjetas (ver useTanda). Una tarjeta ocupa lo que tres filas
  // de tabla: los 140 resultados de una búsqueda medían 38.000 px, unas 45
  // pantallas de pulgar.
  const [visiblesRows, quedan, verMas] = useTanda(rows, keyField, tanda, indiceAbierto + 1)

  return (
    <>
    {/* Cada tarjeta es una caja con borde propio y aire entre una y otra.
        Con solo una línea fina entre filas —el tratamiento de la tabla— en el
        teléfono no se distinguía dónde terminaba un contrato y empezaba el
        siguiente: sin columnas alineadas, la línea sola no arma lectura. */}
    <ul className={rango ? 'space-y-2' : 'space-y-3'}>
      {visiblesRows.map((row, i) => {
        const key = `${row[keyField] ?? 'row'}-${i}`
        const isOpen = openKey === key
        return (
          <li
            key={key}
            ref={registrar(key)}
            data-fila={row[keyField]}
            className={`tarjeta-fila rounded-xl overflow-hidden ${isOpen ? 'abierta' : ''}`}
          >
            <div
              // En un ranking sin detalle, toda la tarjeta lleva al perfil del
              // nombre: en el teléfono el enlace azul solo era un blanco chico.
              onClick={
                renderDetail
                  ? () => toggle(key)
                  : rango
                    ? (e) => {
                        if (e.target.closest('a, button, [data-sin-clic]')) return
                        e.currentTarget.querySelector('a')?.click()
                      }
                    : undefined
              }
              className={`${rango ? 'px-4 py-3' : 'p-4'} ${renderDetail || rango ? 'cursor-pointer' : ''}`}
            >
              {/* Los render de escritorio acotan el ancho (max-w-[200px]) y
                  truncan el objeto a una línea para que la tabla no crezca.
                  En la tarjeta sobra el ancho y lo que se corta es lectura
                  perdida: se anulan ambos, con un tope de tres líneas para que
                  un objeto larguísimo no se coma la tarjeta (completo, en el
                  detalle). */}
              {rango ? (
                // Ranking: una tarjeta baja. Puesto, nombre y valor en el mismo
                // renglón, y los demás datos seguidos en uno solo debajo. Con el
                // armado de las tarjetas de contrato (valor grande y una rejilla
                // de datos) cada puesto ocupaba un tercio de la pantalla, y en un
                // ranking lo que se hace es recorrer la lista de arriba abajo.
                // Un `cuerpoTarjeta` va debajo a todo el ancho, no sangrado
                // bajo el nombre: en el teléfono esa sangría le quitaba espacio.
                <div className="[&_*]:max-w-none">
                <div className="flex items-start gap-3">
                  <span className="min-w-[1.75rem] h-7 px-1.5 inline-flex items-center justify-center rounded-full
                                   bg-primary/10 text-primary text-nota font-bold tabular-nums shrink-0">
                    {celda(rango, row)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-3 pt-[3px]">
                      <div className="min-w-0 flex-1 text-cuerpo font-semibold leading-snug break-words [&_.text-nota]:font-normal">
                        {celda(titulo, row)}
                      </div>
                      {valor && !cuerpoTarjeta && (
                        <div className="shrink-0 text-cuerpo font-extrabold text-primary tabular-nums text-right [&_.text-micro]:hidden [&_.text-nota]:hidden [&_*]:!text-primary">
                          <span className="sr-only">{valor.header}: </span>
                          {celda(valor, row)}
                        </div>
                      )}
                    </div>
                    {!cuerpoTarjeta && resto.length > 0 && (
                      // Los demás datos en dos columnas, cada uno con su
                      // nombre corto a la izquierda y la cifra a la derecha.
                      // Seguidos con puntos, cinco datos se leían como una
                      // sola frase revuelta.
                      <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-nota leading-snug">
                        {resto.map((c) => (
                          <div key={c.key} className="flex items-baseline justify-between gap-2 min-w-0">
                            <dt className="text-textSecondary truncate">{c.corto || c.header}</dt>
                            <dd className="m-0 shrink-0 font-semibold text-textPrimary tabular-nums [&_div]:inline [&_.text-micro]:hidden [&_.block]:hidden">
                              {celda(c, row)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {renderDetail && (
                      <div className="mt-2 text-nota font-semibold text-primary">
                        {isOpen ? 'Ocultar detalle' : 'Ver detalle'}
                      </div>
                    )}
                  </div>
                </div>
                {cuerpoTarjeta && <div className="mt-2.5">{cuerpoTarjeta(row)}</div>}
                </div>
              ) : (
              <div className="flex items-start gap-3 [&_*]:max-w-none [&_.truncate]:whitespace-normal [&_.truncate]:line-clamp-3">
                {rango && (
                  // El puesto en una casilla negra: es lo primero que se busca
                  // al bajar por un ranking.
                  <span className="min-w-[1.75rem] h-7 px-1.5 inline-flex items-center justify-center rounded-full
                                   bg-primary/10 text-primary text-nota font-bold tabular-nums shrink-0">
                    {celda(rango, row)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className={`text-cuerpo font-semibold leading-snug break-words ${rango ? 'pt-[3px]' : ''}`}>
                    {celda(titulo, row)}
                  </div>

                  {/* En las alertas la tarjeta trae su propio cuerpo: la cifra
                      grande es la de la alerta, no el valor del contrato. */}
                  {cuerpoTarjeta && <div className="mt-2.5">{cuerpoTarjeta(row)}</div>}

                  {valor && !cuerpoTarjeta && (
                    <div className="mt-2 text-titulo-2 font-extrabold text-primary tabular-nums leading-tight">
                      <span className="sr-only">{valor.header}: </span>
                      {celda(valor, row)}
                    </div>
                  )}

                  {!cuerpoTarjeta && resto.length > 0 && (
                    <dl className="mt-2.5 pt-2.5 border-t border-border grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-x-4 gap-y-2">
                      {resto.map((c) => (
                        <div key={c.key} className="min-w-0">
                          {c.header && (
                            // Minúscula normal y no las versalitas espaciadas de
                            // la tabla: en media tarjeta "INFO. INCOMPLETA" o
                            // "CERRADO SIN PAGO" partían en dos renglones y las
                            // cifras de las dos columnas quedaban a distinta altura.
                            <dt className="text-nota text-textSecondary leading-snug">
                              {c.header}
                            </dt>
                          )}
                          {/* Las cifras en seminegrita: son lo que se compara
                              de una tarjeta a la siguiente. */}
                          {/* Las aclaraciones que en la tabla van en renglón
                              propio ("5 años", "en 12 prórrogas") siguen a la
                              cifra en el mismo renglón, separadas por un punto:
                              apiladas, cuatro datos ocupaban media pantalla. */}
                          <dd
                            className={`m-0 text-cuerpo leading-snug break-words [&_.block]:inline [&_.block]:ml-1 [&_.block]:before:mr-1 [&_.block]:before:content-['·'] ${
                              (c.className || '').includes('tabular-nums') ? 'font-semibold tabular-nums' : ''
                            }`}
                          >
                            {celda(c, row)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {renderDetail && (
                    <div className="mt-3 flex items-center gap-1 text-nota font-semibold text-primary">
                      {isOpen ? 'Ocultar detalle' : 'Ver detalle'}
                      <Icon
                        name="chevron"
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? '-rotate-90' : 'rotate-90'}`}
                      />
                    </div>
                  )}
                </div>
              </div>
              )}
            </div>
            {renderDetail && isOpen && (
              <div className="pb-5">
                {renderDetail(row)}
                <BotonOcultar onClick={() => cerrarYVolver(key)} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
    {quedan > 0 ? <BotonVerMas quedan={quedan} tanda={tanda} onClick={verMas} /> : alFinal}
    </>
  )
}

// 10 y no 20: una tarjeta mide 280-320 px, así que 20 eran unas 8 pantallas
// antes de llegar al botón.
const TANDA = 10

// De a `tanda` filas. Una lista nueva (otra búsqueda, otra pestaña) vuelve a
// empezar. Se compara por firma y no por referencia: varias páginas rearman
// `rows` en cada render, y con [rows] cualquier re-render del padre devolvería
// la lista al comienzo justo después de pedir más.
// `minimo`: cuántas filas hay que mostrar sí o sí (hasta la desplegada, que
// no puede quedar escondida detrás de "Ver más").
function useTanda(rows, keyField, tanda, minimo = 0) {
  const [visibles, setVisibles] = useState(tanda)
  // Cuando la lista solo crece (el Buscador trae 100 más), se conserva lo que
  // ya se veía: la firma es el primer elemento, no el largo.
  const firma = `${rows[0]?.[keyField] ?? ''}`
  useEffect(() => setVisibles(tanda), [firma, tanda])
  const n = Math.max(visibles, Number.isFinite(tanda) ? Math.ceil(minimo / tanda) * tanda : minimo)
  return [rows.slice(0, n), Math.max(0, rows.length - n), () => setVisibles(n + tanda)]
}

function BotonVerMas({ quedan, tanda, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 w-full min-h-[44px] rounded-full border border-border text-cuerpo font-semibold text-primary
                 hover:border-primary hover:bg-primary/5 transition-colors"
    >
      Ver {Math.min(tanda, quedan)} más · quedan {quedan.toLocaleString('es-CO')}
    </button>
  )
}

// Al final de cada detalle desplegado (ver cerrarYVolver en DataTable).
function BotonOcultar({ onClick }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="mt-5 w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 inline-flex items-center justify-center gap-1.5
                 rounded-full border border-border text-cuerpo font-semibold text-primary
                 hover:border-primary hover:bg-primary/5 transition-colors"
    >
      Ocultar detalle
      <Icon name="chevronAbajo" className="h-4 w-4 rotate-180" />
    </button>
  )
}
