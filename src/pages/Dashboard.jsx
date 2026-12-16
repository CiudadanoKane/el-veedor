import { useState, useCallback, useMemo, createContext, useContext } from 'react'
import { etiquetaModalidad } from '../lib/catalogos'
import { nombreCiudad } from '../lib/nombreLugar'
import { Link, useLocation } from 'react-router-dom'
import { QueryState } from '../components/ui/QueryState'
import { ListaBarra } from '../components/ui/ListaBarra'
import { Segmented } from '../components/ui/Segmented'
import { FilaControl } from '../components/ui/FilaControl'
import { EvolucionMensual } from '../components/ui/EvolucionMensual'
import { MapaColombia } from '../components/ui/MapaColombia'
import { ComparacionCiudades } from '../components/ui/ComparacionCiudades'
import { FuenteCaida } from '../components/ui/FuenteCaida'
import { VideoTutorial } from '../components/ui/VideoTutorial'
import { ElegirLugar } from '../components/ui/ElegirLugar'
import { useFilters } from '../context/FiltersContext'
import { useDashboardStats } from '../hooks/useDashboard'
import { formatCOP, formatCOPCorto, formatCOPFull, pct, formatPct, nContratos } from '../lib/formatters'
import { SECTOR_COLORS } from '../lib/chartTheme'
import { ESTADO_ACTIVO } from '../lib/constants'
import { resumirTipos, SIN_CLASIFICAR } from '../lib/queSeContrata'
import { tasaVencidos } from '../lib/panoramaGeoQueries'
import { Subseccion } from '../components/ui/Seccion'
import { Icon } from '../components/ui/Icon'
import { useConcentracion } from '../hooks/useConcentracion'
import { TONO } from '../lib/tonos'
import { deCada } from '../lib/deCada'
import { useEvolucion } from '../hooks/useEvolucion'
import { useVisto, useContador } from '../hooks/useVisto'
import { RetratoDeLugar, SeguirRevisando } from '../components/ui/RetratoDeLugar'

// Panel que se despliega bajo la fila de la cifra que lo originó.
//
// Es un SEGUNDO nivel, no un hermano de las secciones de la página: se abre
// desde una tarjeta y habla de esa tarjeta. Con el tratamiento de sección
// —regla gruesa y titular grande— competía de igual a igual con "Qué conviene
// mirar", que es quien lo contiene. Subseccion le da regla fina, titular un
// escalón abajo y un h3 real (que además arregla el esquema del documento:
// antes anidaba un h2 dentro de otro h2).
const Detalle = Subseccion

// Regla del Panorama: cada desglose suma lo que dice su tarjeta. Se escribe bajo
// la lista para que quien lea no tenga que sumar para comprobarlo. La tarjeta se
// guarda una vez al día y algunas listas se consultan en vivo, así que puede
// haber una diferencia mínima, y se dice cuando la abreviatura la deja ver.
//
// `descuento` es lo que la tarjeta resta y la lista en vivo no puede restar: las
// filas repetidas de SECOP I, que solo se conocen por lugar.
function Cierre({ suma, total, formato, descuento = 0 }) {
  if (total == null) return null
  const a = formato(suma)
  const b = formato(total)
  const c = formato(descuento)
  return (
    <p className="mt-3 text-micro text-textSecondary/80 leading-snug">
      Las filas suman {a}. La tarjeta dice {b}
      {descuento > 0 ? `, porque descuenta ${c} de filas repetidas en SECOP I.` : '.'}
      {formato(suma - descuento) !== b && ' La diferencia viene de que la tarjeta se actualiza una vez al día.'}
    </p>
  )
}

// Desglose que se puede leer por cantidad de contratos o por cuantía. Cada
// item trae { clave, label, n, valor, nota? }. Reordena en el cliente según la
// vista elegida, así la lista siempre queda en orden descendente de lo que se
// está mirando — nunca a medias.
function DesgloseConteoCuantia({ items, colores }) {
  const [orden, setOrden] = useState('cantidad')
  const porCuantia = orden === 'cuantia'
  const ordenados = [...items].sort((a, b) => (porCuantia ? b.valor - a.valor : b.n - a.n))

  return (
    <>
      <FilaControl etiqueta="Ordenar por:" className="-mt-2 mb-4">
        <Segmented
          value={orden}
          onChange={setOrden}
          options={[
            { value: 'cantidad', label: 'Cantidad' },
            { value: 'cuantia', label: 'Valor contratado' },
          ]}
        />
      </FilaControl>
      <ListaBarra
        apilada
        colores={colores}
        items={ordenados.map((e) => ({
          clave: e.clave,
          label: e.label,
          nota: e.nota,
          color: e.color,
          valor: porCuantia ? e.valor : e.n,
          valorTexto: porCuantia ? formatCOP(e.valor) : undefined,
          secundario: porCuantia
            ? `${nContratos(e.n)}`
            : formatCOP(e.valor),
        }))}
      />
    </>
  )
}

// Las filas que se leen mal sin una aclaración. Van en la fila y no en una nota
// al pie que nadie lee.
const NOTAS_TIPO = {
  80: 'Categoría amplia: incluye contratistas de casi cualquier tema',
  93: 'Incluye programas sociales y comunitarios, como los de primera infancia del ICBF',
  [SIN_CLASIFICAR]: 'Contratos sin un código válido en SECOP',
}

// Las proporciones de los bloques, calculadas igual para el lugar y para el
// país (la referencia). Mismas bases que las tarjetas de siempre.
const SIN_ABIERTAS = new Set()

function indicadores({ generales, mora, ejecucion, cierre }) {
  const g = generales.data
  const recientes = tasaVencidos({
    vencidos: mora.data?.recientes ?? 0,
    vigentes: ejecucion.data?.nVigenteSecop2,
  })
  const baseRiesgo =
    ejecucion.data && mora.data?.valorRecientes != null
      ? ejecucion.data.valorVigenteSecop2 + mora.data.valorRecientes
      : null
  return {
    directa: pct(g?.directa, g?.totalCompetencia),
    valorDirecta: pct(g?.valorDirecta, g?.valorCompetencia),
    recientes,
    riesgo: mora.data?.riesgoRecientes != null ? pct(mora.data.riesgoRecientes, baseRiesgo) : null,
    cierre: cierre.data?.total ? pct(cierre.data.completo, cierre.data.total) : null,
  }
}

export function Dashboard() {
  const { filters, clearFilters, rutaConAmbito } = useFilters()
  // Acordeón: una sola cifra desplegada a la vez. Abrir otra cierra la anterior.
  const [activa, setActiva] = useState(null)

  const alternar = useCallback((clave) => {
    setActiva((prev) => (prev === clave ? null : clave))
  }, [])

  // El hook recibe un conjunto para decidir qué consultas disparar
  const abiertas = useMemo(() => new Set(activa ? [activa] : []), [activa])

  const {
    generales, entidadesActoras, contratistasActores, porEstado, mora,
    ejecucionVencidos, queSeContrata, entidadesMora, porModalidad, cierre, ejecucion, repetidos,
  } = useDashboardStats(filters, abiertas)

  // Referencia nacional: solo se consulta con un lugar elegido (ver indicadores).
  const tieneAmbito = !!(filters.department || filters.city)
  const nacional = useDashboardStats({}, SIN_ABIERTAS, { activo: tieneAmbito })

  // Con un departamento o municipio activo, la página deja de ser el panorama
  // nacional y pasa a ser el retrato de ese lugar: cambia el título, se ocultan
  // los dos gráficos que son siempre nacionales y se añaden el ranking local y
  // las salidas. Antes esto vivía en una sección aparte ("Mi municipio") que
  // repetía la mitad del Panorama y obligaba a elegir entre las dos.
  // Para mostrar: el nombre con tildes (ver nombreLugar.js).
  const lugar = nombreCiudad(filters.city, filters.department) || filters.department
  const hayLugar = !!lugar

  // Solo los contratos En ejecución pueden tener el plazo vencido.
  const enEjecucion = porEstado.data?.enEjecucion
  // El total de vencidos sí se lee contra "En ejecución": dice cuánto de lo que
  // figura activo ya pasó su plazo.
  const pctVencidosNum = pct(mora.data?.total, enEjecucion)
  const pctVencidos = pctVencidosNum != null ? formatPct(pctVencidosNum) : null
  const pctSinPlazoNum = pct(enEjecucion - (ejecucion.data?.nVigenteSecop2 ?? 0), enEjecucion)
  const pctSinPlazo = ejecucion.data && pctSinPlazoNum != null ? formatPct(pctSinPlazoNum) : null

  // "No se pudo medir", en sus dos formas: la fuente contestó mal (isError) o
  // no se pudo ni preguntar (isPaused, sin conexión). Las ocho cifras salen de
  // la misma consulta, así que la condición es una sola.
  const sinFuente = generales.isError || generales.isPaused

  const g = generales.data

  // La fila de SECOP I del desglose por estado: sus estados no equivalen uno a
  // uno a los de SECOP II, y sin esta fila la lista sumaba la mitad de la tarjeta
  // en el total nacional.
  const filaSecop1Estado = g?.tieneSecop1
    ? [{
        clave: 'secop1',
        label: 'SECOP I: sin este desglose',
        n: g.totalSecop1,
        valor: g.valorSecop1,
        color: 'rgb(var(--c-text-soft))',
        nota: 'Sus estados son otros (celebrado, liquidado, terminado) y no equivalen uno a uno a los de SECOP II',
      }]
    : []

  const detalles = {
    cierre: (
      <Detalle
        titulo="¿Cómo terminan los contratos?"
        intro="De cada contrato cuyo plazo ya venció, qué rastro quedó en SECOP."
        metodologia={
          <>
            Solo entran los contratos <strong>cuyo plazo ya terminó</strong>: los vigentes
            no pueden estar cerrados todavía, e incluirlos haría ver mal a quien
            simplemente sigue trabajando.
            <br />
            <br />
            Un contrato cuenta como <strong>bien cerrado</strong> cuando cumple las dos
            cosas: su estado es "Cerrado" o "terminado", <em>y</em> el pago registrado
            cubre el valor del contrato. Cualquiera de las dos por separado no basta —
            un estado actualizado sin pago registrado deja el expediente igual de mudo.
            <br />
            <br />
            <strong>Esto mide el registro, no la ejecución.</strong> Un contrato puede
            haberse ejecutado y pagado impecablemente y figurar aquí como "sin registrar
            pago" porque la entidad nunca subió el dato. No sabemos cuál de los dos pasó,
            y por eso la etiqueta dice "sin registrar" y no "sin pagar". Lo que sí muestra
            es qué proporción de la contratación pública queda sin un cierre verificable.
          </>
        }
      >
        <QueryState query={cierre} empty="Sin contratos con plazo vencido.">
          {(d) => (
            <ListaBarra
              apilada
              total={d.total}
              items={[
                {
                  clave: 'completo',
                  label: 'Cerrado y con el pago completo registrado',
                  valor: d.completo,
                  color: 'rgb(var(--c-success))',
                  nota: 'El expediente quedó completo: es el cierre correcto',
                },
                {
                  clave: 'parcial',
                  label: 'Cerrado, pero con pago parcial',
                  valor: d.parcial,
                  color: 'rgb(var(--c-warning))',
                  nota: 'Se dio por terminado quedando dinero sin desembolsar',
                },
                {
                  clave: 'sinPago',
                  label: 'Cerrado sin registrar ningún pago',
                  valor: d.sinPago,
                  color: 'rgb(var(--c-danger))',
                  nota: 'Imposible en la práctica: casi siempre es el dato que falta, no el pago',
                },
                {
                  clave: 'sinCerrar',
                  label: 'Sigue figurando "en ejecución"',
                  valor: d.sinCerrar,
                  color: 'rgb(var(--c-text-soft))',
                  nota: 'El plazo venció y nadie actualizó el registro',
                },
                {
                  clave: 'otros',
                  label: 'Otros estados o sin valor registrado',
                  valor: d.otros,
                  color: 'rgb(var(--c-border))',
                  nota: 'Suspendidos, modificados, y contratos en $0 donde "pago completo" no significa nada',
                },
              ]}
            />
          )}
        </QueryState>
      </Detalle>
    ),

    contratos: (
      <Detalle
        titulo="¿En qué estado están esos contratos?"
        intro="El total agrupa contratos en etapas distintas. Solo los que están en ejecución pueden tener el plazo vencido. SECOP I va en una sola fila porque su vocabulario de estados es otro."
        metodologia={
          <>
            Quedan excluidos de todas las cifras los <strong>borradores</strong>,{' '}
            <strong>cancelados</strong> y los que siguen en trámite de aprobación,
            porque no representan contratación real.
            <br />
            <br />
            En <strong>SECOP I</strong> tampoco cuentan los registros de prueba (entidad
            "No Definido") ni el convenio de cofinanciación de la Línea 2 del Metro de
            Bogotá, que fija aportes entre la Nación y el Distrito y no contrata a nadie.
            Esa fuente repite un mismo contrato en varias filas, así que cada día medimos
            lo que sobra y lo descontamos del total nacional y de cada lugar. Con filtro de
            entidad o en los listados no se puede descontar, y esas filas siguen dentro.
            <br />
            <br />
            <strong>"En ejecución" no significa que siga vivo.</strong> Es un estado que
            la entidad debe actualizar, y la mayoría de esos contratos ya pasó su plazo. Por
            eso la tarjeta muestra los que tienen el <strong>plazo vigente</strong>, con las
            dos fuentes. Es el valor total de esos contratos, no lo que se gasta este año:
            una concesión a 30 años cuenta completa. SECOP I no tiene ese estado, y su
            "Celebrado" no sirve de reemplazo: casi todos esos contratos terminaron hace
            años.
          </>
        }
      >
        <QueryState query={porEstado} empty="Sin datos de estados.">
          {(data) => {
            const items = [
              ...data.lista.map((e) => ({
                clave: e.estado,
                label: e.estado,
                n: e.n,
                valor: e.valor,
                nota: e.estado === ESTADO_ACTIVO && pctSinPlazo
                  ? `${pctSinPlazo} ya pasó su plazo y sigue así porque nadie cerró el registro`
                  : undefined,
              })),
              ...filaSecop1Estado,
            ]
            return (
              <>
                <DesgloseConteoCuantia colores={SECTOR_COLORS} items={items} />
                <Cierre
                  suma={items.reduce((a, e) => a + e.n, 0)}
                  total={g?.total}
                  formato={(n) => `${nContratos(n)}`}
                />
              </>
            )
          }}
        </QueryState>
      </Detalle>
    ),

    valor: (
      <Detalle
        titulo="¿Qué se contrata?"
        // La cifra exacta al peso vive aquí y no en la tarjeta: en la tarjeta
        // eran diecisiete dígitos que nadie procesa de un vistazo, y ese bloque
        // se lee de reojo. Pero no se pierde —la abreviatura "$1.638,8 B" no
        // debería ser lo único que el lector recibe—.
        intro={
          generales.data?.valor
            ? `En qué se va el dinero, según el tipo de bien o servicio que declaró cada entidad. El total histórico es ${formatCOPFull(generales.data.valor)}, y las filas suman SECOP II y SECOP I.`
            : 'En qué se va el dinero, según el tipo de bien o servicio que declaró cada entidad. Las filas suman SECOP II y SECOP I.'
        }
        metodologia={
          <>
            Cada contrato trae un código <code>UNSPSC</code>, un estándar internacional de
            bienes y servicios. Agrupamos por sus dos primeros dígitos, el segmento. Es la
            clasificación que comparten SECOP II y SECOP I, y por eso estas filas suman lo
            mismo que la tarjeta: los tipos pequeños se juntan en una fila y lo que no trae
            un código válido queda en "Sin clasificar".
            <br />
            <br />
            <strong>El código lo elige la entidad</strong> al registrar el contrato, así que
            mide lo que declaró. "Servicios profesionales" es una categoría amplia: incluye
            contratistas de casi cualquier tema.
            <br />
            <br />
            SECOP II también trae un campo "sector", pero no lo usamos aquí: describe la
            cuenta de la entidad y no el gasto, y SECOP I no lo tiene.
          </>
        }
      >
        <QueryState query={queSeContrata} empty="Sin datos de tipos de contrato.">
          {(data) => (
            <>
              <ListaBarra
                apilada
                colores={SECTOR_COLORS}
                total={g?.valor}
                items={resumirTipos(data.list).map((t) => ({
                  clave: t.segmento,
                  label: t.nombre,
                  valor: t.valor,
                  valorTexto: formatCOP(t.valor),
                  secundario: `${nContratos(t.contratos)}`,
                  // Gris y sin el color de la paleta: no son un tipo más.
                  color:
                    t.segmento === SIN_CLASIFICAR || t.segmento === 'resto'
                      ? 'rgb(var(--c-text-soft))'
                      : undefined,
                  nota: NOTAS_TIPO[t.segmento],
                }))}
              />
              <Cierre
                suma={data.totalValor}
                total={g?.valor}
                formato={formatCOPCorto}
                descuento={hayLugar ? repetidos.valor : 0}
              />
              <Link
                to={rutaConAmbito('/rankings', { t: 'categorias' })}
                className="mt-3 inline-block text-nota font-semibold text-primary enlace-sutil"
              >
                Ver todos los tipos y sus contratos →
              </Link>
            </>
          )}
        </QueryState>
      </Detalle>
    ),

    competencia: (
      <Detalle
        titulo="Por modalidad de contratación"
        intro="Cuánto se adjudica por concurso y cuánto de forma directa, en SECOP II."
        metodologia={
          <>
            Contamos como <strong>sin competencia</strong> las modalidades
            "Contratación directa" y "Contratación Directa (con ofertas)": ahí la
            entidad escoge al contratista sin un concurso abierto.{' '}
            <strong>Que sea directa no la hace irregular</strong> — la ley la permite
            para servicios profesionales, urgencias y otros casos. Lo que importa es
            su <em>peso relativo</em>: cuando la mayoría de los contratos del país
            se adjudica así, vale la pena preguntarse por qué. La "urgencia
            manifiesta" no aparece como modalidad propia en SECOP II: es una causal
            dentro de la contratación directa.
            <br />
            <br />
            <strong>No cuenta los créditos con bancos</strong> (tipo «Crédito»): un
            préstamo a una entidad va siempre por contratación directa porque la ley
            no prevé concurso para eso, y son pocos contratos de valor enorme que
            inflaban el porcentaje del valor. Salen de la cifra y de su base.
            <br />
            <br />
            <strong>Por qué esta cifra es solo de SECOP II.</strong> Buena parte de SECOP I
            figura como "Régimen Especial", que mezcla procesos con y sin competencia.
            Sumarla daría un porcentaje más bajo sin que hubiera más concurso. Por eso
            SECOP I se muestra aparte y nunca se promedia.
          </>
        }
      >
        <QueryState query={porModalidad} empty="Sin datos de modalidad.">
          {(data) => (
            <>
              <DesgloseConteoCuantia
                colores={SECTOR_COLORS}
                items={data.map((m) => ({
                  clave: m.modalidad,
                  label: etiquetaModalidad(m.modalidad),
                  ayuda: m.modalidad,
                  n: m.n,
                  valor: m.valor,
                  nota: /directa/i.test(m.modalidad)
                    ? 'Sin concurso abierto: la entidad escoge al contratista'
                    : undefined,
                }))}
              />
              <Cierre
                suma={data.reduce((a, m) => a + m.n, 0)}
                total={g?.totalCompetencia}
                formato={(n) => `${nContratos(n)}`}
              />
              {g?.creditos > 0 && (
                <p className="mt-2 text-nota text-textSecondary leading-snug">
                  Aparte, {g.creditos.toLocaleString('es-CO')}{' '}
                  {g.creditos === 1 ? 'crédito' : 'créditos'} con bancos por{' '}
                  {formatCOP(g.valorCreditos)}, que no entran en esta cuenta.
                </p>
              )}
              {g?.tieneSecop1 && g.regimenSecop1 > 0 && (
                <p className="mt-2 text-nota text-textSecondary leading-snug">
                  En SECOP I, {formatPct(pct(g.directaSecop1, g.filasSecop1))} figura como
                  contratación directa y {formatPct(pct(g.regimenSecop1, g.filasSecop1))} como
                  régimen especial, que no permite saber si hubo competencia.
                </p>
              )}
            </>
          )}
        </QueryState>
      </Detalle>
    ),

    vencidos: (
      <Detalle
        titulo="¿Cuántos están realmente retrasados?"
        intro={
          mora.data?.total && enEjecucion
            ? `${mora.data.total.toLocaleString('es-CO')} contratos (${pctVencidos} de los que figuran en ejecución) tienen el plazo vencido — pero no todos son retrasos reales.`
            : 'Distribución de los contratos con plazo vencido según su antigüedad.'
        }
        metodologia={
          <>
            Un contrato figura con <strong>plazo vencido</strong> si su estado es "En
            ejecución" y su fecha de fin ya pasó. Pero eso mezcla dos situaciones muy
            distintas: uno vencido hace un mes probablemente está genuinamente
            retrasado, mientras que uno vencido hace cinco años casi con certeza{' '}
            <strong>ya terminó y la entidad nunca actualizó el registro</strong>. Por
            eso la cifra destacada arriba usa solo los vencidos en los últimos 6 meses:
            sumarlo todo bajo la etiqueta "mora" sería exagerar. Los que tienen el pago
            completo no cuentan: ya terminaron, aunque el estado no se haya actualizado.
            <br />
            <br />
            El porcentaje de la tarjeta compara esos vencidos con los contratos activos o
            recién vencidos, es decir, ellos mismos más los que tienen el plazo vigente.
          </>
        }
      >
        <QueryState query={mora} empty="Sin contratos con plazo vencido.">
          {(data) => (
            <ListaBarra
              items={[
                {
                  clave: 'recientes',
                  label: 'Vencidos hace menos de 6 meses',
                  valor: data.recientes,
                  color: 'rgb(var(--c-danger))',
                  nota: 'Muy probablemente retrasos reales y activos',
                },
                {
                  clave: 'medios',
                  label: 'Vencidos entre 6 meses y 1 año',
                  valor: data.medios,
                  color: 'rgb(var(--c-warning))',
                  nota: 'Zona mixta: retrasos largos o registros rezagados',
                },
                {
                  clave: 'antiguos',
                  label: 'Vencidos hace más de 1 año',
                  valor: data.antiguos,
                  color: 'rgb(var(--c-text-soft))',
                  nota: 'Casi siempre contratos terminados que nadie cerró en SECOP',
                },
              ]}
            />
          )}
        </QueryState>

        <h3 className="font-display font-extrabold text-titulo-3 tracking-[-0.02em] mt-8 mb-3">
          Entidades con más contratos vencidos
        </h3>
        <QueryState query={entidadesMora} empty="Sin contratos vencidos.">
          {(data) => (
            <ListaBarra
              total={mora.data?.total}
              items={data.map((e) => ({
                clave: e.entidad,
                label: e.entidad,
                valor: e.n,
                secundario: `${formatCOP(e.riesgo)} sin ejecutar`,
              }))}
            />
          )}
        </QueryState>
      </Detalle>
    ),

    riesgo: (
      <Detalle
        titulo="¿Cuánto se ejecutó de los contratos vencidos hace poco?"
        intro="El pago reportado es la mejor pista sobre si un contrato realmente avanzó."
        metodologia={
          <>
            Comparamos <code>valor_pagado</code> contra <code>valor_del_contrato</code>{' '}
            en los contratos que vencieron en los últimos 6 meses, los mismos de la
            tarjeta. Los vencidos hace más tiempo quedan fuera: casi siempre son contratos
            terminados cuyo registro nadie cerró. <strong>Advertencia importante:</strong>{' '}
            el campo de pago está muy incompleto en SECOP — incluso entre contratos en estado
            "Cerrado", <strong>uno de cada tres reporta $0 pagado</strong>, lo cual es imposible
            en la práctica. Por eso el tercer grupo se llama <em>"sin registro de
            pago"</em> y no <em>"no pagado"</em>: la ausencia de dato no es evidencia
            de que no hubo desembolso. Los contratos con el pago completo no aparecen:
            ya terminaron, y por eso no cuentan como vencidos.
          </>
        }
      >
        <QueryState query={ejecucionVencidos} empty="Sin datos de ejecución.">
          {(data) => (
            <ListaBarra
              items={[
                {
                  clave: 'parcial',
                  label: 'Con pago parcial registrado',
                  valor: data.parcial,
                  color: 'rgb(var(--c-warning))',
                  nota: 'Quedó dinero sin desembolsar: obra o servicio a medias',
                },
                {
                  clave: 'sinDato',
                  label: 'Sin registro de pago',
                  valor: data.sinDato,
                  color: 'rgb(var(--c-text-soft))',
                  nota: 'La entidad no reportó pagos. No significa que no se pagó',
                },
              ]}
            />
          )}
        </QueryState>
      </Detalle>
    ),
  }

  return (
    <div>
      {/* "nacional" explícito en el título y no solo en el subtítulo: con un
          ámbito activo esta misma página se convierte en el retrato de un
          lugar —cambia el título, desaparecen el mapa y la comparación de
          ciudades, que son siempre nacionales—, así que son dos vistas
          distintas y conviene que se llamen distinto de un golpe de vista.

          Sin ámbito lleva el nombre completo; con ámbito, el nombre del lugar
          a secas. No se antepone "Panorama de": el lugar ES el sujeto de esa
          vista, y el subtítulo ya dice de qué va. Es el criterio de un
          periódico: la edición nacional se rotula "Nacional", la local lleva
          el nombre de la ciudad. */}
      {/* Laboratorio (dic 2026): título compacto y sin subtítulo. El
          PageHeader con su entrada ocupaba, junto con el selector de lugar,
          casi media pantalla antes del primer dato; las tarjetas ya dicen de
          qué va cada cosa. */}
      <h1 className="font-display font-extrabold text-textPrimary tracking-[-0.04em] leading-[1.05] text-titulo-1 sm:text-[2.75rem] mb-5">
        {hayLugar ? lugar : 'Panorama nacional'}
      </h1>

      {/* Las ocho cifras salen de una sola consulta (ver useDashboardStats), así
          que basta un aviso para todas —y un solo Reintentar—. Va arriba del
          todo: si la fuente no responde, es lo primero que hay que saber, antes
          que cualquier cifra. */}
      {sinFuente && (
        <FuenteCaida query={generales} lugar={lugar} onQuitarFiltro={clearFilters} />
      )}

      {/* Elegir el lugar va primero que todo lo demás (salvo el aviso de fuente
          caída): para un ciudadano, la vista nacional es la menos útil, y este
          bloque es el gesto que convierte la página en la de su municipio. Se
          quita solo en cuanto hay un lugar elegido. */}
      <ElegirLugar />

      {/* El recorrido en video va después del aviso de fuente caída y antes de
          las cifras: si la fuente está caída eso es lo primero que hay que
          saber, pero por lo demás el video es la puerta de entrada de quien
          llega sin saber qué es esto. */}
      <VideoTutorial />

      <PanoramaPorPreguntas
        {...{
          g, generales, ejecucion, mora, cierre, contratistasActores, entidadesActoras,
          nacional: tieneAmbito ? indicadores(nacional) : null,
          aqui: indicadores({ generales, mora, ejecucion, cierre }),
          activa, alternar, detalles, filters, hayLugar, lugar,
        }}
      />
    </div>
  )
}

// El Panorama ordenado por preguntas (laboratorio, dic 2026).
//
// Cada pregunta se muestra con la forma que mejor la explica, no con una
// tarjeta igual para todas: el tamaño como una barra de lo vivo frente a lo
// histórico, la concentración y la competencia como pares de barras que se
// comparan, los plazos como diez cuadros ("4 de cada 10" se VE) y el registro
// como una barra partida. Los módulos no pesan lo mismo: ocupan distinto
// ancho según cuánto dicen, y el que más se aparta del país lleva una marca.
// Tres tamaños de letra: la pregunta, la cifra y el texto.

// Cada módulo lleva el color de su tema, siempre el mismo: azul para el
// dinero y su reparto, ámbar para la competencia, rojo para los plazos y verde
// para el registro. Fondo apenas teñido y un ícono: se distinguen de un
// vistazo sin gritar. Sin filete de color arriba: pesaba más que el dato.

// Si la tarjeta ya entró en pantalla: lo leen las cifras para contar.
const VistoCtx = createContext(true)

const Modulo = ({ pregunta, marca, tono = 'primary', icono, className = '', children, pie }) => {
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
const Cifra = ({ children, tono = 'primary', grande }) => {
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

// Barra con rótulo a la izquierda y cifra a la derecha; la marca negra es el
// promedio del país. Las barras crecen al aparecer (ver .crecer en index.css).
function Fila({ etiqueta, valor, texto, pais, tenue, tono = 'primary' }) {
  const v = Math.max(0, Math.min(100, valor ?? 0))
  return (
    <div>
      <div className="flex justify-between gap-3 text-cuerpo [&_b]:font-bold">
        <span>{etiqueta}</span>
        <span className="font-bold tabular-nums">{texto ?? formatPct(valor)}</span>
      </div>
      <div className="relative h-3 bg-surface rounded-full mt-1" aria-hidden="true">
        <div
          className={`crecer absolute inset-y-0 left-0 rounded-full ${TONO[tono].barra} ${tenue ? 'opacity-45' : ''}`}
          style={{ width: `${Math.max(v, 0.8)}%` }}
        />
        {pais != null && (
          <div className="absolute -top-1 -bottom-1 w-[3px] rounded-full bg-textPrimary" style={{ left: `calc(${Math.min(100, pais)}% - 1.5px)` }} />
        )}
      </div>
    </div>
  )
}

// Diez cuadros: "4 de cada 10" dibujado. El último se llena en parte para no
// redondear a ojo.
function DiezCuadros({ valor, tono = 'danger' }) {
  if (valor == null) return null
  const llenos = valor / 10
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const f = Math.max(0, Math.min(1, llenos - i))
        return (
          <div key={i} className="relative h-8 flex-1 max-w-[2.25rem] bg-surface rounded-md overflow-hidden">
            <div
              className={`crecer absolute inset-y-0 left-0 ${TONO[tono].barra}`}
              style={{ width: `${f * 100}%`, animationDelay: `${i * 60}ms` }}
            />
          </div>
        )
      })}
    </div>
  )
}

const Leyenda = ({ children }) => <p className="text-nota text-textSecondary mt-2 [&_b]:font-bold [&_b]:text-textPrimary [&_b]:whitespace-nowrap">{children}</p>

// Etiqueta sólida, como un estado: fondo pleno y letra clara en negrita. Para
// lo que conviene ver de un golpe (cómo está frente al país).
const ETIQUETA = {
  primary: 'bg-primary', warning: 'bg-warning', danger: 'bg-danger', success: 'bg-success', gris: 'bg-textSecondary',
}
const Etiqueta = ({ color = 'primary', children }) => (
  <span className={`inline-block align-middle rounded-full px-2.5 leading-6 text-nota font-bold text-bg whitespace-nowrap ${ETIQUETA[color]}`}>
    {children}
  </span>
)

// Frente al país, en puntos. `altoEsMalo`: si más es lo que conviene mirar.
// Menos de 2 puntos de diferencia se lee como "igual al país".
function FrenteAlPais({ valor, pais, altoEsMalo = true }) {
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
const Titular = ({ cifra, tono, frase, etiqueta }) => (
  <div className="mb-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Cifra tono={tono}>{cifra}</Cifra>
      {etiqueta}
    </div>
    <p className="text-cuerpo mt-2 [&_b]:font-bold">{frase}</p>
  </div>
)

// Dos barras alineadas, contratistas arriba y dinero abajo, unidas por una
// banda: de un vistazo se ve que una parte mínima de los contratistas se lleva
// una parte grande del dinero.
function PocosMucho({ pctContr, pctDinero = 50 }) {
  const a = Math.max(pctContr, 0.6)
  return (
    <div aria-hidden="true">
      <div className="flex justify-between text-nota text-textSecondary">
        <span>Contratistas</span>
        <span className="font-bold text-textPrimary tabular-nums">{formatPct(pctContr, 2)}</span>
      </div>
      <div className="relative h-3 bg-surface rounded-full mt-1 overflow-hidden">
        <div className="crecer absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-300" style={{ width: `${a}%` }} />
      </div>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block w-full h-6">
        <polygon points={`0,0 ${a},0 ${pctDinero},10 0,10`} className="fill-primary/15 transition-all duration-300" />
      </svg>
      <div className="relative h-3 bg-surface rounded-full overflow-hidden">
        <div className="crecer absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pctDinero}%` }} />
      </div>
      <div className="flex justify-between text-nota text-textSecondary mt-1">
        <span>Dinero</span>
        <span className="font-bold text-textPrimary tabular-nums">{formatPct(pctDinero, 0)}</span>
      </div>
    </div>
  )
}

// Control para elegir qué parte del dinero mirar: 10%, 20%… 90%. Solo llega
// hasta donde hay cifra (a nivel país el cálculo no alcanza el 90%).
const PARTE = { 50: 'la mitad del dinero', 25: 'la cuarta parte del dinero', 75: 'tres cuartas partes del dinero' }
const parteDelDinero = (p) => PARTE[p] ?? `el ${p}% del dinero`

function DeslizadorParte({ pasos, valor, onCambio }) {
  const i = Math.max(0, pasos.indexOf(valor))
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-3 text-nota text-textSecondary">
        <label htmlFor="parte-dinero" className="font-semibold">Mueve para ver otra parte del dinero</label>
        <span className="font-bold text-primary tabular-nums">{valor}%</span>
      </div>
      <input
        id="parte-dinero"
        type="range"
        min={0}
        max={pasos.length - 1}
        step={1}
        value={i}
        onChange={(e) => onCambio(pasos[Number(e.target.value)])}
        aria-valuetext={parteDelDinero(valor)}
        className="deslizador mt-2 w-full"
      />
      <div className="flex justify-between text-nota text-textSecondary tabular-nums" aria-hidden="true">
        <span>{pasos[0]}%</span><span>{pasos[pasos.length - 1]}%</span>
      </div>
    </div>
  )
}

// Barra con la marca del país rotulada sobre ella, sin leyenda aparte.
function FilaPais({ etiqueta, valor, pais, tono = 'warning' }) {
  const v = Math.max(0, Math.min(100, valor ?? 0))
  const p = pais != null ? Math.max(0, Math.min(100, pais)) : null
  return (
    <div>
      <div className="flex justify-between gap-3 text-cuerpo">
        <span>{etiqueta}</span>
        <span className="font-bold tabular-nums">{formatPct(valor)}</span>
      </div>
      <div className="relative h-3 bg-surface rounded-full mt-1" aria-hidden="true">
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
            País {formatPct(pais)}
          </span>
        </div>
      )}
    </div>
  )
}

// Contratos con el plazo vencido, partidos por cuánto hace que vencieron.
// Enlace a la lista que hay detrás de un tramo de barra, con el ámbito puesto.
function useRutaLista() {
  const location = useLocation()
  return (ruta, params) => {
    const q = new URLSearchParams(location.search)
    for (const [k, v] of Object.entries(params)) q.set(k, v)
    return `${ruta}?${q.toString()}`
  }
}

// Barra partida en la que cada tramo con lista detrás es un enlace: al pasar
// el cursor se apagan los demás, y tocarlo lleva a esos contratos. La leyenda
// repite los mismos enlaces con un blanco más grande para el dedo.
function BarraTramos({ partes, total, alto = 'h-4', redondeo = 'rounded-full', gap = 'gap-[2px]' }) {
  return (
    <div className={`group/barra flex ${alto} ${redondeo} overflow-hidden bg-surface ${gap}`}>
      {partes.map((x) => {
        if (!(x.v > 0)) return null
        const estilo = { width: `${(x.v / total) * 100}%` }
        const clase = `crecer ${x.color} transition-opacity duration-150`
        return x.to ? (
          <Link
            key={x.k}
            to={x.to}
            tabIndex={-1}
            aria-hidden="true"
            title={`Ver ${x.v.toLocaleString('es-CO')} contratos: ${x.label.toLowerCase()}`}
            className={`${clase} group-hover/barra:opacity-40 hover:!opacity-100 cursor-pointer`}
            style={estilo}
          />
        ) : <div key={x.k} aria-hidden="true" className={`${clase} group-hover/barra:opacity-40`} style={estilo} />
      })}
    </div>
  )
}

function AntiguedadVencidos({ d }) {
  const ruta = useRutaLista()
  const total = (d.recientes ?? 0) + (d.medios ?? 0) + (d.antiguos ?? 0)
  if (!total) return null
  const partes = [
    { k: 'recientes', label: 'Menos de 6 meses', v: d.recientes, color: 'bg-danger' },
    { k: 'medios', label: '6 a 12 meses', v: d.medios, color: 'bg-danger/50' },
    { k: 'antiguos', label: 'Más de 1 año', v: d.antiguos, color: 'bg-textSecondary/40' },
  ].map((x) => ({ ...x, to: ruta('/alertas', { t: 'vencidos', rango: x.k }) }))
  return (
    <div className="mt-5">
      <p className="text-nota text-textSecondary mb-1.5">
        Todos los vencidos (<b className="font-bold text-textPrimary">{total.toLocaleString('es-CO')}</b>), según cuánto hace que vencieron. <span className="text-textPrimary font-semibold">Toca un tramo para verlos.</span>
      </p>
      <BarraTramos partes={partes} total={total} />
      <ul className="mt-1 grid grid-cols-3 gap-1 text-nota">
        {partes.map((x) => (
          <li key={x.k}>
            <Link to={x.to} className="block rounded-md -mx-1 px-1 py-1 hover:bg-danger/5 group/l">
              <span className={`inline-block h-2.5 w-2.5 rounded-sm mr-1.5 align-middle ${x.color}`} />
              <b className="font-bold tabular-nums group-hover/l:underline">{(x.v ?? 0).toLocaleString('es-CO')}</b>
              <span className="block text-textSecondary">{x.label}<span aria-hidden="true">{'\u00a0'}→</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Valor firmado por año, en barras sin ejes: da el tiempo a la cifra total sin
// ocupar una sección. SECOP II y SECOP I van apiladas (SECOP I más clara)
// porque juntas son lo contratado ese año; el último año completo va resaltado.
function BarrasPorAnio({ filters }) {
  const { data, secop1 } = useEvolucion(filters, '5a')
  const filas = (data ?? []).map((d) => ({ anio: d.etiqueta, v2: d.valor ?? 0, v1: d.valor1 ?? 0 }))
  if (!filas.length) return <div className="h-24 bg-border/40 rounded-md animate-pulse" />
  const max = Math.max(...filas.map((f) => f.v2 + f.v1), 1)
  return (
    <div>
      <p className="text-nota text-textSecondary mb-2">
        Firmado cada año{secop1.isLoading ? ' (cargando SECOP I…)' : ''}
      </p>
      <div className="flex items-end gap-2 h-24" aria-hidden="true">
        {filas.map((f, i) => {
          const ultimo = i === filas.length - 1
          return (
            <div key={f.anio} className="flex-1 h-full flex flex-col justify-end items-center">
              <span className={`text-[11px] tabular-nums mb-1 whitespace-nowrap ${ultimo ? 'font-bold text-textPrimary' : 'text-textSecondary'}`}>
                {formatCOPCorto(f.v2 + f.v1).replace(/ (billones|mil millones|millones)$/, (m) => ({ ' billones': ' bill.', ' mil millones': ' mil M', ' millones': ' M' })[m])}
              </span>
              <div className="w-full max-w-[3rem] flex flex-col justify-end rounded-t-md overflow-hidden" style={{ height: `${((f.v2 + f.v1) / max) * 100}%` }}>
                {f.v1 > 0 && <div className="bg-primary/35" style={{ height: `${(f.v1 / (f.v2 + f.v1)) * 100}%` }} />}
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

const TONO_DETALLE = { competencia: 'warning', vencidos: 'danger', riesgo: 'danger', cierre: 'success' }

function PanoramaPorPreguntas({
  g, generales, ejecucion, mora, cierre, contratistasActores, entidadesActoras,
  nacional, aqui, activa, alternar, detalles, filters, hayLugar, lugar,
}) {
  const location = useLocation()
  const cargando = generales.isLoading
  const n = (x) => (x == null ? '—' : x.toLocaleString('es-CO'))
  const conc = useConcentracion(filters, contratistasActores.data ?? null)
  const u50 = conc.data?.umbrales?.[50] ?? (conc.data?.k50 ? { k: conc.data.k50, pctContr: conc.data.pctContr50 } : null)
  const [parte, setParte] = useState(50)
  const pasosParte = [10, 20, 30, 40, 50, 60, 70, 80, 90].filter((p) => conc.data?.umbrales?.[p]?.pctContr != null)
  const uParte = (pasosParte.includes(parte) && conc.data?.umbrales?.[parte]) || u50
  const pctParte = uParte === u50 ? 50 : parte

  const enlace = (clave, texto) => {
    const abierta = activa === clave
    return (
      <button
        key={clave}
        type="button"
        onClick={() => alternar(clave)}
        aria-expanded={abierta}
        className="toque inline-flex items-center gap-1 text-nota font-semibold text-primary enlace-visible mr-5"
      >
        {abierta ? 'Ocultar' : texto}
        <Icon name="chevronAbajo" className={`h-3.5 w-3.5 transition-transform duration-200 ${abierta ? 'rotate-180' : ''}`} />
      </button>
    )
  }

  // El desglose se abre como un módulo más, con el color de la tarjeta que lo
  // abrió: así se ve de dónde sale.
  const panel = (claves) =>
    activa && claves.includes(activa) && detalles[activa] ? (
      <div data-tono={TONO_DETALLE[activa] ?? 'primary'} className={`modulo lg:col-span-6 rounded-xl p-5 sm:p-6 ${TONO[TONO_DETALLE[activa] ?? 'primary'].fondo}`}>
        {detalles[activa]}
      </div>
    ) : null

  const vivo = ejecucion.data && g?.valor ? (ejecucion.data.valorVigente / g.valor) * 100 : null

  return (
    <>
      {/* El desglose va en el DOM justo después de su tarjeta: en el teléfono
          queda debajo de ella, y en pantalla ancha ocupa la fila siguiente
          mientras grid-flow-dense sube la tarjeta vecina al hueco de al lado. */}
      <div className="grid lg:grid-cols-6 lg:grid-flow-row-dense gap-3 sm:gap-4">
        <Modulo
          className="lg:col-span-6"
          icono="billete"
          pregunta={`¿Cuánto se contrata${hayLugar ? ` en ${lugar}` : ''}?`}
          pie={<>{enlace('valor', 'Qué se contrata')}{enlace('contratos', 'En qué estado están')}</>}
        >
          {cargando ? <div className="h-9 w-48 bg-border/60 animate-pulse" /> : (
            <div className="grid lg:grid-cols-[auto_1fr_1fr] gap-x-10 gap-y-6 items-end">
              <div>
                <Cifra grande>{formatCOPCorto(g?.valor)}</Cifra>
                <p className="text-cuerpo mt-2">en <b>{n(g?.total)} contratos</b>, en todo el historial de SECOP</p>
              </div>
              <BarrasPorAnio filters={filters} />
              {vivo != null && (
                <div>
                  <Fila etiqueta="Sigue vigente" texto={formatCOPCorto(ejecucion.data.valorVigente)} valor={vivo} />
                  <Leyenda><b>{n(ejecucion.data.nVigente)} contratos</b> con el plazo corriendo; el resto ya terminó.</Leyenda>
                </div>
              )}
            </div>
          )}
        </Modulo>
        {panel(['valor', 'contratos'])}

        <Modulo
          className="lg:col-span-3"
          icono="rankings"
          pregunta="¿En cuántas manos está el dinero?"
          pie={<Link to={`/rankings${location.search}`} className="toque text-nota font-semibold text-primary enlace-visible">Quiénes son →</Link>}
        >
          {u50 && u50.pctContr != null && contratistasActores.data ? (
            <div>
              <Titular
                cifra={`${n(uParte.k)} ${uParte.k === 1 ? 'contratista' : 'contratistas'}`}
                frase={<>se {uParte.k === 1 ? 'lleva' : 'llevan'} <b>{parteDelDinero(pctParte)}</b>. Son el {formatPct(uParte.pctContr, 2)} de los {n(contratistasActores.data)} que contratan con {n(entidadesActoras.data)} entidades.</>}
              />
              <PocosMucho pctContr={uParte.pctContr} pctDinero={pctParte} />
              {pasosParte.length > 1 && <DeslizadorParte pasos={pasosParte} valor={pctParte} onCambio={setParte} />}
              {conc.data?.uno != null && (
                <p className="text-cuerpo mt-4 [&_b]:font-bold">El más grande, solo, se lleva <b>{formatPct(conc.data.uno)}</b> del dinero.</p>
              )}
            </div>
          ) : <div className="h-16 bg-border/60 animate-pulse" />}
        </Modulo>

        <Modulo
          className="lg:col-span-3"
          pregunta="¿Cómo se escoge a quién contratar?"
          tono="warning"
          icono="categorias"
          pie={enlace('competencia', 'Por modalidad')}
        >
          {aqui.directa != null ? (
            <div className="space-y-3">
              <Titular
                tono="warning"
                cifra={formatPct(aqui.directa)}
                frase={<>de los contratos se dan <b>sin concurso</b>.</>}
                etiqueta={<FrenteAlPais valor={aqui.directa} pais={nacional?.directa} />}
              />
              <div className="space-y-2">
                <FilaPais etiqueta="En contratos" valor={aqui.directa} pais={nacional?.directa} />
                <FilaPais etiqueta="En dinero" valor={aqui.valorDirecta} pais={nacional?.valorDirecta} />
              </div>
              <Leyenda>En dinero pesan menos: los contratos sin concurso suelen ser los más pequeños.</Leyenda>
            </div>
          ) : <div className="h-16 bg-border/60 animate-pulse" />}
        </Modulo>
        {panel(['competencia'])}

        <Modulo
          className="lg:col-span-3"
          pregunta="¿Se cumplen los plazos?"
          tono="danger"
          icono="reloj"
          pie={<>{enlace('vencidos', 'Cuánto llevan vencidos')}{enlace('riesgo', 'Cuánto se pagó')}</>}
        >
          {aqui.recientes != null ? (
            <>
              <Titular
                tono="danger"
                cifra={deCada(aqui.recientes)}
                frase={<>contratos en curso ya pasaron su fecha de fin (<b>{formatPct(aqui.recientes)}</b>).</>}
                etiqueta={<FrenteAlPais valor={aqui.recientes} pais={nacional?.recientes} />}
              />
              <DiezCuadros valor={aqui.recientes} />
              {mora.data?.riesgoRecientes != null && (
                <p className="mt-3 text-cuerpo [&_b]:font-bold">
                  <b className="text-danger text-[1.375rem] tracking-[-0.02em]">{formatCOPCorto(mora.data.riesgoRecientes)}</b> sin ejecutar en esos contratos.
                </p>
              )}
              {mora.data && <AntiguedadVencidos d={mora.data} />}
            </>
          ) : <div className="h-16 bg-border/60 animate-pulse" />}
        </Modulo>
        {panel(['vencidos', 'riesgo'])}

        <Modulo
          className="lg:col-span-3"
          pregunta="¿Queda bien registrado lo que termina?"
          tono="success"
          icono="noticias"
          pie={enlace('cierre', 'Cómo se mide')}
        >
          {cierre.data?.total ? (
            <>
              <Titular
                tono="success"
                cifra={formatPct((cierre.data.completo / cierre.data.total) * 100, 0)}
                frase={<>de los contratos que terminaron tienen el <b>cierre completo</b> en SECOP.</>}
                etiqueta={<FrenteAlPais valor={(cierre.data.completo / cierre.data.total) * 100} pais={nacional?.cierre} altoEsMalo={false} />}
              />
              <BarraCierre d={cierre.data} pais={nacional?.cierre} />
            </>
          ) : <div className="h-16 bg-border/60 animate-pulse" />}
        </Modulo>
        {panel(['cierre'])}
      </div>


      <div className="mt-6" />
      {/* En pantalla ancha, la evolución y quién recibe el dinero van lado a
          lado: cada una sola dejaba media pantalla vacía a la derecha. */}
      <div className="grid lg:grid-cols-2 gap-x-4">
        {hayLugar && <RetratoDeLugar lugar={lugar} />}
        <EvolucionMensual filters={filters} className="lg:col-span-2" />
        {hayLugar && <SeguirRevisando lugar={lugar} />}
      </div>
      {!hayLugar && <MapaColombia />}
      {!hayLugar && <ComparacionCiudades />}
    </>
  )
}

// Los contratos que ya terminaron, partidos en cómo quedaron en SECOP.
function BarraCierre({ d, pais }) {
  const ruta = useRutaLista()
  // Solo dos tramos tienen una lista detrás: los cerrados sin pago (Errores) y
  // los que siguen "en ejecución" pasada su fecha (Alertas, todos los vencidos).
  const destino = {
    sinPago: ruta('/errores', { t: 'cerradosinpago' }),
    sinCerrar: ruta('/alertas', { t: 'vencidos', rango: 'todos' }),
  }
  const partes = [
    { k: 'completo', t: 'Cierre completo', v: d.completo, c: 'bg-success' },
    { k: 'parcial', t: 'Pago parcial', v: d.parcial, c: 'bg-success/55' },
    { k: 'sinPago', t: 'Sin pago registrado', v: d.sinPago, c: 'bg-success/25' },
    { k: 'sinCerrar', t: 'Sigue "en ejecución"', v: d.sinCerrar, c: 'bg-warning' },
    { k: 'otros', t: 'Otros', v: d.otros, c: 'bg-border' },
  ]
  return (
    <>
      <BarraTramos
        partes={partes.map((p) => ({ k: p.k, v: p.v, color: p.c, label: p.t, to: destino[p.k] }))}
        total={d.total}
        alto="h-8"
        redondeo="rounded-md"
        gap=""
      />
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-cuerpo">
        {partes.map((p) => {
          const cuerpo = (
            <>
              <span className={`h-3 w-3 rounded-sm shrink-0 ${p.c}`} aria-hidden="true" />
              <span><strong className="tabular-nums">{formatPct((p.v / d.total) * 100, 0)}</strong> {p.t}{destino[p.k] && <span className="text-primary font-semibold" aria-hidden="true">{'\u00a0'}→</span>}</span>
            </>
          )
          return (
            <li key={p.k}>
              {destino[p.k] ? (
                <Link to={destino[p.k]} className="flex items-center gap-2 rounded-md -mx-1 px-1 py-1 hover:bg-success/10 [&:hover_strong]:underline">{cuerpo}</Link>
              ) : <div className="flex items-center gap-2 py-1">{cuerpo}</div>}
            </li>
          )
        })}
      </ul>
      {pais != null && <Leyenda>Cierre completo en el país: <b>{formatPct(pais, 0)}</b>.</Leyenda>}
    </>
  )
}
