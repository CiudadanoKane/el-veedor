// Componentes de cada alerta. Viven aquí y no en una página porque se reparten
// entre dos secciones: las señales sobre la contratación van en Alertas, y las
// de calidad del registro en Errores en SECOP. Son cosas distintas — un
// contrato vencido dice algo de la ejecución; una fecha de fin anterior al
// inicio dice algo de quién llenó el formulario.
import { TipoContrato } from '../ui/TipoContrato'
import { QueryState } from '../ui/QueryState'
import { limpiarTexto } from '../../lib/textoVisible'
import { DataTable } from '../ui/DataTable'
import { ContractDetail } from '../ui/ContractDetail'
import { AlertCard } from '../ui/AlertCard'
import { Modulo, Cifra } from '../ui/Tarjetas'
import { Methodology } from '../ui/Methodology'
import { CifraAlerta, LineaContratista, dur, ErrorResumen } from './PiezasAlerta'
import { useFilters } from '../../context/FiltersContext'
import {
  useFechasInconsistentes, useContratosSinValor, useSinContratista,
  useObraParalizada, useCerradoSinPago,
} from '../../hooks/useAlertas'
import { useAdicionesCosto } from '../../hooks/useAdiciones'
import {
  useCuantiaImposible, useDigitacionFrenteAlPago, useDigitacionFrentePresupuestoSecop1, useValorDesproporcionado,
  usePersonaConValorImposible, useCerosDeMasFrenteAlProceso,
} from '../../hooks/useCuantiaImposible'
import { formatCOP, formatCOPCorto, daysSince, humanDuration, formatFechaCorta } from '../../lib/formatters'

// Cuántas veces el valor original: «×1.000», «×12,5».
const veces = (x) => `×${x.toLocaleString('es-CO', { maximumFractionDigits: x >= 10 ? 0 : 1 })}`
import { etiquetaModalidad, etiquetaTipo } from '../../lib/catalogos'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { FuenteBadge } from '../ui/FuenteBadge'

function diasInconsistencia(r) {
  if (!r.startDate || !r.endDate) return null
  return Math.round(
    (new Date(r.startDate).getTime() - new Date(r.endDate).getTime()) / 86_400_000,
  )
}

export function AlertaFechasInconsistentes() {
  const { filters } = useFilters()
  const { conteo, lista } = useFechasInconsistentes(filters)

  // En el teléfono, la cifra grande es el defecto: cuántos días antes de
  // empezar dice terminar.
  const tarjeta = (r) => {
    const d = diasInconsistencia(r)
    return (
      <div>
        <CifraAlerta resto="antes de empezar">{d != null ? `Termina ${dur(d)}` : 'Fechas invertidas'}</CifraAlerta>
        <p className="m-0 mt-1.5 text-nota text-textSecondary">
          Inicio <b className="font-semibold text-textPrimary">{formatFechaCorta(r.startDate)}</b> · fin{' '}
          <b className="font-semibold text-danger">{formatFechaCorta(r.endDate)}</b> · {formatCOPCorto(r.contractValue)}
        </p>
        <LineaContratista r={r} />
      </div>
    )
  }

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[220px]">
          <div><EnlaceEntidad nombre={r.entityName} /></div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'contractValue',
      header: 'Valor',
      className: 'text-right tabular-nums',
      render: (r) => formatCOP(r.contractValue),
    },
    { key: 'startDate', header: 'Inicio', render: (r) => formatFechaCorta(r.startDate) },
    {
      key: 'endDate',
      header: 'Fin',
      render: (r) => <span className="text-danger">{formatFechaCorta(r.endDate)}</span>,
    },
    {
      key: 'dias',
      header: 'Fin antes de inicio',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => {
        const d = diasInconsistencia(r)
        return d != null ? (
          <span className="text-danger font-medium">{d.toLocaleString('es-CO')} días</span>
        ) : (
          '—'
        )
      },
    },
  ]

  return (
    <AlertCard
      icon="calendario"
      title="Fechas inconsistentes"
      question="¿Qué contratos tienen una fecha de fin anterior a su fecha de inicio?"
      count={conteo.data?.total}
      countQuery={conteo}
      valueAtRisk={
        conteo.data?.valor ? `${formatCOP(conteo.data.valor)} involucrados` : null
      }
      methodology={
        <>
          Detecta contratos cuya fecha de fin es anterior a la de inicio — algo
          lógicamente imposible: un contrato no puede terminar antes de empezar. Casi
          siempre es un <strong>error de registro</strong> de la entidad en SECOP, pero en
          contratos de alto valor merece revisión, pues refleja descuido en la información
          pública o inconsistencias en el expediente. Ordenados de mayor a menor cuantía.{' '}
          <strong>Pulsa un contrato</strong> para ver el detalle.
          <br />
          <br />
          <strong>Esta alerta es solo de SECOP II, y no por falta de ganas.</strong> La
          comprobación se puede hacer igual en SECOP I, se hizo, y devolvió{' '}
          <strong>cero</strong> — no en un municipio: en todo el país. De sus{' '}
          <strong>5.824.905</strong> contratos con las dos fechas registradas,{' '}
          <strong>5.819.005</strong> terminan después de empezar y <strong>5.900</strong>{' '}
          empiezan y terminan el mismo día. Los dos números suman exactamente el total, así
          que no queda ni un solo caso invertido.
          <br />
          <br />
          La conclusión es incómoda para el sistema nuevo: <strong>SECOP I impedía
          registrar una fecha de fin anterior a la de inicio, y SECOP II lo permite</strong>.
          Aquí no falta la fuente vieja; sobra un control en la nueva.
          {' '}(Comprobado en agosto de 2026.)
        </>
      }
    >
      <QueryState query={lista} empty="No se detectaron contratos con fechas inconsistentes.">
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
    </AlertCard>
  )
}

export function AlertaErrorDigitacion() {
  const { filters } = useFilters()
  const digitacionQuery = useAdicionesCosto(filters)
  const imposiblesQuery = useCuantiaImposible(filters)
  const pagoQuery = useDigitacionFrenteAlPago(filters)
  const presupuestoQuery = useDigitacionFrentePresupuestoSecop1(filters)
  const personaQuery = usePersonaConValorImposible(filters)
  const procesoQuery = useCerosDeMasFrenteAlProceso(filters)

  // CUATRO detecciones del mismo problema —el valor registrado no es real— que se
  // muestran juntas y se distinguen en la columna "Motivo":
  //   · Digitación (SECOP II): el valor es ×100/×1.000 el original, o creció
  //     >500%. Sale de cruzar contra el valor del proceso; trae "Valor original".
  //   · Cuantía imposible (ambas fuentes, hoy solo SECOP I): valor absoluto por
  //     encima de lo que un contrato real podría valer (ver useCuantiaImposible).
  //     No tiene "valor original" con qué comparar: es basura pura.
  //   · Ceros de más frente al pago (SECOP II): el valor registrado es una
  //     potencia exacta de diez veces lo PAGADO. Aquí el "valor original" es lo
  //     que de verdad se pagó, que es la comparación que prueba el error.
  //   · Persona natural con valor imposible (SECOP II): un contrato a nombre de
  //     UNA persona por cien mil millones o más.
  const digitacion = digitacionQuery.data?.anomalias ?? []
  const imposibles = (imposiblesQuery.data ?? []).map((c) => ({
    ...c,
    valorOriginal: null,
    motivo: 'Valor imposible',
  }))
  const frenteAlPago = (pagoQuery.data ?? []).map((c) => ({
    ...c,
    valorOriginal: c.valuePaid,
    motivo: 'Ceros de más frente al pago',
  }))
  // La de SECOP I, que no trae pagos: "valor original" es el presupuesto del
  // proceso, los mismos dígitos sin los ceros de más.
  const frentePresupuesto = (presupuestoQuery.data ?? []).map((c) => ({
    ...c,
    valorOriginal: c.valorProceso,
    motivo: 'Ceros de más frente al presupuesto',
  }))
  // Cuarta: una persona natural con un contrato de cien mil millones o más.
  // "Valor original" vuelve a ser lo pagado, que cuando existe es microscópico
  // —4 millones contra 19,81 billones— y remata la prueba.
  const persona = (personaQuery.data ?? []).map((c) => ({
    ...c,
    valorOriginal: c.valuePaid || null,
    motivo: 'Persona natural, valor imposible',
  }))
  // Todas juntas por valor registrado, de mayor a menor. Por bloques de motivo,
  // los de SECOP I quedaban al final de la lista nacional, a 17 "Ver más" de
  // distancia, aunque varios valen más que los de arriba. Las imposibles siguen
  // saliendo primero, porque pasan de 50 billones.
  // Quinta: ceros de más frente al proceso con la adición encima (ver
  // cerosDeMas.js). "Valor original" es el del proceso.
  const frenteAlProceso = (procesoQuery.data ?? []).map((c) => ({
    ...c,
    valorOriginal: c.valorProceso,
    motivo: c.revisadoAMano ? 'Ceros de más, revisado a mano (sin pagos)' : 'Ceros de más frente al proceso',
  }))
  const filas = [
    ...imposibles, ...persona, ...frenteAlPago, ...frenteAlProceso, ...frentePresupuesto, ...digitacion,
  ]
    .sort((a, b) => (b.contractValue || 0) - (a.contractValue || 0))

  // QueryState acepta cualquier objeto con esta forma; se combinan las cuatro
  // consultas en una sola para manejar carga/error/vacío de forma unificada.
  //
  // Salvo la de digitación, que NO detiene la tabla. Es la única que cruza
  // contra el dataset de procesos, y ese cruce puede tardar minutos: se midió
  // en oct 2026 la pestaña colgada más de 80 s en producción con las otras
  // tres ya listas en 1 s. Esta lista es donde se muestra todo lo que las
  // reglas excluyen de las cifras, así que no puede depender de su consulta más
  // lenta: las otras tres se pintan apenas llegan y la digitación se suma
  // después, con aviso (ver `digitacionPendiente`). Si falla, se dice y la
  // tabla sigue.
  const digitacionPendiente = digitacionQuery.isLoading
  // La de SECOP I tampoco detiene la tabla: a nivel nacional tarda ~9 s (medido
  // oct 2026) contra ~1 s de las otras. Con un lugar elegido, menos de 1 s.
  const presupuestoPendiente = presupuestoQuery.isLoading
  const combinada = {
    // Si las tres rápidas no trajeron nada, se espera a la digitación antes de
    // decir "sin valores implausibles": sería falso mientras falte una parte.
    isLoading: imposiblesQuery.isLoading || pagoQuery.isLoading || personaQuery.isLoading
      || procesoQuery.isLoading
      || ((digitacionPendiente || presupuestoPendiente) && filas.length === 0),
    isError: imposiblesQuery.isError || pagoQuery.isError || personaQuery.isError || procesoQuery.isError,
    error: imposiblesQuery.error || pagoQuery.error || personaQuery.error || procesoQuery.error,
    data: filas,
    refetch: () => {
      digitacionQuery.refetch()
      imposiblesQuery.refetch()
      pagoQuery.refetch()
      presupuestoQuery.refetch()
      personaQuery.refetch()
      procesoQuery.refetch()
    },
  }

  // La cifra grande es cuántas veces se infló el valor; si no hay con qué
  // compararlo (valor imposible), el valor registrado mismo.
  const tarjeta = (r) => {
    const x = r.valorOriginal > 0 ? r.contractValue / r.valorOriginal : null
    return (
      <div>
        {x != null && x >= 2 ? (
          <CifraAlerta resto="el valor real">{veces(x)}</CifraAlerta>
        ) : (
          <CifraAlerta resto="registrados">{formatCOPCorto(r.contractValue)}</CifraAlerta>
        )}
        <p className="m-0 mt-1.5 text-nota text-textSecondary">
          {r.valorOriginal > 0 && <>Registrado <b className="font-semibold text-danger">{formatCOPCorto(r.contractValue)}</b> · real <b className="font-semibold text-textPrimary">{formatCOPCorto(r.valorOriginal)}</b> · </>}
          {r.motivo}
        </p>
        <LineaContratista r={r} />
      </div>
    )
  }

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[220px]">
          <div className="text-textPrimary">
            <EnlaceEntidad nombre={r.entityName} />
            <FuenteBadge source={r.source} />
          </div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'valorOriginal',
      header: 'Valor original',
      className: 'text-right tabular-nums',
      render: (r) => (r.valorOriginal == null ? '—' : formatCOP(r.valorOriginal)),
    },
    {
      key: 'contractValue',
      header: 'Valor registrado',
      className: 'text-right tabular-nums',
      render: (r) => <span className="text-danger">{formatCOP(r.contractValue)}</span>,
    },
    {
      key: 'motivo',
      header: 'Motivo',
      className: 'whitespace-nowrap',
      render: (r) => <span className="text-danger font-medium">{r.motivo}</span>,
    },
  ]

  return (
    <AlertCard
      icon="digitos"
      title="Valores implausibles (posible error de digitación)"
      question="¿Qué contratos registran un valor que no puede ser real?"
      count={combinada.isLoading ? null : filas.length}
      countQuery={combinada}
      methodology={
        <>
          Siete patrones de valor que no puede ser real: (1) el valor es{' '}
          <strong>exactamente ×100, ×1.000 o ×10.000</strong> el original del proceso — se
          digitó en unidades equivocadas (ej. un proceso de $450 millones registrado como
          $450.000 millones). Se compara con lo adjudicado y con el precio base, porque a
          veces la coma se corrió también en la adjudicación y solo la base quedó bien; y
          si el precio base respalda el valor, no se marca; (2) el valor creció <strong>más de 500%</strong>, cuando la
          Ley 80 limita las adiciones al 50% del valor inicial; (3){' '}
          <strong>valor imposible</strong>: por encima de <strong>$50 billones</strong>,
          diez veces el contrato real más grande del país — un valor centinela
          (<code>999.999.999.999.999</code>) o ceros de más; (4){' '}
          <strong>ceros de más frente al pago</strong>: el valor registrado es una potencia
          exacta de diez veces lo que la entidad reporta haber pagado — los mismos dígitos
          con la coma corrida. Los dos primeros salen de cruzar contra el valor del proceso
          (SECOP II) y traen "valor original"; el tercero es un umbral absoluto y aparece
          sobre todo en <strong>SECOP I</strong>, cuyo campo de valor no tiene los
          controles de SECOP II; en el cuarto, "valor original" es lo efectivamente pagado.
          <br />
          <br />
          El <strong>quinto</strong> —añadido después, al revisar a mano la pestaña
          «Valor desproporcionado»— es un contrato a nombre de <strong>una persona
          natural por $100 mil millones o más</strong>. Son <strong>18 contratos que
          suman $89,6 billones</strong>, y se leyeron los 18 uno por uno: todos son un
          cargo individual o un alquiler pequeño —«AUXILIAR DE ARCHIVO» por $12,96
          billones, «MÉDICO ESPECIALISTA - ANESTESIÓLOGO» por $300 mil millones,
          «ARRENDAMIENTO DE VEHÍCULO» por $239 mil millones—. Cero falsos positivos sobre
          la población completa. Excluirlos bajó el valor contratado nacional de 974 a{' '}
          <strong>884,4 billones</strong>. La justificación es categórica, no estadística:
          una persona no ejecuta cien mil millones. Y la banda inmediatamente inferior
          confirma que la frontera es real — entre $1.000 y $10.000 millones los objetos
          son plausibles (obras de mitigación, suministro de medicamentos) y varios tienen
          lo pagado igual a lo registrado.
          <br />
          <br />
          La misma lógica, ampliada en oct 2026 a los <strong>honorarios</strong>: un
          contrato de <strong>prestación de servicios a nombre de una persona por $20 mil
          millones o más</strong>. Son oficios individuales —«MÉDICO GENERAL» por $28 mil
          millones, enfermera, abogado, instrumentador quirúrgico— con tarifas de más de mil
          millones al mes, y donde hay pago es un sueldo: $78 millones pagados de «$96 mil
          millones». Quedan fuera los consorcios y uniones temporales y las empresas con NIT
          rotulado como cédula. También se cuenta aquí a quien contrata usando su cédula
          como NIT.
          <br />
          <br />
          El cuarto se añadió en sep 2026 y es el que más pesa: <strong>65 contratos que
          declaraban 72 billones habiendo pagado 8,8 mil millones</strong>. Entre ellos, un
          instituto de antropología que registró $31,6 billones en un contrato de servicios
          de tesorería del que pagó $31,6 millones — y que por eso encabezaba el ranking de
          entidades del país. Excluirlos bajó el valor contratado nacional de 1.046 a{' '}
          <strong>974 billones</strong>. La tolerancia es de una millonésima a propósito:
          un contrato pagado al 1% da razón 100 sin que nada esté mal, así que solo se
          marca cuando los dígitos coinciden. <strong>Su límite:</strong> hace falta un pago
          con el que comparar, y la mitad de los contratos no lo reporta.
          <br />
          <br />
          <strong>SECOP I</strong> no reporta pagos, así que ahí la misma prueba se hace
          contra el <strong>presupuesto con que se abrió el proceso</strong>: un contrato que
          vale exactamente ×100, ×1.000 o más ese presupuesto es el mismo número con ceros de
          más. Se añadió en oct 2026: <strong>1.528 contratos que sumaban 17,6
          billones</strong>, entre ellos un sendero peatonal en San Antero con proceso de
          $851.588.321 registrado como $851.588.262.000, que encabezaba la búsqueda «obras en
          Córdoba». En la tabla, «valor original» es ese presupuesto.
          <br />
          <br />
          El último, añadido en nov 2026: el valor es el del proceso{' '}
          <strong>×100, ×1.000 o ×10.000 más una adición de hasta el 50%</strong>, sin que
          lo pagado ni lo facturado lleguen a la décima parte. La adición posterior sacaba
          estos contratos del múltiplo exacto del primer patrón, y seguían sumando: un
          mantenimiento de la Base Naval No. 6 con proceso de $2.400 millones, registrado en
          $3,48 billones, hacía de su contratista el noveno del país. Son{' '}
          <strong>48 contratos y $10,7 billones</strong>, revisados entre los de $2.000
          millones o más.
          {' '}Todos inflan las estadísticas públicas y se excluyen de las cifras y los
          rankings, salvo los dos primeros patrones, que solo se apartan del cálculo de
          adiciones.{' '}
          <strong>Pulsa un contrato</strong> para ver el detalle.
        </>
      }
    >
      <QueryState query={combinada} empty="Sin valores implausibles detectados con estos filtros.">
        {(rows) => (
          <>
            {digitacionPendiente && (
              <p className="flex items-center gap-2 text-cuerpo text-textSecondary mb-4" role="status">
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                Falta sumar los errores de digitación frente al valor del proceso: ese cruce tarda
                más y se agrega aquí cuando llegue.
              </p>
            )}
            {presupuestoPendiente && (
              <p className="flex items-center gap-2 text-cuerpo text-textSecondary mb-4" role="status">
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                Falta sumar los de SECOP I con ceros de más frente al presupuesto: se agregan aquí
                cuando lleguen.
              </p>
            )}
            {presupuestoQuery.isError && (
              <p className="text-cuerpo text-textSecondary mb-4" role="status">
                No se pudo consultar SECOP I: faltan aquí sus contratos con ceros de más frente al
                presupuesto del proceso.
              </p>
            )}
            {digitacionQuery.isError && (
              <p className="text-cuerpo text-textSecondary mb-4" role="status">
                No se pudo hacer el cruce con el valor del proceso: faltan aquí los errores de
                digitación (×100, ×1.000) y los crecimientos de más de 500%.
              </p>
            )}
            <DataTable
              columns={columns}
              rows={rows}
              keyField="id"
              renderDetail={(row) => <ContractDetail contract={row} />}
            cuerpoTarjeta={tarjeta}
            />
          </>
        )}
      </QueryState>
    </AlertCard>
  )
}

export function AlertaCerradoSinPago() {
  const { filters } = useFilters()
  const { conteo, lista } = useCerradoSinPago(filters)

  const tarjeta = (r) => (
    <div>
      <CifraAlerta resto={`pagado de ${formatCOPCorto(r.contractValue)}`}>$0</CifraAlerta>
      <p className="m-0 mt-1.5 text-nota text-textSecondary">
        Cerrado · terminaba el <b className="font-semibold text-textPrimary">{formatFechaCorta(r.endDate)}</b>
      </p>
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[220px]">
          <div><EnlaceEntidad nombre={r.entityName} /></div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'contractValue',
      header: 'Valor del contrato',
      className: 'text-right tabular-nums',
      render: (r) => formatCOP(r.contractValue),
    },
    {
      key: 'valuePaid',
      header: 'Pago registrado',
      className: 'text-right tabular-nums',
      render: () => <span className="text-danger font-medium">$0</span>,
    },
    { key: 'endDate', header: 'Fecha fin', render: (r) => formatFechaCorta(r.endDate) },
  ]

  return (
    <AlertCard
      icon="billete"
      title="Cerrados sin registrar ningún pago"
      question="¿Qué contratos se dieron por terminados sin que conste un solo peso pagado?"
      count={conteo.data?.total}
      countQuery={conteo}
      valueAtRisk={
        conteo.data?.valor ? `${formatCOP(conteo.data.valor)} sin rastro de pago` : null
      }
      tone="warning"
      methodology={
        <>
          Contratos cuyo estado es <strong>"Cerrado"</strong>, con un valor registrado
          mayor a cero, y que no reportan <strong>ningún pago</strong>. Es una
          contradicción: si de verdad no se pagó nada, el contrato no debería figurar como
          cerrado sino como cancelado.
          <br />
          <br />
          <strong>Casi siempre falta el dato, no el pago.</strong> Por eso la alerta se
          llama "sin registrar" y no "sin pagar": no tenemos forma de distinguir un
          contrato que nadie pagó de uno que se pagó y nadie reportó. Esa es exactamente
          la razón por la que importa — mientras el campo esté vacío,{' '}
          <em>nadie puede verificar a dónde fue el dinero</em>, ni siquiera para
          descartar que todo estuvo bien.
          <br />
          <br />
          Es el defecto de registro más extendido del país: <strong>el 34%</strong> de
          todos los contratos cerrados con valor registrado. Ordenados de mayor a menor valor; se
          muestran hasta 100.
        </>
      }
    >
      <QueryState query={lista} empty="No se detectaron contratos cerrados sin pago registrado.">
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
    </AlertCard>
  )
}

export function AlertaContratosSinValor() {
  const { filters } = useFilters()
  const { conteo, lista } = useContratosSinValor(filters)

  const tarjeta = (r) => (
    <div>
      <CifraAlerta resto="registrados">$0</CifraAlerta>
      <p className="m-0 mt-1.5 text-nota text-textSecondary">
        con <b className="font-semibold text-warning">{formatCOPCorto(r.cdpBalance)}</b> de presupuesto reservado (CDP)
        {r.cdpCompartido > 1 && <> · el mismo CDP en {r.cdpCompartido} contratos de esta lista</>}
      </p>
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[220px]">
          <div><EnlaceEntidad nombre={r.entityName} /></div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'contractValue',
      header: 'Valor registrado',
      className: 'text-right tabular-nums',
      render: () => <span className="text-danger font-medium">$0</span>,
    },
    {
      key: 'cdpBalance',
      header: 'Presupuesto (CDP)',
      className: 'text-right tabular-nums whitespace-nowrap',
      render: (r) => (
        <span className="text-warning font-medium">
          {formatCOP(r.cdpBalance)}
          {r.cdpCompartido > 1 && (
            <span className="block text-micro text-textSecondary font-normal">
              el mismo CDP en {r.cdpCompartido} contratos de esta lista
            </span>
          )}
        </span>
      ),
    },
  ]

  return (
    <AlertCard
      icon="billete"
      title="Contratos en $0 con presupuesto comprometido"
      question="¿Qué contratos figuran sin valor, pese a tener recursos reservados?"
      count={conteo.data?.total}
      countQuery={conteo}
      tone="warning"
      methodology={
        <>
          Muchos contratos en $0 son <strong>legítimos</strong>: comodatos (préstamos
          gratuitos), convenios de "aunar esfuerzos" y acuerdos marco donde el valor se
          define en cada orden. Por eso <strong>no marcamos todos los $0</strong>. Esta
          alerta señala solo los que tienen una <strong>contradicción objetiva</strong>:
          la entidad reservó presupuesto mediante un <code>CDP</code> (Certificado de
          Disponibilidad Presupuestal) pero dejó el valor del contrato en cero. Si hay
          plata comprometida, el monto debería estar registrado. Importa porque estos
          contratos desaparecen de cualquier estadística de gasto público. Ordenados por
          monto del CDP; se excluyen CDP con cifras imposibles.{' '}
          <strong>No sumamos los CDP</strong> a propósito: un mismo certificado suele
          amparar varios contratos, así que el total estaría inflado por doble conteo.
          El CDP se muestra por contrato como <em>evidencia de que hay recursos</em>, no
          como el monto exacto de cada uno.
        </>
      }
    >
      <QueryState query={lista} empty="No se detectaron contratos en $0 con presupuesto comprometido.">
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
    </AlertCard>
  )
}

export function AlertaSinContratista() {
  const { filters } = useFilters()
  const { conteo, lista } = useSinContratista(filters)

  // Aquí no hay contratista que enlazar: lo que falta es justamente eso.
  const tarjeta = (r) => (
    <div>
      <CifraAlerta resto="sin contratista identificado">{formatCOPCorto(r.contractValue)}</CifraAlerta>
      <p className="m-0 mt-1.5 text-nota text-textSecondary">
        Contratista registrado: <b className="font-semibold text-danger">{r.contractorName || 'Sin nombre'}</b> · documento{' '}
        <b className="font-semibold text-danger">{r.contractorId || 'sin registrar'}</b>
      </p>
    </div>
  )

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[240px]">
          <div>
            <EnlaceEntidad nombre={r.entityName} />
            <FuenteBadge source={r.source} />
          </div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => (
        <EnlaceContratista
          nombre={r.contractorName || 'Sin nombre'}
          documento={r.contractorId}
          className="text-danger"
        />
      ),
    },
    {
      key: 'contractorId',
      header: 'Identificación',
      // El valor real y no "No Definido" fijo: esa es la etiqueta de SECOP II,
      // pero la alerta también recoge documentos de relleno ('0', 'N/A', ceros)
      // y ahora filas de SECOP I, donde el hueco se llena de otras formas.
      // Escribir siempre lo mismo habría sido inventar el dato que la alerta
      // denuncia que falta.
      render: (r) => (
        <span className="text-danger font-medium">{r.contractorId || 'Sin registrar'}</span>
      ),
    },
    {
      key: 'contractValue',
      header: 'Valor',
      className: 'text-right tabular-nums',
      render: (r) => formatCOP(r.contractValue),
    },
    { key: 'modality', header: 'Modalidad', render: (r) => etiquetaModalidad(r.modality) || '—' },
  ]

  return (
    <AlertCard
      icon="alerta"
      title="Contratos sin contratista identificado"
      question="¿En qué contratos no se sabe quién recibió el dinero público?"
      count={conteo.data?.total}
      countQuery={conteo}
      valueAtRisk={
        conteo.data?.valor ? `${formatCOP(conteo.data.valor)} involucrados` : null
      }
      methodology={
        <>
          SECOP agrupa bajo la etiqueta <code>No Definido</code> los contratos donde no
          quedó registrado el NIT o la cédula del contratista.{' '}
          <strong>No es un error de digitación menor:</strong> en estos contratos es
          literalmente imposible saber a quién le pagó el Estado, ni verificar si esa
          persona o empresa tiene otros contratos, sanciones o vínculos. Un nombre suelto
          sin identificación no permite ningún seguimiento, porque los nombres no están
          normalizados en SECOP. Estos contratos también quedan excluidos del ranking de
          contratistas: al agruparlos por identificación aparecían como un solo
          contratista falso de tamaño enorme. Ordenados de mayor a menor cuantía; se
          excluyen valores con errores de digitación evidentes.
          <br />
          <br />
          <strong>Es la única alerta de esta sección que cubre las dos fuentes</strong>, y
          aquí los conteos sí se suman: no se está midiendo contratación —donde los
          universos de cada sistema difieren y sumarlos engañaría— sino registros mal
          llenados, y un contratista sin identificar lo está igual en SECOP I que en SECOP
          II. Las filas de SECOP I van marcadas.
          {conteo.data?.totalSecop1 > 0 && (
            <>
              {' '}De los {conteo.data.total.toLocaleString('es-CO')} de este ámbito,{' '}
              <strong>{conteo.data.totalSecop1.toLocaleString('es-CO')}</strong> están en
              SECOP I.
            </>
          )}
        </>
      }
    >
      <QueryState query={lista} empty="No se detectaron contratos sin contratista identificado.">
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
    </AlertCard>
  )
}

export function AlertaObraParalizada() {
  const { filters } = useFilters()
  const { conteo, lista } = useObraParalizada(filters)
  const lugar = filters.city || filters.department || 'Colombia'

  const tarjeta = (r) => {
    const d = daysSince(r.endDate)
    return (
      <div>
        <CifraAlerta resto={d != null ? `vencida · fin: ${formatFechaCorta(r.endDate)}` : null}>
          {d != null ? dur(d) : 'Vencida'}
        </CifraAlerta>
        <p className="m-0 mt-1.5 text-nota text-textSecondary leading-snug">
          <b className="font-semibold text-danger">{formatCOPCorto(r.sinEjecutar)}</b> sin ejecutar
          {r.contractValue > 0 && <> de {formatCOPCorto(r.contractValue)}</>}
        </p>
        <LineaContratista r={r} />
      </div>
    )
  }

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[240px]">
          <div><EnlaceEntidad nombre={r.entityName} /></div>
          <div className="text-nota text-textSecondary truncate"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'contractValue',
      header: 'Valor',
      className: 'text-right tabular-nums',
      render: (r) => formatCOP(r.contractValue),
    },
    {
      key: 'sinEjecutar',
      header: 'Sin ejecutar',
      className: 'text-right tabular-nums',
      render: (r) => (
        <span className="text-danger font-medium">{formatCOP(r.sinEjecutar)}</span>
      ),
    },
    { key: 'endDate', header: 'Debió terminar', render: (r) => formatFechaCorta(r.endDate) },
    {
      key: 'dias',
      header: 'Vencida hace',
      className: 'text-right tabular-nums',
      render: (r) => {
        const d = daysSince(r.endDate)
        const h = humanDuration(d)
        return <span className="text-danger font-medium">{h || `${d} días`}</span>
      },
    },
  ]

  return (
    <div>
      <Modulo pregunta={`¿Qué obras de ${lugar} llevan más de seis meses vencidas y con dinero sin ejecutar?`} tono="danger" icono="alerta">
        <ErrorResumen q={conteo} />
        {conteo.isLoading ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : conteo.data && (
          <>
            <Cifra tono="danger">{(conteo.data.total ?? 0).toLocaleString('es-CO')}</Cifra>
            <p className="m-0 mt-2 text-cuerpo">
              {conteo.data.total === 1 ? 'obra paralizada' : 'obras paralizadas'}
              {conteo.data.pendiente > 0 && (
                <>, con <b className="font-extrabold text-danger whitespace-nowrap">{formatCOPCorto(conteo.data.pendiente)}</b> sin ejecutar</>
              )}
              .
            </p>
            <p className="m-0 mt-2 text-nota text-textSecondary">
              Ordenadas por lo que queda sin ejecutar. También están en «Contratos vencidos»: aquí se apartan porque es la señal más fuerte.
            </p>
          </>
        )}
      </Modulo>
      <Methodology>

          Contratos de <strong>tipo Obra</strong> que siguen "En ejecución", cuyo plazo
          venció hace <strong>más de 180 días</strong>, y que además tienen{' '}
          <strong>dinero sin ejecutar</strong>: la obra no terminó, el plazo se venció
          hace rato y quedaron recursos sin gastar.
          <br />
          <br />
          <strong>Sin ejecutar</strong> es el valor del contrato menos lo mayor entre lo
          pagado y lo facturado. No usamos el "valor pendiente" que publica SECOP: lo
          calcula restando solo lo pagado, y el pago casi nunca se registra, así que una
          obra facturada al 100% aparecía sin ejecutar del todo.
          <br />
          <br />
          Solo entran obras con <strong>algún pago o alguna factura registrados</strong>.
          Las que no tienen ninguno —unas dos de cada tres— no dicen si la obra avanzó o
          no; dicen que la entidad no actualizó el registro.
          <br />
          <br />
          Y lo sin ejecutar tiene que ser <strong>al menos el 10% del valor y al menos
          $20 millones</strong>. Por debajo casi siempre es una obra terminada a la que le
          falta registrar la última cuota: antes salían filas con $7 sin ejecutar.
          Ordenadas por monto sin ejecutar. Se excluyen valores con errores de
          digitación evidentes.
          <br />
          <br />
          <strong>Estos contratos también aparecen en "Contratos vencidos"</strong>: están
          todos ahí dentro, porque esta alerta es un filtro más
          estricto sobre esa misma lista. La repetimos aparte a propósito, porque es la
          señal más fuerte que tenemos y esconderla tras un filtro sería desaprovecharla.
        
      </Methodology>
      <div className="mt-4">
      <QueryState query={lista} empty="No se detectaron obras paralizadas con estos filtros.">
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
    </div>
  )
}


// Valor desproporcionado para el tipo de contrato.
//
// La única lista de "Errores en SECOP" que NO corresponde a algo excluido de
// las cifras, y por eso lleva su propia pestaña en vez de sumarse a "Valores
// implausibles": mezclarlas dejaría al lector sin saber cuáles están fuera de
// los totales y cuáles no.
//
// El objeto va COMPLETO y sin recortar, al revés que en el resto de tablas.
// Aquí no es contexto, es la evidencia: "AUXILIAR DE ARCHIVO" por 13 billones
// se juzga solo, y ninguna consulta puede hacer ese juicio por el lector.
export function AlertaValorDesproporcionado() {
  const { filters } = useFilters()
  const query = useValorDesproporcionado(filters)

  const tarjeta = (r) => (
    <div>
      <CifraAlerta resto="por servicios">{formatCOPCorto(r.contractValue)}</CifraAlerta>
      <p className="m-0 mt-1.5 text-nota text-textPrimary line-clamp-3">{r.description || '(sin objeto registrado)'}</p>
      <p className="m-0 mt-1 text-nota text-textSecondary">
        Pagado <b className="font-semibold text-textPrimary">{r.valuePaid ? formatCOPCorto(r.valuePaid) : '—'}</b>
      </p>
      <LineaContratista r={r} />
    </div>
  )

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[200px]">
          <EnlaceEntidad nombre={r.entityName} />
          <div className="text-nota text-textSecondary">{etiquetaTipo(r.contractType)}</div>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Objeto del contrato',
      render: (r) => (
        <div className="max-w-[420px] text-cuerpo text-textPrimary leading-snug">
          {r.description || '(sin objeto registrado)'}
        </div>
      ),
    },
    {
      key: 'contractorName',
      header: 'Contratista',
      render: (r) => <EnlaceContratista nombre={r.contractorName} documento={r.contractorId} />,
    },
    {
      key: 'valuePaid',
      header: 'Pagado',
      className: 'text-right tabular-nums',
      render: (r) => (r.valuePaid ? formatCOP(r.valuePaid) : '—'),
    },
    {
      key: 'contractValue',
      header: 'Valor registrado',
      className: 'text-right tabular-nums',
      render: (r) => <span className="text-danger font-medium">{formatCOP(r.contractValue)}</span>,
    },
  ]

  return (
    <AlertCard
      icon="digitos"
      title="Valor desproporcionado para el tipo de contrato"
      question="¿Qué contratos de servicios registran un valor que no cuadra con lo que contratan?"
      count={query.isLoading ? null : (query.data?.length ?? 0)}
      countQuery={query}
      methodology={
        <>
          Contratos de <strong>prestación de servicios</strong> (y del Decreto 092 de 2017)
          por encima de <strong>$500 mil millones</strong>. Las obras y las concesiones
          quedan fuera a propósito: esas <em>sí</em> pueden valer cientos de miles de
          millones sin que nada esté mal.
          <br />
          <br />
          <strong>Esta lista NO se excluye de ninguna cifra de la plataforma</strong>, y es
          la única de esta sección de la que eso es cierto. La razón: aquí no hay prueba,
          solo sospecha. Se midieron los diez contratos de servicios más grandes del país y
          la frontera no está en ninguna cifra — a $3,3 billones hay uno plausible
          («solución integral logística y tecnológica») y a $2,7 billones uno que es
          evidentemente basura («prestar servicios profesionales en la Secretaría
          General»). Lo que los separa es el <strong>texto del objeto</strong>, que ninguna
          consulta puede leer. Excluir sobre esa base sería publicar un agregado construido
          sobre una corazonada; callarlo sería esconder que alguien registró un{' '}
          <strong>«AUXILIAR DE ARCHIVO» por $13,0 billones</strong>.
          <br />
          <br />
          Por eso el objeto se muestra completo y el juicio queda del lado de quien lee.
          Compara el valor registrado con lo pagado: cuando lo pagado es una fracción
          minúscula —o cero— y el objeto nombra un cargo de una sola persona, casi siempre
          es un error de digitación que nadie corrigió.{' '}
          <strong>Pulsa un contrato</strong> para ver el detalle del contrato.
        </>
      }
    >
      <QueryState query={query} empty="Ningún contrato de servicios supera esa cifra con estos filtros.">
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
    </AlertCard>
  )
}
