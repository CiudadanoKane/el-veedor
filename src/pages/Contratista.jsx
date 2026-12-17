import { TipoContrato } from '../components/ui/TipoContrato'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { etiquetaModalidad } from '../lib/catalogos'
import { limpiarTexto, limpiarNombre } from '../lib/textoVisible'
import { Volver } from '../components/ui/Volver'
import { PageHeader } from '../components/layout/Layout'
import { QueryState } from '../components/ui/QueryState'
import { DataTable } from '../components/ui/DataTable'
import { ContractDetail } from '../components/ui/ContractDetail'
import { Modulo, Cifra, Leyenda, FrenteAlPais, Titular, FilaPais, BarrasAnios } from '../components/ui/Tarjetas'
import { TopCinco } from '../components/ui/RetratoDeLugar'
import { Icon } from '../components/ui/Icon'
import { useDashboardStats } from '../hooks/useDashboard'
import { ListaBarra } from '../components/ui/ListaBarra'
import { Methodology } from '../components/ui/Methodology'
import { usePerfilContratista } from '../hooks/usePerfilContratista'
import { documentoVisible, etiquetaDocumento, esPersonaJuridica } from '../lib/identidad'
import { formatCOPCorto, formatCOPLista, pct, formatPct, formatFechaCorta, nContratos } from '../lib/formatters'
import { EnlaceEntidad } from '../components/ui/EnlacePerfil'


// Cuando el documento agrupa organizaciones distintas, decirlo antes que
// cualquier cifra: todo lo que sigue está sumando cosas que no van juntas.
function AvisoDocumentoCompartido({ perfil }) {
  return (
    <div className="border-l-2 border-warning pl-4 py-1 mb-8">
      <p className="text-cuerpo text-textPrimary font-semibold">
        Este documento agrupa varias organizaciones
      </p>
      <p className="text-cuerpo text-textSecondary font-light leading-relaxed mt-1 max-w-3xl">
        En SECOP, {perfil.nombres.length} nombres distintos comparten este número.{' '}
        {perfil.proporcionDominante < 0.5
          ? `Ninguno concentra la mayoría de los contratos: el más frecuente tiene el ${formatPct(perfil.proporcionDominante * 100, 0)}.`
          : `El más frecuente tiene el ${formatPct(perfil.proporcionDominante * 100, 0)} de los contratos; el resto va a nombre de otras organizaciones.`}{' '}
        Pasa sobre todo con los NIT de
        alcaldías y gobernaciones, que varias dependencias usan como propio.{' '}
        <strong className="font-semibold text-textPrimary">
          Las cifras de esta página suman todas ellas
        </strong>{' '}
        y no describen a una sola organización.
      </p>
      <ul className="mt-3 space-y-1">
        {perfil.nombres.slice(0, 8).map((n) => (
          <li key={n.nombre} className="text-cuerpo text-textSecondary">
            <span className="tabular-nums font-medium text-textPrimary">{n.n}</span>{' '}
            {n.nombre}
          </li>
        ))}
        {perfil.nombres.length > 8 && (
          <li className="text-cuerpo text-textSecondary">
            y {perfil.nombres.length - 8} nombres más
          </li>
        )}
      </ul>
    </div>
  )
}

function Perfil({ perfil, pais }) {
  const empresa = esPersonaJuridica(perfil.tipoDocumento)
  const concentracion = perfil.entidades_lista[0]
    ? pct(perfil.entidades_lista[0].valor, perfil.valorTotal)
    : null

  // Una unidad por lista (ver formatCOPLista): en una misma columna no deben
  // convivir "millones" y "mil millones" para cifras de la misma escala.
  const copContratos = formatCOPLista(perfil.contratos.map((c) => c.contractValue))
  const copActores = formatCOPLista(perfil.entidades_lista.map((x) => x.valor))
  const copModalidades = formatCOPLista(perfil.modalidades.map((m) => m.valor))

  const columns = [
    {
      key: 'entityName',
      header: 'Entidad y objeto',
      render: (r) => (
        <div className="max-w-[340px]">
          <div className="text-textPrimary">
            <EnlaceEntidad nombre={r.entityName} />
            {/* SECOP II es la fuente por defecto y la gran mayoría de los
                contratos; solo se anota lo distinto de lo esperado. */}
            {r.source === 'SECOP I' && (
              <span className="ml-2 align-middle text-nota font-semibold rounded-full bg-surface text-textSecondary px-2 py-0.5">
                SECOP I
              </span>
            )}
          </div>
          <div className="text-nota text-textSecondary line-clamp-2"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</div>
        </div>
      ),
    },
    {
      key: 'contractValue',
      header: 'Valor',
      className: 'text-right tabular-nums',
      render: (r) => copContratos(r.contractValue),
    },
    { key: 'modality', header: 'Modalidad', render: (r) => etiquetaModalidad(r.modality) || '—' },
    { key: 'signDate', header: 'Firma', render: (r) => formatFechaCorta(r.signDate) },
  ]

  const pctDirecta = pct(perfil.sinCompetencia, perfil.baseCompetencia)
  const valorModalidades = perfil.modalidades.reduce((s, m) => s + (m.valor || 0), 0)
  const valorDirecta = perfil.modalidades.filter((m) => /directa/i.test(m.modalidad || '')).reduce((s, m) => s + (m.valor || 0), 0)
  const pctValorDirecta = valorModalidades > 0 ? (valorDirecta / valorModalidades) * 100 : null
  const pctPagado = perfil.valorSecop2 > 0 ? Math.min(100, (perfil.valorPagado / perfil.valorSecop2) * 100) : null
  // El año en curso va incompleto: se deja fuera, como en el Panorama.
  const anios = perfil.porAnio.filter((a) => Number(a.anio) < new Date().getFullYear()).slice(-5).map((a) => ({ anio: String(a.anio), v2: a.valor, v1: 0 }))
  const desde = perfil.desde ? new Date(perfil.desde).getFullYear() : null
  const hasta = perfil.hasta ? new Date(perfil.hasta).getFullYear() : null
  const soloSecop1 = perfil.tieneSecop1 && !perfil.enSecop2
  const [verTodas, setVerTodas] = useState(false)
  const [verModalidades, setVerModalidades] = useState(false)

  const Desplegar = ({ abierto, onClick, children }) => (
    <button type="button" onClick={onClick} aria-expanded={abierto} className="toque text-nota font-semibold text-primary enlace-visible inline-flex items-center gap-1">
      {children}
      <Icon name="chevronAbajo" className={`h-3.5 w-3.5 transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`} />
    </button>
  )

  return (
    <div className="space-y-5">
      {/* Cuando el documento agrupa varias organizaciones, el titular no puede
          llevar el nombre de una de ellas: sería afirmar que las cifras de
          abajo son suyas cuando en realidad suman las de todas. */}
      <PageHeader
        title={
          perfil.documentoCompartido
            ? `${etiquetaDocumento(perfil.tipoDocumento)} ${documentoVisible(perfil.documento, perfil.tipoDocumento)}`
            : limpiarNombre(perfil.nombre)
        }
      />
      <p className="-mt-3 text-cuerpo text-textSecondary">
        {perfil.documentoCompartido
          ? `${perfil.nombres.length} organizaciones comparten este documento en SECOP.`
          : `${etiquetaDocumento(perfil.tipoDocumento)} ${documentoVisible(perfil.documento, perfil.tipoDocumento)}${empresa ? '' : ' · Persona natural'}`}
      </p>

      {perfil.documentoCompartido && <AvisoDocumentoCompartido perfil={perfil} />}

      <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        <Modulo className="lg:col-span-6" icono="billete" pregunta="¿Cuánto ha recibido?">
          <div className="grid gap-6 md:grid-cols-2 md:items-end xl:grid-cols-[auto_1fr_1fr]">
            <div>
              <Cifra grande>{formatCOPCorto(perfil.valorTotal)}</Cifra>
              <p className="text-cuerpo mt-2 [&_b]:font-bold">
                en <b>{perfil.totalContratos.toLocaleString('es-CO')} {perfil.totalContratos === 1 ? 'contrato' : 'contratos'}</b>
                {desde && hasta ? (desde === hasta ? `, en ${desde}` : `, de ${desde} a ${hasta}`) : ''}
              </p>
            </div>
            {anios.length > 1 ? <BarrasAnios filas={anios} titulo="Firmado cada año" /> : <div />}
            <div className="md:col-span-2 xl:col-span-1">
              {soloSecop1 ? (
                <p className="text-nota text-textSecondary">SECOP I no reporta pagos.</p>
              ) : pctPagado != null && (
                <>
                  <div className="flex justify-between gap-3 text-cuerpo">
                    <span>Pagado</span>
                    <span className="font-bold tabular-nums">{formatCOPCorto(perfil.valorPagado)}</span>
                  </div>
                  <div className="relative h-3 bg-surface rounded-full mt-1" aria-hidden="true">
                    <div className="crecer absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${Math.max(pctPagado, 0.8)}%` }} />
                  </div>
                  <Leyenda>
                    <b>{formatPct(pctPagado, 0)}</b> de lo contratado en SECOP II tiene pago registrado.
                  </Leyenda>
                </>
              )}
            </div>
          </div>
        </Modulo>

        <Modulo
          className="lg:col-span-3"
          icono="rankings"
          pregunta="¿Quién lo contrata?"
          pie={perfil.entidades_lista.length > 5 && (
            <Desplegar abierto={verTodas} onClick={() => setVerTodas((v) => !v)}>
              {verTodas ? 'Ver menos' : `Ver las ${perfil.entidades_lista.length} más grandes`}
            </Desplegar>
          )}
        >
          {/* La lectura de dependencia se reserva a empresas: para una persona
              natural, contratar con una sola entidad es tener un empleo. */}
          {empresa && concentracion != null ? (
            <Titular
              cifra={formatPct(concentracion)}
              frase={<>de lo que recibe viene de su principal contratante. Le han contratado <b>{perfil.entidades.toLocaleString('es-CO')}</b> {perfil.entidades === 1 ? 'entidad' : 'entidades distintas'}.</>}
            />
          ) : (
            <p className="text-cuerpo mb-4 [&_b]:font-bold">
              Le {perfil.entidades === 1 ? 'ha' : 'han'} contratado <b>{perfil.entidades.toLocaleString('es-CO')}</b> {perfil.entidades === 1 ? 'entidad' : 'entidades distintas'}.
            </p>
          )}
          {verTodas ? (
            <ListaBarra
              total={perfil.valorTotal}
              relativa
              items={perfil.entidades_lista.map((e) => ({
                clave: e.entidad,
                label: e.entidad,
                etiqueta: <EnlaceEntidad nombre={e.entidad} />,
                valor: e.valor,
                valorTexto: copActores(e.valor),
                secundario: nContratos(e.n),
              }))}
            />
          ) : perfil.entidades_lista.length > 0 && (
            <TopCinco
              items={perfil.entidades_lista.slice(0, 5).map((e) => ({
                clave: e.entidad,
                etiqueta: <EnlaceEntidad nombre={e.entidad} />,
                valor: e.valor,
                valorTexto: copActores(e.valor),
                secundario: `${nContratos(e.n)} · ${formatPct(pct(e.valor, perfil.valorTotal))} del total`,
              }))}
            />
          )}
        </Modulo>

        <Modulo
          className="lg:col-span-3"
          icono="categorias"
          tono="warning"
          pregunta="¿Cómo lo escogen?"
          pie={(
            <Desplegar abierto={verModalidades} onClick={() => setVerModalidades((v) => !v)}>Por modalidad</Desplegar>
          )}
        >
          <Titular
            cifra={formatPct(pctDirecta)}
            tono="warning"
            etiqueta={empresa ? <FrenteAlPais valor={pctDirecta} pais={pais?.directa} /> : null}
            frase={<>de sus contratos se le dieron <b>sin concurso</b>{perfil.tieneSecop1 && perfil.enSecop2 ? ' (en SECOP II)' : ''}.</>}
          />
          {empresa ? (
            <div className="space-y-3">
              <FilaPais etiqueta="Contratos sin concurso" sujeto="Este contratista" valor={pctDirecta} pais={pais?.directa} />
              {pctValorDirecta != null && <FilaPais etiqueta="Dinero recibido sin concurso" sujeto="Este contratista" valor={pctValorDirecta} pais={pais?.valorDirecta} />}
            </div>
          ) : (
            <Leyenda>Para una persona natural es lo normal: los contratos de prestación de servicios se firman de forma directa.</Leyenda>
          )}
          {verModalidades && (
            <div className="mt-5">
              <ListaBarra
                total={perfil.totalContratos}
                items={perfil.modalidades.map((m) => ({
                  clave: m.modalidad,
                  label: etiquetaModalidad(m.modalidad) || 'Sin registro',
                  valor: m.n,
                  secundario: copModalidades(m.valor),
                }))}
              />
            </div>
          )}
        </Modulo>

        <Modulo className="lg:col-span-6" icono="digitos" pregunta="¿Cuáles son sus contratos más grandes?">
          <DataTable
            columns={columns}
            rows={perfil.contratos}
            keyField="id"
            tanda={10}
            renderDetail={(row) => <ContractDetail contract={row} />}
          />
        </Modulo>
      </div>

      <Methodology>
        Las cifras suman SECOP II y SECOP I cuando el contratista aparece en ambos. Los pagos
        solo existen en SECOP II. La concentración es sobre el valor, no sobre el número de
        contratos, y no indica irregularidad por sí sola: hay proveedores especializados cuyo
        único cliente posible es una entidad concreta. Lo que muestra es dependencia.
      </Methodology>
    </div>
  )
}

const SIN_ABIERTAS = new Set()

export function Contratista() {
  const { documento } = useParams()
  const query = usePerfilContratista(documento)
  // Referencia del país para "sin concurso": la misma del Panorama.
  const nacional = useDashboardStats({}, SIN_ABIERTAS)
  const g = nacional.generales?.data
  const pais = g ? { directa: pct(g.directa, g.totalCompetencia), valorDirecta: pct(g.valorDirecta, g.valorCompetencia) } : null

  return (
    <div>
      <Volver a="/rankings" etiqueta="Ir a Rankings" />
      <QueryState query={query} empty="No encontramos contratos con este documento.">
        {(perfil) =>
          perfil.totalContratos === 0 ? (
            <p className="text-lectura text-textSecondary py-8">
              No encontramos contratos con este documento.
            </p>
          ) : (
            <Perfil perfil={perfil} pais={pais} />
          )
        }
      </QueryState>
    </div>
  )
}
