// Adiciones de plazo y de presupuesto. Eran una pestaña propia del menú; una
// adición es también un patrón que merece atención, así que ahora conviven con
// las demás alertas en vez de vivir aparte.
import { TipoContrato } from '../ui/TipoContrato'
import { useState, useMemo } from 'react'
import { limpiarTexto } from '../../lib/textoVisible'
import { QueryState } from '../ui/QueryState'
import { DataTable } from '../ui/DataTable'
import { ContractDetail } from '../ui/ContractDetail'
import { Methodology } from '../ui/Methodology'
import { Modulo, Cifra } from '../ui/Tarjetas'
import {
  FraseControl, BarraReparto, BarraCrecimiento, CifraAlerta, LineaContratista, dur, ErrorResumen,
} from './PiezasAlerta'
import { Selector } from '../ui/Selector'
import { useFilters } from '../../context/FiltersContext'
import {
  useAdicionesTiempo, usePrevalenciaAdicionTiempo, useAdicionesCosto, useAdicionesAmbas,
} from '../../hooks/useAdiciones'
import { formatCOP, formatCOPCorto, formatPct, humanDuration } from '../../lib/formatters'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { FuenteBadge } from '../ui/FuenteBadge'
import { Link } from 'react-router-dom'
import { PESTANAS_RANKINGS } from '../../lib/pestanas'
import { useAdicionesPrecalculadas, useAdicionesPorAmbito, claveAmbitoAdiciones } from '../../hooks/useAdicionesPrecalculadas'

function PctBadge({ pct }) {
  if (pct == null) return <span className="text-textSecondary">—</span>
  let tone = 'text-textSecondary'
  if (pct > 200) tone = 'text-danger font-bold'
  else if (pct > 100) tone = 'text-danger'
  else if (pct > 50) tone = 'text-warning'
  // formatPct y no el número a secas: "+3964%" aquí y "+3.964%" en Noticias,
  // para el mismo contrato, era el mismo dato escrito de dos formas.
  return <span className={tone}>+{formatPct(pct, 0)}</span>
}

const colEntidad = {
  key: 'entityName',
  header: 'Entidad',
  render: (r) => (
    <div className="max-w-[200px]">
      <div>
        <EnlaceEntidad nombre={r.entityName} />
        {/* Las adiciones de plazo mezclan las dos fuentes: sin la marca, una
            fila de SECOP I se leería con las reglas del sistema que no es. */}
        <FuenteBadge source={r.source} />
      </div>
      <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
    </div>
  ),
}
const colContratista = {
  key: 'contractorName',
  header: 'Contratista',
  render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
}

/* ------------------------------ POR TIEMPO ------------------------------ */

const nf = (x) => (x ?? 0).toLocaleString('es-CO')

export function AdicionesTiempo() {
  const { filters } = useFilters()
  const [orden, setOrden] = useState('dias')
  const query = useAdicionesTiempo(filters, 50, orden)
  const prevalencia = usePrevalenciaAdicionTiempo(filters)
  const lugar = filters.city || filters.department || 'Colombia'
  const p = prevalencia.data

  // La cifra grande de cada contrato es cuánto se alargó, con la barra de lo
  // pactado frente a lo añadido.
  const tarjeta = (r) => (
    <div>
      <CifraAlerta tono="text-warning" resto={r.pctAdicion != null ? 'de plazo' : 'añadidos al plazo'}>
        {r.pctAdicion != null ? `+${formatPct(r.pctAdicion, 0)}` : `+${dur(r.diasAcumulados)}`}
      </CifraAlerta>
      <BarraCrecimiento base={r.plazoOriginal} extra={r.diasAcumulados} fmt={dur} />
      <p className="m-0 mt-1.5 text-nota text-textSecondary leading-snug">
        {r.prorrogas > 1 && <>En <b className="font-semibold text-textPrimary">{r.prorrogas}</b> prórrogas · </>}
        Valor <b className="font-semibold text-textPrimary">{formatCOPCorto(r.contractValue)}</b>
        {r.valorOriginal > 0 && r.adicionValor > 0 && <> (creció +{formatPct(r.pctValor, 0)})</>}
        {r.posibleError && <> · posible error de registro</>}
      </p>
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    colEntidad,
    colContratista,
    {
      key: 'contractValue',
      header: 'Valor',
      className: 'text-right tabular-nums',
      // El valor de arriba es el ACTUAL, ya con adiciones. Solo dice algo si se
      // ve desde cuánto partió: "$280 mil millones" no distingue un contrato que
      // se firmó así de uno que creció un 56%.
      render: (r) => (
        <span>
          {formatCOP(r.contractValue)}
          {r.valorOriginal > 0 && r.adicionValor > 0 && (
            <span className="block text-micro text-textSecondary font-normal">
              desde {formatCOP(r.valorOriginal)} · +{formatPct(r.pctValor, 0)}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'plazoOriginal',
      header: 'Plazo original',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => {
        if (r.plazoOriginal == null) return '—'
        const h = humanDuration(r.plazoOriginal)
        return (
          <span>
            {r.plazoOriginal.toLocaleString('es-CO')} d
            {h && <span className="block text-micro text-textSecondary">{h}</span>}
          </span>
        )
      },
    },
    {
      key: 'diasAcumulados',
      header: 'Días añadidos',
      className: 'text-right tabular-nums whitespace-nowrap',
      // Reconstruido desde el HISTORIAL, no el campo `dias_adicionados`, que
      // declara una sola de las prórrogas. Ver plazoDelContrato.
      render: (r) => {
        const h = humanDuration(r.diasAcumulados)
        return (
          <span className="text-warning font-medium">
            +{r.diasAcumulados?.toLocaleString('es-CO')}
            {h && <span className="block text-micro text-textSecondary font-normal">{h}</span>}
            {r.prorrogas > 1 && (
              <span className="block text-micro text-textSecondary font-normal">
                en {r.prorrogas} prórrogas
              </span>
            )}
            {r.posibleError && (
              <span className="block text-micro text-textSecondary font-normal">
                posible error de registro
              </span>
            )}
          </span>
        )
      },
    },
    {
      key: 'pct',
      header: '% adición',
      className: 'text-right tabular-nums',
      render: (r) => <PctBadge pct={r.pctAdicion} />,
    },
  ]

  return (
    <>
      <Modulo pregunta={`¿Qué contratos de ${lugar} alargaron su plazo?`} tono="warning" icono="reloj">
        <ErrorResumen q={prevalencia} />
        {prevalencia.isLoading ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : p && (
          <>
            <Cifra tono="warning">{nf(p.total)}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">contratos con adición de plazo en SECOP II, según cuánto se alargaron:</p>
            <BarraReparto partes={[
              { k: 'a', label: 'Hasta 50%', v: p.total - p.mas50, color: 'bg-warning/35' },
              { k: 'b', label: '50% a 100%', v: p.mas50 - p.mas100, color: 'bg-warning/60' },
              { k: 'c', label: '100% a 200%', v: p.mas100 - p.mas200, color: 'bg-warning' },
              { k: 'd', label: 'Más de 200%', v: p.mas200, color: 'bg-danger' },
            ]} />
          </>
        )}
      </Modulo>
      <FraseControl className="mt-4">
        <span>{query.data ? `Los ${nf(query.data.length)}` : 'Los contratos'}</span>
        <Selector id="adt-orden" etiqueta="Ordenar por" value={orden} onChange={setOrden}
          opciones={[['dias', 'con más días añadidos'], ['valor', 'de mayor valor']]} />
      </FraseControl>
      <Methodology>
        En <strong>SECOP II</strong> los días no se leen del campo{' '}
        <code>dias_adicionados</code>, porque <strong>no acumula</strong>: declara una sola
        prórroga —en un contrato con siete, decía 30 días de los 1.045 reales—. Se
        reconstruye desde el <strong>historial de modificaciones</strong>, que dice en qué
        fecha quedaba el contrato después de cada una: la fecha de fin con la que se firmó
        sale de ahí, y los días añadidos son la diferencia hasta la fecha de fin actual.
        Tampoco se suman los días que declara cada modificación: el dataset{' '}
        <strong>repite la misma prórroga</strong> en varias, y sumarlas contaba de más. En{' '}
        <strong>SECOP I</strong> no hay historial que cruzar, así que se usa su campo
        directo (<code>tiempo_adiciones_en_dias</code>). <strong>La lista mezcla las
        dos</strong>, y las filas de SECOP I van marcadas.
        <br />
        <br />
        <strong>El conteo de arriba, en cambio, es solo de SECOP II</strong>, y conviene
        saber por qué: contar cuántos superan cada umbral obliga a recorrer los 6,4
        millones de registros de SECOP I, y eso tarda <strong>casi dos minutos</strong> en
        el ámbito nacional. Traer los cincuenta de mayor adición, que es lo que se ve en
        la tabla, tarda 139 milisegundos. Preferimos declarar esa diferencia a esconderla
        o a que la cifra mida cosas distintas según el filtro que tengas puesto.
        <br />
        <br />
        El <strong>plazo original</strong> es de la fecha de inicio a esa fecha de fin
        reconstruida, así que las dos cifras cuadran con las fechas del contrato: plazo
        original + días añadidos = fin − inicio. Un <strong>guion</strong> significa que el
        registro no cuadra consigo mismo y ahí no sabemos el plazo, en vez de publicar un
        número inventado. El <strong>% de adición</strong> es días añadidos ÷ plazo
        original. Colores: ámbar &gt;50%, rojo &gt;100%, rojo intenso &gt;200%. Se excluyen
        valores mayores a 3.650 días (errores de digitación) y los contratos de{' '}
        <strong>valor $0</strong>, aquí y en el conteo de arriba: son convenios sin
        recursos —préstamo de un inmueble, cooperación entre instituciones— y alargarlos
        no compromete dinero público. Siguen apareciendo en Investigar.{' '}
        <strong>Pulsa un contrato para ver el detalle y el historial completo de
        modificaciones.</strong>
        <br />
        <br />
        Las cifras de prevalencia (cuántos superan cada umbral) son{' '}
        <strong>acumulativas, no excluyentes</strong>: un contrato con 300% de adición está
        contado en las tres. Antes existía una pestaña aparte ("Adición de tiempo
        excesiva") con un selector que producía tres listas casi idénticas —al ser
        umbrales acumulativos, el tope de cada una eran los mismos casos extremos—; se
        unificó aquí, dejando la lista completa siempre visible.
      </Methodology>
      {/* Pareja de esta pestaña en Rankings: aquí cada fila es UN contrato;
          allá se compara a los actores entre sí. Sin el enlace, dar con la
          otra mitad dependía de acordarse de que existe. */}
      <p className="mt-2 text-nota text-textSecondary max-w-2xl">
        ¿Qué contratista prorroga más seguido?{' '}
        <Link to={`/rankings?t=${PESTANAS_RANKINGS.ejecucion}`} className="text-primary font-semibold enlace-sutil">
          Quién más prorroga, en Rankings →
        </Link>
      </p>

      <div className="mt-4">
        <QueryState query={query} empty="No hay contratos con adición de tiempo con estos filtros.">
          {(rows) => (
            <DataTable
              columns={columns}
              rows={rows}
              keyField="id"
              renderDetail={(row) => <ContractDetail contract={row} />}
              cuerpoTarjeta={tarjeta}
            />
          )}
        </QueryState>
      </div>
    </>
  )
}

/* ------------------------------- POR COSTO ------------------------------ */

// Cómo ordenar la lista de adiciones de presupuesto. Todo llega al cliente, así
// que se reordena sin volver a consultar la API.
const ORDENES_COSTO = {
  adicion: { label: 'Mayor adición ($)', fn: (a, b) => b.adicion - a.adicion },
  pct: { label: 'Mayor % de adición', fn: (a, b) => b.pctAdicion - a.pctAdicion },
  valor: { label: 'Mayor valor', fn: (a, b) => b.contractValue - a.contractValue },
}

export function AdicionesCosto() {
  const { filters } = useFilters()
  const [orden, setOrden] = useState('adicion')
  const query = useAdicionesCosto(filters)

  const filas = useMemo(() => {
    const base = query.data?.adiciones ?? []
    return [...base].sort(ORDENES_COSTO[orden].fn)
  }, [query.data, orden])
  const lugar = filters.city || filters.department || 'Colombia'
  const sumaAdicion = filas.reduce((s, r) => s + (r.adicion || 0), 0)
  // El total del lugar sale del cálculo diario (todas las entidades, no solo
  // la lista). Si el archivo aún no lo trae, se cae a la suma de la lista y la
  // frase lo dice.
  const hayAmbito = !!claveAmbitoAdiciones(filters)
  const ambito = useAdicionesPorAmbito(filters)
  const nacional = useAdicionesPrecalculadas()
  const total = hayAmbito ? ambito.data?.total : nacional.data?.nacional
  const cargandoTotal = hayAmbito ? ambito.isLoading : nacional.isLoading
  const REF = { adjudicado: 'Adjudicado', cuantia: 'Pactado' }

  const tarjeta = (r) => (
    <div>
      <CifraAlerta tono="text-warning" resto="de valor">+{formatPct(r.pctAdicion, 0)}</CifraAlerta>
      <BarraCrecimiento
        base={r.valorOriginal}
        extra={r.adicion}
        fmt={formatCOPCorto}
        etiquetaBase={REF[r.referencia] ?? 'Precio base'}
        etiquetaExtra="Añadido"
      />
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    colEntidad,
    colContratista,
    {
      key: 'valorOriginal',
      header: 'Valor original',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => (
        <div>
          <div>{formatCOP(r.valorOriginal)}</div>
          {/* Tres referencias, no dos: SECOP I no tiene proceso que cruzar, su
              valor original es la cuantía pactada del propio contrato. Antes
              esto era un ternario y cualquier valor nuevo caía en "precio base",
              que habría etiquetado mal cada fila de SECOP I. */}
          <div className="text-micro text-textSecondary">
            {{ adjudicado: 'adjudicado', cuantia: 'valor pactado' }[r.referencia]
              ?? 'precio base'}
          </div>
        </div>
      ),
    },
    {
      key: 'contractValue',
      header: 'Valor actual',
      className: 'text-right tabular-nums',
      render: (r) => formatCOP(r.contractValue),
    },
    {
      key: 'adicion',
      header: 'Adición',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => (
        <span className="text-danger font-medium">+{formatCOP(r.adicion)}</span>
      ),
    },
    {
      key: 'pct',
      header: '% adición',
      className: 'text-right tabular-nums',
      render: (r) => <PctBadge pct={r.pctAdicion} />,
    },
  ]

  return (
    <>
      <Modulo pregunta={`¿Qué contratos de ${lugar} costaron más de lo pactado?`} tono="warning" icono="billete">
        {cargandoTotal ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : total?.conAdicion > 0 ? (
          <>
            <Cifra tono="warning">{total.conAdicion.toLocaleString('es-CO')}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">
              contratos de SECOP II costaron más de lo pactado: <b className="font-bold">{formatPct((total.conAdicion / total.evaluables) * 100, 1)}</b> de
              los que se pueden comparar. Entre todos sumaron{' '}
              <b className="font-extrabold text-warning whitespace-nowrap">{formatCOPCorto(total.adicion)}</b> después de la firma.
            </p>
          </>
        ) : query.data && (
          <>
            <Cifra tono="warning">{formatCOPCorto(sumaAdicion)}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">
              añadidos después de la firma solo en los <b className="font-bold">{filas.length.toLocaleString('es-CO')}</b> contratos de la lista de abajo.
            </p>
          </>
        )}
      </Modulo>
      <FraseControl className="mt-4">
        <span>Ordenados por</span>
        <Selector id="adc-orden" etiqueta="Ordenar por" value={orden} onChange={setOrden}
          opciones={Object.entries(ORDENES_COSTO).map(([v, o]) => [v, o.label.toLowerCase()])} />
      </FraseControl>
      <Methodology>
        <strong>Adición = valor actual del contrato − valor original.</strong>{' '}
        En <strong>SECOP II</strong> el valor original hay que ir a buscarlo al proceso, y
        sale de dos referencias según la modalidad: el <strong>valor adjudicado</strong> en
        procesos competitivos (exacto), o el <strong>precio base</strong> del proceso en
        contratación directa (donde no existe adjudicación porque no hubo competencia).
        En <strong>SECOP I</strong> no hace falta cruzar nada: lo pactado y lo vigente
        están en el mismo registro, y la referencia es el <strong>valor pactado</strong>{' '}
        del contrato. Cada fila indica cuál se usó, y las de SECOP I van marcadas.
        <br />
        <br />
        Las dos fuentes pasan por las <strong>mismas guardas</strong>, que en SECOP I
        importan más porque su campo de valor no tiene los controles del sistema nuevo. Se
        descartan los contratos cuyo valor es un múltiplo exacto de 10 del original
        (×100, ×1.000, ×10.000): no son adiciones sino errores de digitación, y los
        mostramos aparte en <strong>Errores en SECOP</strong>.
      </Methodology>
      {/* Pareja de esta pestaña en Rankings: aquí cada fila es UN contrato;
          allá se compara a los actores entre sí. Sin el enlace, dar con la
          otra mitad dependía de acordarse de que existe. */}
      <p className="mt-2 text-nota text-textSecondary max-w-2xl">
        ¿Qué entidad adiciona más presupuesto?{' '}
        <Link to={`/rankings?t=${PESTANAS_RANKINGS.adiciones}`} className="text-primary font-semibold enlace-sutil">
          Quién más adiciona, en Rankings →
        </Link>
      </p>

      <div className="mt-4">
        <QueryState query={query} empty="Sin adiciones de costo detectables con estos filtros.">
          {(data) =>
            data.adiciones.length === 0 ? (
              <div className="py-12 text-center text-textSecondary">
                Sin adiciones de costo detectables con estos filtros.
              </div>
            ) : (
              <DataTable
                columns={columns}
                rows={filas}
                keyField="id"
                renderDetail={(row) => <ContractDetail contract={row} />}
                cuerpoTarjeta={tarjeta}
              />
            )
          }
        </QueryState>
      </div>
    </>
  )
}


/* --------------------- POR TIEMPO **Y** PRESUPUESTO --------------------- */

const ORDENES_AMBAS = {
  adicion: { label: 'Más plata', fn: (a, b) => b.adicion - a.adicion },
  dias: { label: 'Más días', fn: (a, b) => (b.daysAdded || 0) - (a.daysAdded || 0) },
  pct: { label: 'Más creció', fn: (a, b) => b.pctAdicion - a.pctAdicion },
}

// La intersección de las dos alertas anteriores. Se muestra aparte y no como
// una columna más porque la pregunta que responde es distinta: no "dónde se
// adiciona" sino "dónde lo pactado no correspondía ni al plazo ni al
// presupuesto", que es una señal bastante más fuerte que cualquiera de las dos
// por separado.
export function AdicionesAmbas() {
  const { filters } = useFilters()
  const [orden, setOrden] = useState('adicion')
  const query = useAdicionesAmbas(filters)

  const filas = useMemo(() => {
    const base = query.data?.filas ?? []
    return [...base].sort(ORDENES_AMBAS[orden].fn)
  }, [query.data, orden])
  const lugar = filters.city || filters.department || 'Colombia'

  const tarjeta = (r) => (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        <CifraAlerta tono="text-warning" resto="de plazo">+{dur(r.daysAdded)}</CifraAlerta>
        <CifraAlerta tono="text-warning" resto="de valor">+{formatCOPCorto(r.adicion)}</CifraAlerta>
      </div>
      <p className="m-0 mt-1.5 text-nota text-textSecondary leading-snug">
        El valor creció <b className="font-semibold text-textPrimary">+{formatPct(r.pctAdicion, 0)}</b> sobre {formatCOPCorto(r.valorOriginal)}
        {r.prorrogas > 1 && <> · el plazo, en {r.prorrogas} prórrogas</>}
      </p>
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    colEntidad,
    colContratista,
    {
      key: 'daysAdded',
      header: 'Días añadidos',
      className: 'text-right tabular-nums whitespace-nowrap',
      // Del historial real, no de dias_adicionados —ver useAdicionesAmbas—: se
      // dice el campo de SECOP aparte cuando difiere, igual que en "Adiciones
      // de plazo".
      render: (r) => (
        <div>
          <div className="text-warning font-medium">+{nf(r.daysAdded)} días</div>
          <div className="text-micro text-textSecondary">
            {humanDuration(r.daysAdded)}
            {r.prorrogas > 1 && ` · en ${r.prorrogas} prórrogas`}
            {r.daysAddedCampo !== r.daysAdded && ` · SECOP declara +${nf(r.daysAddedCampo)}`}
          </div>
        </div>
      ),
    },
    {
      key: 'adicion',
      header: 'Plata añadida',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => (
        <div>
          <div className="text-danger font-medium">+{formatCOP(r.adicion)}</div>
          <div className="text-micro text-textSecondary">
            sobre {formatCOP(r.valorOriginal)}
          </div>
        </div>
      ),
    },
    {
      key: 'pct',
      header: '% adición',
      className: 'text-right tabular-nums',
      render: (r) => <PctBadge pct={r.pctAdicion} />,
    },
  ]

  return (
    <>
      <Modulo pregunta={`¿Qué contratos de ${lugar} crecieron en plazo y en presupuesto a la vez?`} tono="warning" icono="alerta">
        <ErrorResumen q={query} />
        {query.isLoading ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : query.data && (
          <>
            <Cifra tono="warning">{nf(filas.length)}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">contratos que pidieron más tiempo <b className="font-bold">y</b> más plata.</p>
            <p className="m-0 mt-2 text-nota text-textSecondary">
              Lo uno o lo otro puede ser un imprevisto; las dos cosas a la vez son una señal más fuerte. Adicionar es legal: esto señala dónde mirar, no acusa.
            </p>
          </>
        )}
      </Modulo>
      <FraseControl className="mt-4">
        <span>Ordenados por</span>
        <Selector id="ada-orden" etiqueta="Ordenar por" value={orden} onChange={setOrden}
          opciones={Object.entries(ORDENES_AMBAS).map(([v, o]) => [v, o.label.toLowerCase()])} />
      </FraseControl>

      <Methodology>
        Cruce de las dos alertas anteriores. Un contrato entra aquí si cumple las dos
        cosas: <strong>días añadidos al plazo</strong> (para preseleccionar se usa el
        campo directo de SECOP, con el mismo tope de 3.650 días que descarta la basura
        del registro, pero los días que se <strong>muestran</strong> salen del historial
        real de modificaciones, igual que en "Adiciones de plazo") y{' '}
        <strong>valor actual mayor que el original del proceso</strong>, con el mismo
        criterio de la pestaña de presupuesto —valor adjudicado en procesos
        competitivos, precio base en contratación directa—.
        <br />
        <br />
        Se apartan los mismos casos no creíbles que allí: múltiplos exactos de
        digitación (×100, ×1.000) y crecimientos de más del 500%, que la Ley 80 no
        permite. Y también por abajo: lo que creció <strong>menos del 1%</strong>{' '}
        —unos pesos sobre una base de miles de millones— es redondeo del registro, no
        una adición. Se revisan los contratos de mayor valor entre los que ya tienen
        adición de plazo, así que la lista no es exhaustiva: es la punta por valor.
        <br />
        <br />
        <strong>Cuántos son:</strong> medido sobre el Atlántico, el 5,6% de los
        contratos con valor original conocido creció en las dos dimensiones (7.829 de
        138.913). De los que crecieron en plata, casi la mitad creció también en plazo.
      </Methodology>

      <div className="mt-4">
        <QueryState query={query} empty="Sin contratos que crecieran en las dos dimensiones con estos filtros.">
          {(data) =>
            filas.length === 0 ? (
              <div className="py-12 text-center text-textSecondary">
                Ninguno de los {nf(data.revisados)} contratos con adición de plazo
                revisados creció además en presupuesto con estos filtros.
              </div>
            ) : (
              <>
                <DataTable
                  columns={columns}
                  rows={filas}
                  keyField="id"
                  renderDetail={(row) => <ContractDetail contract={row} />}
                  cuerpoTarjeta={tarjeta}
                />
                {/* Sin esta nota, una lista corta se leería como "aquí casi no
                    pasa", cuando puede ser que no se pudo establecer el valor
                    original de los demás. */}
                <p className="mt-3 text-nota text-textSecondary">
                  De {nf(data.revisados)} contratos con adición de plazo revisados,{' '}
                  {nf(filas.length)} crecieron también en presupuesto.
                  {data.sinValorOriginal > 0 && (
                    <> En {nf(data.sinValorOriginal)} no se pudo establecer el valor
                    original del proceso, así que no se pueden clasificar.</>
                  )}
                </p>
              </>
            )
          }
        </QueryState>
      </div>
    </>
  )
}
