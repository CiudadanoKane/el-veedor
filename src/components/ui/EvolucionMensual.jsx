import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ReferenceArea,
} from 'recharts'
import { QueryState } from './QueryState'
import { Methodology } from './Methodology'
import { useEvolucion, PERIODOS, METRICAS } from '../../hooks/useEvolucion'
import { formatCOP, formatCOPFull, formatPct, formatEje } from '../../lib/formatters'
import { CHART, tooltipProps } from '../../lib/chartTheme'
import { Seccion } from './Seccion'

// Formatea según el tipo de métrica: conteo, dinero o porcentaje.
function formatear(valor, tipo, completo = false) {
  if (valor == null) return '—'
  if (tipo === 'dinero') return completo ? formatCOPFull(valor) : formatCOP(valor)
  if (tipo === 'porcentaje') return formatPct(valor)
  return valor?.toLocaleString('es-CO') ?? '—'
}

// Serie de tiempo: uno de los dos casos donde un gráfico dice algo que una
// lista no puede. Dos líneas —SECOP II y SECOP I— sin relleno ni adornos.
// Selectores redondos, del mismo estilo que el de municipio.
const CLASE_SELECT = `bg-bg border-0 rounded-full pl-3 pr-7 py-1.5 font-semibold text-textPrimary cursor-pointer
  ring-1 ring-border hover:ring-primary/50 focus:ring-2 focus:ring-primary focus:outline-none`

export function EvolucionMensual({ filters, className = '' }) {
  // El periodo y la métrica viven en la URL —prefijo "evol" para no chocar
  // con los otros gráficos del Panorama, que también guardan su vista ahí—,
  // así el enlace reproduce exactamente lo que se estaba mirando y no solo el
  // ámbito geográfico. Cada valor se valida contra el catálogo vigente y cae
  // al default si el de la URL no aplica (enlace viejo, o escrito a mano).
  const [params, setParams] = useSearchParams()
  // Por defecto la vista anual: la mensual queda dominada por el pico de
  // enero y se vuelve ilegible como panorama general.
  const periodoPedido = params.get('evolPeriodo')
  const periodo = PERIODOS[periodoPedido] ? periodoPedido : '5a'
  const metricaPedida = params.get('evolMetrica')
  const metrica = METRICAS[metricaPedida] ? metricaPedida : 'contratos'

  const actualizar = (clave, valor) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (valor) next.set(clave, valor)
      else next.delete(clave)
      return next
    })
  }
  const setPeriodo = (v) => actualizar('evolPeriodo', v === '5a' ? '' : v)
  const setMetrica = (v) => actualizar('evolMetrica', v === 'contratos' ? '' : v)

  const { data, secop2, secop1, porAnio, secop1Viable } = useEvolucion(filters, periodo)

  const tipo = METRICAS[metrica].tipo

  // Acercarse a un tramo: se arrastra sobre la gráfica (inicio → fin) y al
  // soltar queda solo ese tramo, con su total. Doble clic o "Ver todo" vuelve.
  // Se guarda por etiqueta, que es única por período, y se suelta solo al
  // cambiar de período o de lugar porque esas etiquetas dejan de existir.
  const [arrastre, setArrastre] = useState(null) // { desde, hasta } mientras se arrastra
  const [tramo, setTramo] = useState(null) // { desde, hasta } ya elegido
  const etiquetas = (data ?? []).map((d) => d.etiqueta)
  const iDe = (e) => etiquetas.indexOf(e)
  const tramoValido = tramo && iDe(tramo.desde) !== -1 && iDe(tramo.hasta) !== -1 ? tramo : null
  const [ia, ib] = tramoValido ? [iDe(tramoValido.desde), iDe(tramoValido.hasta)].sort((a, b) => a - b) : [0, etiquetas.length - 1]
  const datosVista = tramoValido ? (data ?? []).slice(ia, ib + 1) : data
  const sePuedeArrastrar = (datosVista?.length ?? 0) > 2
  const soltar = () => {
    if (arrastre && arrastre.desde !== arrastre.hasta) setTramo(arrastre)
    setArrastre(null)
  }
  // El período bajo el cursor se calcula por posición: la gráfica no informa
  // el punto si el clic empieza sin un movimiento previo. El área de dibujo es
  // la rejilla, menos el relleno de 12 px del eje X a cada lado.
  const etiquetaEn = (ev) => {
    const rejilla = ev.currentTarget.querySelector('.recharts-cartesian-grid')
    const n = datosVista?.length ?? 0
    if (!rejilla || n < 2) return null
    const caja = rejilla.getBoundingClientRect()
    const x0 = caja.left + 12, x1 = caja.right - 12
    const i = Math.round(((ev.clientX - x0) / (x1 - x0)) * (n - 1))
    return datosVista[Math.max(0, Math.min(n - 1, i))].etiqueta
  }
  const sumar = (k) => datosVista?.reduce((s, d) => s + (d[k] ?? 0), 0) ?? 0

  return (
    <Seccion
      titulo="¿Cuándo se contrata?"
      className={className}
      tono="primary"
      icono="calendario"
      intro={<>Lo firmado cada {porAnio ? 'año' : 'mes'}, con SECOP II y SECOP I por separado.</>}
      control={
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-cuerpo">
          <label className="sr-only" htmlFor="evol-metrica">Qué medir</label>
          <select id="evol-metrica" value={metrica} onChange={(e) => setMetrica(e.target.value)} className={CLASE_SELECT}>
            {Object.entries(METRICAS).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}
          </select>
          <span className="text-textSecondary">en</span>
          <label className="sr-only" htmlFor="evol-periodo">Período</label>
          <select id="evol-periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={CLASE_SELECT}>
            {Object.entries(PERIODOS).map(([v, p]) => <option key={v} value={v}>{p.meses === 12 ? 'el último año' : `los últimos ${p.anios ?? p.meses / 12} años`}</option>)}
          </select>
        </div>
      }
    >

      {/* Ancho topado (~820px): al 100% la serie se estiraba sin límite y en
          pantallas grandes quedaba demasiado ancha. Cómodo para una línea de
          tiempo; donde el contenido ya es más angosto, no cambia nada. */}
      <div className="mt-4">
        <QueryState query={secop2} empty="Sin datos para este período.">
          {() => (
            <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-h-8 mb-1 text-nota">
              {tramoValido ? (
                <>
                  <span className="text-textPrimary">
                    De <b>{datosVista[0]?.etiqueta}</b> a <b>{datosVista[datosVista.length - 1]?.etiqueta}</b>
                    {tipo !== 'porcentaje' && (
                      <>: <b className="text-primary">{formatear(sumar(metrica), tipo)}</b> en SECOP II{secop1Viable && sumar(`${metrica}1`) > 0 && <> y <b>{formatear(sumar(`${metrica}1`), tipo)}</b> en SECOP I</>}</>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTramo(null)}
                    className="rounded-full bg-primary text-bg font-bold px-3 leading-7 hover:bg-primary/90"
                  >
                    Ver todo ×
                  </button>
                </>
              ) : sePuedeArrastrar && (
                <span className="text-textSecondary hidden [@media(hover:hover)]:inline">
                  <b className="font-semibold text-textPrimary">Arrastra sobre la gráfica</b> para acercarte a un período y ver su total.
                </span>
              )}
            </div>
            <div
              className={`[&_*:focus]:outline-none ${sePuedeArrastrar ? '[@media(hover:hover)]:cursor-col-resize select-none' : ''}`}
              onDoubleClick={() => setTramo(null)}
              onMouseLeave={() => setArrastre(null)}
              onMouseDown={(ev) => { if (!sePuedeArrastrar || ev.button !== 0) return; const e = etiquetaEn(ev); if (e) setArrastre({ desde: e, hasta: e }) }}
              onMouseMove={(ev) => { if (!arrastre) return; const e = etiquetaEn(ev); if (e) setArrastre((a) => a && { ...a, hasta: e }) }}
              onMouseUp={soltar}
            >
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={datosVista} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid stroke={CHART.grid} strokeDasharray="0" vertical={false} />
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fill: CHART.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: CHART.grid }}
                  interval="preserveStartEnd"
                  minTickGap={16}
                  padding={{ left: 12, right: 12 }}
                />
                <YAxis
                  tick={{ fill: CHART.axis, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={58}
                  tickFormatter={(v) => formatEje(v, tipo)}
                />
                <Tooltip
                  formatter={(v, name) => [formatear(v, tipo, true), name]}
                  {...tooltipProps}
                />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={28}
                  iconType="plainline"
                  wrapperStyle={{ fontSize: 12, color: CHART.axis }}
                />
                <Line
                  name="SECOP II"
                  type="monotone"
                  dataKey={metrica}
                  stroke={CHART.primary}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  connectNulls={false}
                  dot={{ r: 4.5, fill: CHART.primary, stroke: CHART.fondo, strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: CHART.primary, stroke: CHART.fondo, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {arrastre && arrastre.desde !== arrastre.hasta && (
                  <ReferenceArea x1={arrastre.desde} x2={arrastre.hasta} fill={CHART.primary} fillOpacity={0.12} stroke={CHART.primary} strokeOpacity={0.4} />
                )}
                {secop1Viable && (
                  <Line
                    name="SECOP I"
                    type="monotone"
                    dataKey={`${metrica}1`}
                    stroke={CHART.secundaria}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeDasharray="6 4"
                    connectNulls={false}
                    dot={{ r: 4.5, fill: CHART.secundaria, stroke: CHART.fondo, strokeWidth: 2 }}
                    activeDot={{ r: 7, fill: CHART.secundaria, stroke: CHART.fondo, strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
            </div>
            </>
          )}
        </QueryState>

        <p className="mt-3 text-nota text-textSecondary">
          {!secop1Viable
            ? 'En la vista de 10 años se muestra solo SECOP II: agrupar SECOP I por año sobre 6,4 millones de registros es demasiado pesado para hacerlo en vivo. Usa 5 años o menos para ver también SECOP I.'
            : secop1.isLoading
              ? 'Cargando la serie de SECOP I… (es más lenta; la línea aparecerá en un momento)'
              : secop1.isError
                ? 'No se pudo cargar la serie de SECOP I; se muestra solo SECOP II.'
                : porAnio
                  ? 'El año en curso se excluye por estar incompleto.'
                  : 'Los últimos meses pueden estar incompletos: las entidades tardan en registrar.'}
        </p>
      </div>
      <Methodology>
        Agrupa por la fecha de firma del contrato en cada fuente. Cada punto cuenta{' '}
        <strong>solo los contratos firmados en ese período</strong>: no se acumula con los
        anteriores, por eso la línea puede bajar.
        <br />
        <br />
        Se pintan <strong>dos líneas separadas, no una suma</strong>: SECOP II y SECOP I son
        sistemas distintos y el valor registrado en SECOP I es de menor calidad. Verlas
        aparte muestra la <strong>migración</strong> de una a la otra —SECOP I cae mientras
        SECOP II sube, a medida que las entidades se pasan de sistema—, y evita el espejismo
        de leer ese ascenso de SECOP II como un aumento real de la contratación cuando es en
        buena parte adopción del sistema nuevo. En la vista de 10 años se muestra solo SECOP
        II (ver la nota bajo el gráfico).
        <br />
        <br />
        Dos advertencias para leerlo:
        (1) en la vista mensual, <strong>enero dispara el conteo</strong> — es cuando las
        entidades firman en masa los contratos de prestación de servicios del año; es un
        fenómeno real, no una carga de datos, pero aplana el resto de meses, por eso la
        vista anual viene por defecto; (2) <strong>los períodos más recientes suelen estar
        incompletos</strong> porque las entidades tardan en registrar, y el período en curso
        se excluye por completo. <strong>"% sin competencia"</strong> es la proporción de
        contratos adjudicados por contratación directa.
      </Methodology>
    </Seccion>
  )
}
