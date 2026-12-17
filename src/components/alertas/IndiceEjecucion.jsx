import { useState } from 'react'
import { Link } from 'react-router-dom'
import { limpiarNombre } from '../../lib/textoVisible'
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
import { formatCOP, formatCOPCorto, formatPct } from '../../lib/formatters'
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

export function IndiceEjecucion() {
  const { filters } = useFilters()
  const [extremo, setExtremo] = useState('peor')
  const [metrica, setMetrica] = useState('prorroga')
  const query = useEjecucionContratistas(filters, extremo, metrica)

  const referencia = query.data?.referencia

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

  // En el teléfono, cada contratista es una barra: la métrica elegida frente a
  // la marca del país, con la cantidad detrás, y con cuántas entidades pasó.
  // Las otras tasas («del valor», «días añadidos por 100», «plazo ×2») en
  // nombres cortos no se entendían; siguen en la tabla de escritorio y en la
  // metodología.
  const TARJETA = {
    prorroga: (r) => ({ etiqueta: 'Con prórroga', detalle: `${r.prorrogados.toLocaleString('es-CO')} de ${r.total.toLocaleString('es-CO')}`, valor: r.tasaProrroga, pais: referencia?.tasaProrroga }),
    cuantia: (r) => ({ etiqueta: 'Dinero prorrogado', detalle: `${formatCOPCorto(r.valorProrrogado)} de ${formatCOPCorto(r.valorTotal)}`, valor: r.tasaCuantia, pais: referencia?.tasaCuantia }),
    excesiva: (r) => ({ etiqueta: 'Duplicaron su plazo', detalle: `${r.excesivas.toLocaleString('es-CO')} de ${r.total.toLocaleString('es-CO')}`, valor: r.tasaExcesiva, pais: referencia?.tasaExcesiva }),
  }
  // Los demás datos no se pierden: van debajo como frases cortas, con la cifra
  // en negrita, en vez de rótulos abreviados («Plazo ×2», «Días añadidos /100»)
  // que obligaban a adivinar. Se omite la frase de la métrica que ya está en la barra.
  const n = (v) => v.toLocaleString('es-CO')
  const b = (x) => <b className="font-semibold text-textPrimary tabular-nums">{x}</b>
  const frases = (r) => [
    metrica !== 'prorroga' && <>{b(`${n(r.prorrogados)} de ${n(r.total)}`)} contratos tuvieron prórroga</>,
    metrica !== 'cuantia' && <>{b(formatPct(r.tasaCuantia, 1))} del dinero estuvo en contratos prorrogados</>,
    metrica !== 'excesiva' && <>{b(`${n(r.excesivas)} de ${n(r.total)}`)} más que duplicaron su plazo</>,
    <>{b(n(Math.round(r.intensidad)))} días añadidos por cada 100 pactados</>,
    <>{b(formatPct(r.tasaSinEjecutar, 1))} del valor figura sin ejecutar</>,
    <>Con {b(n(r.entidades))} {r.entidades === 1 ? 'entidad' : 'entidades distintas'}</>,
  ].filter(Boolean)
  const tarjeta = (r) => (
    <div>
      <FilaPais {...TARJETA[metrica](r)} tono="warning" />
      <ul className="m-0 mt-1 p-0 list-none space-y-0.5 text-nota text-textSecondary leading-snug">
        {frases(r).map((f, i) => <li key={i}>{f}</li>)}
      </ul>
    </div>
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
      key: 'tasaSinEjecutar',
      header: 'Valor sin ejecutar',
      corto: 'Sin ejecutar',
      className: 'text-right tabular-nums',
      render: (r) => (
        <span className={r.tasaSinEjecutar >= 50 ? 'text-warning font-medium' : 'text-textPrimary'}>
          {formatPct(r.tasaSinEjecutar, 1)}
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
        ya terminado, valor registrado, y prórrogas menores a diez años. Un contrato con
        fecha de fin en el año 205, o con un valor mil veces mayor por un error de
        digitación, produciría un atraso inventado — y el contratista cargaría con un
        error que cometió la entidad al registrar. Quedan 4.727.389 contratos, el 89% del
        total.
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
        <strong>"Valor sin ejecutar"</strong> es la proporción del dinero contratado que
        SECOP reporta como pendiente de ejecución al terminar el plazo. Es el indicador
        más frágil de la tabla y hay que leerlo con cautela: recoge tanto trabajo que no
        se hizo como registros que la entidad no actualizó, y no distinguimos entre los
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
      </div>
    </div>
  )
}
