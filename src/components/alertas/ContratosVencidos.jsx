import { TipoContrato } from '../ui/TipoContrato'
import { useState } from 'react'
import { limpiarTexto } from '../../lib/textoVisible'
import { Link, useSearchParams } from 'react-router-dom'
import { OBRAS_SUSPENDIDAS } from '../../lib/filtrosInvestigar'
import { QueryState } from '../ui/QueryState'
import { DataTable } from '../ui/DataTable'
import { Semaforo } from '../ui/Semaforo'
import { ContractDetail } from '../ui/ContractDetail'
import { Methodology } from '../ui/Methodology'
import { Modulo, Cifra } from '../ui/Tarjetas'
import { useDashboardStats } from '../../hooks/useDashboard'
import { FraseControl, BarraFiltro, CifraAlerta, LineaContratista, dur, ErrorResumen } from './PiezasAlerta'
import { Selector } from '../ui/Selector'
import { useFilters } from '../../context/FiltersContext'
import { useMora, useMoraDeTipo } from '../../hooks/useMora'
import { formatCOP, formatCOPCorto, daysSince, humanDuration, formatFechaCorta } from '../../lib/formatters'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { facturacion } from '../../lib/facturado'

// Antes era una pestaña propia del menú. Es una alerta como las demás — un
// plazo vencido es exactamente el tipo de patrón que esta sección reúne — así
// que pasó a convivir con ellas en vez de repetirse en dos lugares.
const RANGOS = ['recientes', 'medios', 'antiguos', 'todos']

export function ContratosVencidos() {
  const { filters, rutaConAmbito } = useFilters()
  // Por valor: con "Más antiguos" dentro de los últimos 6 meses, la lista
  // abría con contratos de $7 millones vencidos hace justo 180 días, lo menos
  // interesante de todo (revisión de nov 2026).
  const [orden, setOrden] = useState('valor')

  // El rango viaja en la URL porque otras pantallas necesitan apuntar a uno
  // concreto. El índice de calidad enlaza aquí a los vencidos hace más de un
  // año, y con el filtro por defecto —últimos 6 meses— caía en una lista vacía.
  const [params, setParams] = useSearchParams()
  const pedido = params.get('rango')
  const rango = RANGOS.includes(pedido) ? pedido : 'recientes'

  const cambiarRango = (valor) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (valor === 'recientes') next.delete('rango')
      else next.set('rango', valor)
      return next
    })
  }

  // Solo obras: reemplaza a la pestaña "Obra paralizada" (dic 2026).
  const tipo = params.get('tipo') === 'Obra' ? 'Obra' : ''
  const cambiarTipo = (valor) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (valor) next.set('tipo', valor)
      else next.delete('tipo')
      return next
    })
  }

  // Abre en los que aún no facturan todo; a los demás casi seguro solo les falta
  // el cierre. El Panorama enlaza con factura=todos para que su cifra coincida.
  const factura = ['completa', 'todos'].includes(params.get('factura')) ? params.get('factura') : 'falta'
  const cambiarFactura = (valor) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (valor === 'falta') next.delete('factura')
      else next.set('factura', valor)
      return next
    })
  }

  const [fuente, setFuente] = useState('secop2')
  const esSecop1 = fuente === 'secop1'
  const query = useMora(filters, 100, orden, rango, fuente, tipo, factura === 'todos' ? '' : factura)
  // El resumen sale de la misma consulta del Panorama (y de su caché si se
  // viene de allí): cuántos vencidos hay en cada tramo de antigüedad.
  const { mora: moraTodos, resumenViejo } = useDashboardStats(filters)
  const moraTipo = useMoraDeTipo(filters, tipo)
  const mora = tipo ? moraTipo : moraTodos
  const m = mora.data
  const lugar = filters.city || filters.department || 'Colombia'
  const TRAMOS = {
    recientes: 'hace 1 a 6 meses',
    medios: 'hace 6 a 12 meses',
    antiguos: 'hace más de 1 año',
  }
  const totalTramo = m ? (rango === 'todos' ? m.total : m[rango]) : null
  const completas = m?.facturaronTodo?.[rango] ?? null
  const cifraTramo = factura === 'todos' || completas == null
    ? totalTramo
    : factura === 'completa' ? completas : totalTramo - completas

  // En el teléfono, la cifra grande de cada contrato es cuánto hace que
  // venció; el valor de arriba repetía "Pendiente" en la mayoría.
  const tarjeta = (r) => {
    const d = daysSince(r.endDate)
    const fac = facturacion(r)
    return (
      <div>
        <CifraAlerta resto={d != null ? `vencido · fin: ${formatFechaCorta(r.endDate)}` : null}>
          {d != null ? dur(d) : 'Vencido'}
        </CifraAlerta>
        <p className="m-0 mt-1.5 text-nota text-textSecondary leading-snug">
          {esSecop1 ? (
            <>Valor <b className="font-semibold text-textPrimary">{formatCOPCorto(r.contractValue)}</b></>
          ) : (
            <>
              Valor <b className="font-semibold text-textPrimary">{formatCOPCorto(r.contractValue)}</b>
              {fac && (fac.completa
                ? <> · <b className="font-semibold text-success">ya facturó todo</b></>
                : fac.facturado > 0
                  ? <> · <b className="font-semibold text-textPrimary">{formatCOPCorto(fac.sinFacturar)}</b> sin facturar</>
                  : <> · sin facturas registradas</>)}
            </>
          )}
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
        <div className="max-w-[200px]">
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
    // SECOP I no reporta ejecución financiera (ver ROADMAP.md sección 8): la
    // columna "Sin facturar" no existe para esa fuente y se oculta.
    ...(esSecop1
      ? []
      : [{
          key: 'sinFacturar',
          header: 'Sin facturar',
          className: 'text-right tabular-nums',
          render: (r) => {
            const fac = facturacion(r)
            if (!fac) return '—'
            return fac.completa ? <span className="font-semibold text-success">Ya facturó todo</span> : formatCOP(fac.sinFacturar)
          },
        }]),
    { key: 'endDate', header: 'Fecha fin', render: (r) => formatFechaCorta(r.endDate) },
    {
      key: 'dias',
      header: 'Días vencido',
      className: 'text-right tabular-nums',
      render: (r) => {
        const d = daysSince(r.endDate)
        const h = humanDuration(d)
        return (
          <span className="text-danger font-medium whitespace-nowrap">
            {d?.toLocaleString('es-CO')}
            {h && <span className="text-textSecondary font-normal"> ({h})</span>}
          </span>
        )
      },
    },
    { key: 'semaforo', header: '', render: (r) => <Semaforo days={daysSince(r.endDate)} /> },
  ]

  return (
    <div>
      {!esSecop1 && (
        <Modulo pregunta={`¿Qué ${tipo ? 'obras' : 'contratos'} de ${lugar} pasaron su fecha de fin sin cerrarse?`} tono="danger" icono="calendario">
          <ErrorResumen q={mora} />
          {resumenViejo && !tipo && (
            <p className="m-0 mb-2 text-nota text-textSecondary">
              SECOP no ha respondido bien estos días: estas cifras son del {formatFechaCorta(resumenViejo)}.
            </p>
          )}
        {mora.isLoading ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : m && (
            <>
              <Cifra tono="danger">{(cifraTramo ?? 0).toLocaleString('es-CO')}</Cifra>
              <p className="m-0 mt-2 text-cuerpo">
                {tipo ? 'obras con el plazo vencido' : 'contratos vencidos'} {rango === 'todos' ? 'en total' : TRAMOS[rango]}
                {factura === 'completa' ? ' que ya facturaron todo: lo más probable es que solo falte cerrarlos'
                  : factura === 'falta' && completas != null ? ' que aún no facturan todo' : ''}
                {rango === 'recientes' && factura !== 'completa' && m.sinFacturarRecientes != null && (
                  <>, con <b className="font-extrabold text-danger whitespace-nowrap">{formatCOPCorto(m.sinFacturarRecientes)}</b> sin facturar</>
                )}
                .
              </p>
              <p className="m-0 mt-1.5 text-nota text-textSecondary">Los que terminaron hace menos de 30 días no cuentan todavía: cerrarlos en SECOP toma tiempo.</p>
              <p className="m-0 mt-5 text-cuerpo font-bold">¿Hace cuánto vencieron?</p>
              <BarraFiltro
                valor={rango}
                onChange={cambiarRango}
                todos
                partes={[
                  { k: 'recientes', label: '1 a 6 meses', v: m.recientes, color: 'bg-danger' },
                  { k: 'medios', label: '6 a 12 meses', v: m.medios, color: 'bg-danger/50' },
                  { k: 'antiguos', label: 'Más de 1 año', v: m.antiguos, color: 'bg-textSecondary/40' },
                ]}
              />
              {completas != null && (
                <div className="mt-5">
                  <p className="m-0 text-cuerpo font-bold">¿Ya facturaron todo?</p>
                  <div>
                    <BarraFiltro
                      valor={factura}
                      onChange={cambiarFactura}
                      partes={[
                        { k: 'falta', label: 'Aún no: conviene mirarlos', v: totalTramo - completas, color: 'bg-danger' },
                        { k: 'completa', label: 'Sí: quizá solo falta cerrarlos', v: completas, color: 'bg-success' },
                      ]}
                    />
                  </div>
                  <p className="m-0 mt-1.5 text-nota text-textSecondary">
                    {factura === 'todos' ? 'Estás viendo todos los vencidos.' : (
                      <>
                        Son {totalTramo.toLocaleString('es-CO')} vencidos en total ·{' '}
                        <button type="button" onClick={() => cambiarFactura('todos')} className="font-semibold text-primary enlace-visible">
                          ver todos
                        </button>
                      </>
                    )}
                  </p>
                </div>
              )}
              {rango !== 'recientes' && (
                <p className="m-0 mt-2 text-nota text-textSecondary">
                  Los vencidos hace más de un año casi siempre son contratos terminados que nadie cerró en SECOP, no retrasos.
                </p>
              )}
            </>
          )}
        </Modulo>
      )}

      <FraseControl className="mt-4">
        <span className="hidden sm:inline">{query.data ? `${tipo ? 'Las' : 'Los'} ${query.data.length.toLocaleString('es-CO')}` : tipo ? 'Las' : 'Los'}</span>
        <Selector id="venc-tipo" etiqueta="Tipo de contrato" value={tipo} onChange={cambiarTipo}
          opciones={[['', 'contratos'], ['Obra', 'obras']]} />
        <Selector id="venc-orden" etiqueta="Ordenar por" value={orden} onChange={setOrden}
          opciones={[['valor', 'de mayor valor', 'mayor valor'], ['fecha', 'más antiguos']]} />
        <Selector id="venc-fuente" etiqueta="Fuente" value={fuente} onChange={setFuente}
          opciones={[['secop2', 'SECOP II'], ['secop1', 'SECOP I']]} />
        {esSecop1 && (
          <Selector id="venc-rango" etiqueta="Antigüedad del vencimiento" value={rango} onChange={cambiarRango}
            opciones={[['recientes', 'vencidos hace 1 a 6 meses', 'hace 1 a 6 meses'], ['medios', 'vencidos hace 6 a 12 meses', 'hace 6 a 12 meses'], ['antiguos', 'vencidos hace más de 1 año', 'hace más de 1 año'], ['todos', 'de cualquier antigüedad']]} />
        )}
      </FraseControl>

      {esSecop1 && (
        <p className="mt-2 text-nota text-textSecondary max-w-3xl">
          En SECOP I «vencido» se mide por estado, no por pago, porque esa fuente no reporta pagos: mira sobre todo los recientes. Más en «¿Cómo se calcula esto?».
        </p>
      )}

      {tipo && (
        <p className="mt-2 text-nota text-textSecondary max-w-3xl">
          Una obra vencida no está necesariamente parada: muchas terminaron y nadie cerró el registro.{' '}
          Las que la entidad registró como suspendidas no salen aquí:{' '}
          <Link to={rutaConAmbito('/investigar', OBRAS_SUSPENDIDAS)} className="font-semibold text-primary enlace-visible">
            ver las obras suspendidas
          </Link>.
        </p>
      )}

      <Methodology>
        Un contrato aparece aquí si cumple tres condiciones: su <code>estado</code> es
        "En ejecución", "Modificado" o "cedido", su <code>fecha de fin</code> pasó hace más de 30 días, y{' '}
        <strong>no hay evidencia de que haya terminado</strong>. Ese último filtro
        excluye los contratos con pago registrado del 100%: si ya se pagó todo, casi con
        certeza se ejecutó, aunque nadie actualizara el estado. Son más de 30 mil casos menos
        solo en el tramo reciente. El razonamiento es asimétrico a propósito: un pago
        completo sí prueba que terminó, pero la <em>ausencia</em> de datos de pago no
        prueba lo contrario, porque ese campo está muy incompleto. Tampoco se cuentan los créditos
        con bancos: un préstamo no se factura ni se entrega.
        <br />
        <br />
        <strong>«Ya facturaron todo»</strong> son los que tienen facturado al menos el 99% de su
        valor, según el campo <code>valor_facturado</code>, que incluye lo pagado. Es mejor pista que
        el pago, porque muchas entidades aprueban las facturas y no registran cuándo las pagan. No
        es avance de obra: puede incluir anticipos. Y no sirve para comparar ciudades, porque
        algunas casi no registran facturas.
        <br />
        <br />
        Aun así, <strong>"vencido" no equivale a "retrasado"</strong>: dos de cada tres
        vencidos del país lo están desde hace más de un año, y en su mayoría son
        contratos terminados cuyo registro nadie cerró. Por eso el filtro de antigüedad
        viene en <strong>«1 a 6 meses»</strong>, el tramo con más probabilidad de
        ser retraso real. El semáforo clasifica por días vencidos: ámbar
        hasta 180, rojo &gt;180. Se muestran hasta 100 casos.{' '}
        <strong>Pulsa cualquier contrato para ver el detalle.</strong> Con el selector
        de <strong>fuente</strong> puedes ver los vencidos de SECOP I, que se miden por un
        criterio propio.
        <br />
        <br />
        <strong>En SECOP I</strong> un contrato cuenta como vencido si está «Celebrado»
        —firmado y sin liquidar— con la fecha de fin pasada hace más de 30 días. SECOP I no reporta pagos, así
        que no se pueden descartar los contratos que ya se ejecutaron y nadie cerró: el
        filtro es por estado, no por pago, y por eso no hay cifra de pendiente. El tramo
        «Más de 1 año» es en su mayoría registro sin cerrar, no retraso real. Que la
        fuente no permita este cruce es, en sí mismo, parte de lo que la veeduría debe
        mostrar. El resumen con los tramos cuenta solo SECOP II.
      </Methodology>

      <div className="mt-4">
        <QueryState query={query} empty="No hay contratos vencidos con estos filtros.">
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
