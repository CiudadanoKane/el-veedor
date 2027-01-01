import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { limpiarNombre } from '../../lib/textoVisible'
import { FechaCalculo } from '../ui/FechaCalculo'
import { QueryState } from '../ui/QueryState'
import { DataTable } from '../ui/DataTable'
import { Methodology } from '../ui/Methodology'
import { Segmented } from '../ui/Segmented'
import { OpcionesCompactas } from '../ui/Pestanas'
import { FilaControl } from '../ui/FilaControl'
import { useFilters } from '../../context/FiltersContext'
import {
  useEjecucionContratistas, UMBRAL_CONTRATOS, METRICAS,
} from '../../hooks/useEjecucionContratistas'
import { documentoVisible, etiquetaDocumento } from '../../lib/identidad'
import { formatCOP, formatCOPCorto, formatPct, humanDuration, formatFechaCorta } from '../../lib/formatters'
import { SecopLink } from '../ui/SecopLink'
import { detalleProrrogasQueryOptions } from '../../lib/ejecucionContratistas'
import { FilaPais } from '../ui/Tarjetas'

// Índice de ejecución de contratistas.
//
// Mide prórrogas y no incumplimientos de registro, y esa distinción es la que
// hace defendible el índice. Al medirlo aparecieron dos rankings muy distintos:
//
//   "Vencido y nunca cerrado"  → 5 de los 20 peores trabajan con UNA entidad.
//   "Necesitó prórroga"        → los peores trabajan con 23, 35, 57 entidades.
//
// Cerrar un contrato en SECOP es un acto de la entidad, así que el primero mide
// la costumbre de quien registra, no el desempeño de quien ejecuta. Habría sido
// el mismo error de atribuir a un contratista lo que hizo otro. Una prórroga,
// en cambio, es un acuerdo bilateral sobre el trabajo, y un patrón que se
// repite frente a decenas de contratantes distintos ya no se explica por la
// costumbre de uno solo.
function tonoRelativo(valor, referencia) {
  if (valor === 0) return 'text-success font-bold'
  const veces = referencia ? valor / referencia : 0
  if (veces >= 4) return 'text-danger font-bold'
  if (veces >= 2) return 'text-warning font-medium'
  return 'text-textPrimary'
}

// Tarjeta de «Quién más prorroga» en el teléfono.
//  1. La métrica elegida en «Ordenar por», como barra frente al país.
//  2. Cuánto se alargan sus plazos, en una línea: días añadidos por cada 100
//     pactados (una barra para esto no aportaba más que la cifra).
//  3. «Ver detalle»: todos los datos con su nombre completo y de dónde salen,
//     para que se pueda comprobar la cifra sin ir a la tabla de escritorio.
const BARRA_METRICA = {
  prorroga: (r, ref) => ({ etiqueta: 'Con prórroga', detalle: `${n(r.prorrogados)} de ${n(r.total)}`, valor: r.tasaProrroga, pais: ref?.tasaProrroga }),
  cuantia: (r, ref) => ({ etiqueta: 'Dinero prorrogado', detalle: `${formatCOPCorto(r.valorProrrogado)} de ${formatCOPCorto(r.valorTotal)}`, valor: r.tasaCuantia, pais: ref?.tasaCuantia }),
  excesiva: (r, ref) => ({ etiqueta: 'Duplicaron su plazo', detalle: `${n(r.excesivas)} de ${n(r.total)}`, valor: r.tasaExcesiva, pais: ref?.tasaExcesiva }),
}
function n(v) { return (v ?? 0).toLocaleString('es-CO') }

function TarjetaProrroga({ r, metrica, referencia, intensidadPais, filters }) {
  const [abierto, setAbierto] = useState(false)
  const extra = useQuery({ ...detalleProrrogasQueryOptions(r.documento, filters), enabled: abierto && !!r.documento })
  // El detalle se queda en la prórroga, que es de lo que trata el ranking.
  const dias = (d) => `${n(d)} ${d === 1 ? 'día' : 'días'}${d >= 60 ? ` (${humanDuration(d)})` : ''}`
  const filas = [
    ['Contratos con prórroga', `${n(r.prorrogados)} de ${n(r.total)} (${formatPct(r.tasaProrroga, 1)})`],
    extra.data && ['Entidades donde prorrogó', n(extra.data.entidades)],
    r.diasAnadidos != null && ['Días añadidos en total', dias(r.diasAnadidos)],
    r.diasAnadidos != null && r.prorrogados > 0 && ['En promedio, por contrato prorrogado', dias(Math.round(r.diasAnadidos / r.prorrogados))],
  ].filter(Boolean)
  const mayor = extra.data?.mayor
  return (
    <div>
      <FilaPais {...BARRA_METRICA[metrica](r, referencia)} tono="warning" />
      <p className="m-0 mt-2 text-nota text-textSecondary leading-snug">
        Por cada 100 días pactados se añadieron{' '}
        <b className="font-semibold text-textPrimary tabular-nums">{n(Math.round(Math.max(0, r.intensidad ?? 0)))}</b>
        {intensidadPais != null && <> · País: <b className="font-semibold text-textPrimary tabular-nums">{n(Math.round(intensidadPais))}</b></>}
      </p>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="mt-2 text-nota font-semibold text-primary inline-flex items-center gap-1"
      >
        {abierto ? 'Ocultar detalle' : 'Ver detalle'}
        <span aria-hidden="true" className={`text-[9px] transition-transform ${abierto ? 'rotate-180' : ''}`}>▼</span>
      </button>
      {abierto && (
        <div data-sin-clic className="mt-2 pt-2 border-t border-border">
          <dl className="m-0 space-y-1 text-nota">
            {filas.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-textSecondary min-w-0 flex-1">{k}</dt>
                <dd className="m-0 max-w-[55%] font-semibold text-textPrimary tabular-nums text-right">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-2.5 rounded-lg bg-surface px-3 py-2.5 text-nota">
            <p className="m-0 font-semibold text-textPrimary">
              La prórroga más larga{mayor ? <>: <span className="text-warning tabular-nums">{dias(mayor.daysAdded)}</span></> : ''}
            </p>
            {extra.isLoading && <p className="m-0 mt-1 text-textSecondary">Buscando el contrato…</p>}
            {extra.isError && <p className="m-0 mt-1 text-textSecondary">No se pudo consultar el contrato.</p>}
            {mayor && (
              <>
                <p className="m-0 mt-1 text-textSecondary leading-snug line-clamp-2">
                  {mayor.description || mayor.object || 'Sin objeto registrado'}
                </p>
                <p className="m-0 mt-1 text-textSecondary leading-snug">
                  {limpiarNombre(mayor.entityName)} · {formatCOPCorto(mayor.contractValue)}
                  {mayor.startDate && mayor.endDate && <> · {formatFechaCorta(mayor.startDate)} a {formatFechaCorta(mayor.endDate)}</>}
                </p>
                {mayor.processUrl && <div className="mt-1.5"><SecopLink url={mayor.processUrl} /></div>}
              </>
            )}
          </div>
          <p className="m-0 mt-2 text-micro text-textSecondary leading-snug">
            Se cuentan solo los contratos de SECOP II que terminaron hace más de 30 días. En
            los que siguen en curso todavía no se sabe si se van a prorrogar, y en los
            recién terminados puede faltar registrar facturas o prórrogas.
          </p>
        </div>
      )}
    </div>
  )
}

export function IndiceEjecucion() {
  const { filters } = useFilters()
  const [extremo, setExtremo] = useState('peor')
  const [metrica, setMetrica] = useState('prorroga')
  const query = useEjecucionContratistas(filters, extremo, metrica)

  const referencia = query.data?.referencia
  // Días añadidos por 100 pactados en el país: con un lugar elegido no se
  // calcula en vivo (ver ejecucionContratistas.js); se lee del precálculo.
  // Y su fecha, cuando la tabla sale de él (sin lugar elegido).
  const esNacional = !filters.department && !filters.city && !filters.entity
  const precalculo = useQuery({
    queryKey: ['ejecucion', 'precalculo'],
    queryFn: () =>
      fetch('/ejecucion-contratistas.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => ({ intensidad: d?.tablas?.peor?.prorroga?.referencia?.intensidad ?? null, fecha: d?.generadoEn ?? null }))
        .catch(() => null),
    staleTime: Infinity,
    enabled: esNacional || (referencia != null && referencia.intensidad == null),
  })

  const columnaTasa = (clave, conteo, encabezado, refValor, destacada, corto) => ({
    key: clave,
    corto,
    destacar: destacada,
    header: encabezado,
    className: 'text-right tabular-nums',
    render: (r) => (
      <div>
        <div className={destacada ? tonoRelativo(r[clave], refValor) : 'text-textSecondary'}>
          {formatPct(r[clave], 1)}
        </div>
        <div className="text-micro text-textSecondary">
          {r[conteo].toLocaleString('es-CO')} de {r.total.toLocaleString('es-CO')}
        </div>
      </div>
    ),
  })

  const colProrroga = (d) =>
    columnaTasa('tasaProrroga', 'prorrogados', 'Necesitaron prórroga', referencia?.tasaProrroga, d, 'Con prórroga')
  const colExcesiva = (d) =>
    columnaTasa('tasaExcesiva', 'excesivas', 'Plazo más que duplicado', referencia?.tasaExcesiva, d, 'Plazo ×2')

  // La misma prórroga, medida sobre el dinero. Un contratista puede prorrogar
  // pocos contratos y casi toda su cuantía si los grandes son los que se
  // extienden — y esa diferencia es justo lo que la tasa por número esconde.
  const colCuantia = (d) => ({
    key: 'tasaCuantia',
    destacar: d,
    corto: 'Del valor',
    header: 'Del valor contratado',
    className: 'text-right tabular-nums',
    render: (r) => (
      <div>
        <div
          className={
            d ? tonoRelativo(r.tasaCuantia, referencia?.tasaCuantia) : 'text-textSecondary'
          }
        >
          {formatPct(r.tasaCuantia, 1)}
        </div>
        <div className="text-micro text-textSecondary">
          {formatCOP(r.valorProrrogado)} de {formatCOP(r.valorTotal)}
        </div>
      </div>
    ),
  })

  const intensidadPais = referencia?.intensidad ?? precalculo.data?.intensidad
  const tarjeta = (r) => (
    <TarjetaProrroga r={r} metrica={metrica} referencia={referencia} intensidadPais={intensidadPais} filters={filters} />
  )

  const columns = [
    { key: 'rank', header: '#', className: 'text-textSecondary tabular-nums', render: (r) => r._rank },
    {
      key: 'nombre',
      header: 'Contratista',
      render: (r) => (
        <div className="max-w-[280px]">
          <Link
            to={`/contratista/${encodeURIComponent(r.documento)}`}
            className="font-semibold enlace-perfil enlace-visible"
          >
            {limpiarNombre(r.nombre) || '(sin nombre)'}
          </Link>
          <div className="text-nota text-textSecondary">
            {etiquetaDocumento(r.tipoDocumento)}:{' '}
            {documentoVisible(r.documento, r.tipoDocumento)}
          </div>
        </div>
      ),
    },
    // La métrica elegida va primero y con color; las otras dan contexto.
    ...(metrica === 'cuantia'
      ? [colCuantia(true), colProrroga(false), colExcesiva(false)]
      : metrica === 'excesiva'
        ? [colExcesiva(true), colProrroga(false), colCuantia(false)]
        : [colProrroga(true), colCuantia(false), colExcesiva(false)]),
    {
      key: 'intensidad',
      header: 'Días añadidos por 100 pactados',
      corto: 'Días añadidos /100',
      className: 'text-right tabular-nums',
      render: (r) => (
        <span className="text-textPrimary">
          {Math.round(r.intensidad).toLocaleString('es-CO')}
        </span>
      ),
    },
    {
      key: 'tasaSinFacturar',
      header: 'Valor sin facturar',
      corto: 'Sin facturar',
      className: 'text-right tabular-nums',
      render: (r) => (
        <span className={r.tasaSinFacturar >= 50 ? 'text-warning font-medium' : 'text-textPrimary'}>
          {/* El precálculo de antes de este campo no lo trae: raya, no 0. */}
          {r.tasaSinFacturar == null ? '—' : formatPct(r.tasaSinFacturar, 1)}
        </span>
      ),
    },
    {
      // La columna decisiva para leer el resto con honestidad.
      key: 'entidades',
      header: 'Entidades distintas',
      corto: 'Entidades',
      className: 'text-right tabular-nums',
      render: (r) => (
        <span className={r.entidades <= 2 ? 'text-textSecondary' : 'text-textPrimary font-medium'}>
          {r.entidades.toLocaleString('es-CO')}
        </span>
      ),
    },
  ]

  return (
    <div>
      <h2 className="font-display font-extrabold text-titulo-2 tracking-[-0.03em] mb-3">
        {extremo === 'peor' ? 'Más prórrogas' : 'Cumplen el plazo pactado'}
      </h2>
      <FilaControl etiqueta="Mostrar:" className="mb-2">
        <Segmented
          value={extremo}
          onChange={setExtremo}
          options={[
            { value: 'peor', label: 'Más prórrogas' },
            { value: 'mejor', label: 'Menos prórrogas' },
          ]}
        />
      </FilaControl>

      <FilaControl etiqueta="Ordenar por:" className="mb-2">
        <OpcionesCompactas
          value={metrica}
          onChange={setMetrica}
          options={Object.entries(METRICAS).map(([v, m]) => ({ value: v, label: m.label }))}
        />
      </FilaControl>
      {/* Qué mide la cifra destacada y la vara del país, en un solo renglón:
          en dos párrafos dejaban el primer contratista fuera de la pantalla del
          teléfono. La explicación larga quedó en la metodología. */}
      <p className="text-nota sm:text-cuerpo text-textSecondary mb-3 sm:mb-4 max-w-3xl leading-snug">
        {METRICAS[metrica]?.corta}
        {referencia?.[METRICAS[metrica]?.referencia] != null && (
          <>
            {' · '}País:{' '}
            <strong className="font-semibold text-textPrimary">
              {formatPct(referencia[METRICAS[metrica].referencia], METRICAS[metrica].decimales)}
            </strong>
          </>
        )}
      </p>

      <Methodology>
        {METRICAS[metrica]?.explicacion}
        <br />
        <br />
        <strong>Mira siempre la última columna.</strong> Un patrón frente a decenas de
        entidades distintas dice algo del contratista; el mismo patrón frente a una o
        dos dice más de esa relación concreta que de él.
        <br />
        <br />
        Mide <strong>prórrogas de plazo</strong>, no incumplimientos. Es una elección
        deliberada, y la tomamos después de comparar las dos alternativas con los datos:
        al ordenar por "contratos vencidos que nadie cerró", cinco de los veinte peores
        trabajaban con <strong>una sola entidad</strong> — y cerrar un contrato en SECOP
        es un acto de la entidad, no del contratista. Esa métrica mide a quien registra,
        no a quien ejecuta. Al ordenar por prórrogas, los primeros trabajan con 23, 35 o
        57 entidades distintas: un patrón que se repite frente a decenas de contratantes
        ya no se explica por la costumbre de uno solo.
        <br />
        <br />
        <strong>El atraso puede no ser culpa del contratista.</strong> Un predio que no se
        entrega, una licencia que no sale, un pago que la entidad no gira: todo eso obliga
        a prorrogar sin que el contratista tenga nada que ver. Por eso la tabla muestra
        con cuántas entidades distintas ocurre — si se prorroga con todas, apunta a él; si
        solo con una, apunta a esa relación. <strong>Una prórroga tampoco es
        irregular:</strong> la ley las permite y muchas obras las necesitan. Lo que se
        mira aquí es su frecuencia y su magnitud.
        <br />
        <br />
        <strong>Solo entran contratos cuyo dato permite medirlos</strong>, y este filtro
        es la condición para que el índice sea justo: fechas coherentes y posibles, plazo
        terminado hace más de 30 días, valor registrado, y prórrogas menores a diez años. Un contrato con
        fecha de fin en el año 205, o con un valor mil veces mayor por un error de
        digitación, produciría un atraso inventado — y el contratista cargaría con un
        error que cometió la entidad al registrar.
        <br />
        <br />
        <strong>No entran las entidades públicas que otras contratan</strong>, como
        empresas de desarrollo urbano o de servicios: reciben convenios
        interadministrativos, cuyos plazos se ajustan entre entidades del Estado, y
        no son contratistas en el sentido de esta tabla. Es la misma regla de «Quién
        recibe más».
        <br />
        <br />
        Se exige un mínimo de <strong>{UMBRAL_CONTRATOS} contratos evaluables</strong>:
        con uno solo prorrogado la tasa daría 100%. "Días añadidos por 100 pactados" suma
        todos los días de prórroga contra todo el plazo originalmente acordado — 30
        significa que por cada 100 días pactados se añadieron 30.
        <br />
        <br />
        <strong>Conviene comparar las dos primeras columnas.</strong> Una mide qué
        proporción de sus <em>contratos</em> se prorrogó; la otra, qué proporción de su{' '}
        <em>dinero</em>. Cuando difieren mucho, dicen algo que ninguna sola revela: hay
        contratistas que prorrogan el 11% de sus contratos y el 98% de su valor, porque
        lo que se extiende son los grandes. Ordenar por valor contratado saca a la luz a quienes la
        tasa por número deja en mitad de tabla.
        <br />
        <br />
        <strong>"Valor sin facturar"</strong> es la proporción del dinero contratado que no
        tiene facturas aprobadas en SECOP más de 30 días después de terminar el plazo. Es el indicador
        más frágil de la tabla y hay que leerlo con cautela: recoge tanto trabajo que no
        se hizo como facturas que la entidad no registró, y no distinguimos entre los
        dos. Se muestra como contexto, no como cargo.
      </Methodology>

      {/* Pareja de esta vista en la otra sección: aquí "qué contratista
          prorroga más seguido", allá "qué contratos se alargaron más". Mismo
          fenómeno, unidad distinta. */}

      <div className="mt-4">
        <QueryState query={query} empty="Sin contratistas que superen el mínimo de contratos.">
          {(data) =>
            data.contratistas.length === 0 ? (
              <p className="text-lectura text-textSecondary py-8">
                Ningún contratista alcanza los {UMBRAL_CONTRATOS} contratos evaluables con
                estos filtros. Prueba sin filtro geográfico.
              </p>
            ) : (
              <DataTable
                columns={columns}
                rows={data.contratistas.map((c, i) => ({ ...c, _rank: i + 1 }))}
                keyField="_rank"
                cuerpoTarjeta={tarjeta}
              />
            )
          }
        </QueryState>
        {esNacional && query.data && <FechaCalculo fecha={precalculo.data?.fecha} className="mt-3" />}
      </div>
    </div>
  )
}
