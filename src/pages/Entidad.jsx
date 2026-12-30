import { TipoContrato } from '../components/ui/TipoContrato'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { limpiarTexto, limpiarNombre } from '../lib/textoVisible'
import { Volver } from '../components/ui/Volver'
import { PageHeader } from '../components/layout/Layout'
import { QueryState } from '../components/ui/QueryState'
import { DataTable } from '../components/ui/DataTable'
import { ContractDetail } from '../components/ui/ContractDetail'
import { Modulo, Cifra, Leyenda, FrenteAlPais, Titular, FilaPais, BarrasAnios, VecesElPais, Parte } from '../components/ui/Tarjetas'
import { TopCinco } from '../components/ui/RetratoDeLugar'
import { Icon } from '../components/ui/Icon'
import { useDashboardStats } from '../hooks/useDashboard'
import { ListaBarra } from '../components/ui/ListaBarra'
import { Methodology } from '../components/ui/Methodology'
import { usePerfilEntidad } from '../hooks/usePerfilEntidad'
import { ERRORES, INCOMPLETOS, useCalidadDatos } from '../hooks/useCalidadDatos'
import { etiquetaModalidad, MODALIDADES } from '../lib/catalogos'
import { SIN_GEOGRAFIA } from '../lib/departamentos'
import { formatCOPCorto, formatCOPLista, pct, formatPct, formatFechaCorta, nContratos } from '../lib/formatters'
import { EnlaceContratista } from '../components/ui/EnlacePerfil'


// La sede más repetida entre sus contratos de SECOP II (los de SECOP I usan
// otros nombres de lugar). Sin geografía útil, no se ofrece el enlace.
function sedeDe(contratos) {
  const cuenta = new Map()
  for (const c of contratos) {
    if (c.source === 'SECOP I' || !c.department || SIN_GEOGRAFIA.includes(c.department)) continue
    const k = `${c.department}|${SIN_GEOGRAFIA.includes(c.city) ? '' : c.city || ''}`
    cuenta.set(k, (cuenta.get(k) || 0) + 1)
  }
  const [mejor] = [...cuenta.entries()].sort((a, b) => b[1] - a[1])
  if (!mejor) return null
  const [departamento, ciudad] = mejor[0].split('|')
  return { departamento, ciudad }
}

function Perfil({ perfil, refNacional, pais }) {
  const concentracion = perfil.contratistas_lista[0]
    ? pct(perfil.contratistas_lista[0].valor, perfil.valorTotal)
    : null
  const soloSecop1 = perfil.tieneSecop1 && perfil.totalContratosSecop2 === 0
  const ambasFuentes = perfil.tieneSecop1 && perfil.totalContratosSecop2 > 0

  // Una unidad por lista (ver formatCOPLista): en una misma columna no deben
  // convivir "millones" y "mil millones" para cifras de la misma escala.
  const copContratos = formatCOPLista(perfil.contratos.map((c) => c.contractValue))
  const sede = sedeDe(perfil.contratos)
  const copActores = formatCOPLista(perfil.contratistas_lista.map((x) => x.valor))
  const copModalidades = formatCOPLista(perfil.modalidades.map((m) => m.valor))

  const columns = [
    {
      key: 'description',
      header: 'Objeto',
      render: (r) => (
        <div className="max-w-[340px]">
          {r.source === 'SECOP I' && (
            <span className="mr-2 align-middle text-nota font-semibold rounded-full bg-surface text-textSecondary px-2 py-0.5">
              SECOP I
            </span>
          )}
          <span className="text-textPrimary line-clamp-2"><TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}</span>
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
      render: (r) => copContratos(r.contractValue),
    },
    { key: 'modality', header: 'Modalidad', render: (r) => etiquetaModalidad(r.modality) || '—' },
    { key: 'signDate', header: 'Firma', render: (r) => formatFechaCorta(r.signDate) },
  ]

  const defectos = [
    { d: ERRORES.sinContratista, n: perfil.calidad[ERRORES.sinContratista.campo] },
    { d: ERRORES.fechas, n: perfil.calidad[ERRORES.fechas.campo] },
    { d: ERRORES.sinValor, n: perfil.calidad[ERRORES.sinValor.campo] },
    { d: ERRORES.sobrepago, n: perfil.calidad[ERRORES.sobrepago.campo] },
    { d: INCOMPLETOS.cerradoSinPago, n: perfil.calidad[INCOMPLETOS.cerradoSinPago.campo] },
    { d: INCOMPLETOS.vencidoSinCerrar, n: perfil.calidad[INCOMPLETOS.vencidoSinCerrar.campo] },
  ].filter((x) => x.n > 0)

  // Avisos sobre SECOP I: antes hasta cuatro párrafos antes del primer dato.
  // Ahora una sola línea corta; el detalle va en "¿Cómo se calcula esto?".
  const avisoSecop1 = perfil.secop1Pendiente
    ? 'Sumando su historia en SECOP I… por ahora las cifras son solo de SECOP II.'
    : perfil.secop1Fallo
      ? 'No se pudo consultar SECOP I: las cifras son solo de SECOP II.'
      : soloSecop1
        ? 'Solo hay contratos de SECOP I con este nombre.'
        : perfil.nitCompartido
          ? 'Comparte NIT con otras dependencias: su historia en SECOP I no se suma.'
          : perfil.secop1SinCruce && perfil.totalContratosSecop2 > 0
            ? 'No encontramos su historia en SECOP I: las cifras son de SECOP II.'
            : null

  const pctDirecta = pct(perfil.sinCompetencia, perfil.baseCompetencia)
  const pctValorDirecta = perfil.valorBaseCompetencia > 0 ? (perfil.valorSinCompetencia / perfil.valorBaseCompetencia) * 100 : null
  const detalleContratos = `${perfil.sinCompetencia.toLocaleString('es-CO')} de ${perfil.baseCompetencia.toLocaleString('es-CO')}`
  const detalleDinero = `${formatCOPCorto(perfil.valorSinCompetencia)} de ${formatCOPCorto(perfil.valorBaseCompetencia)}`
  // Nunca menos que lo pagado: el tope por contrato podría dejarlo por debajo.
  const facturado = Math.max(perfil.valorFacturado || 0, perfil.valorPagado || 0)
  const pctFacturado = perfil.valorSecop2 > 0 ? Math.min(100, (facturado / perfil.valorSecop2) * 100) : null
  const pctPagado = perfil.valorSecop2 > 0 ? Math.min(100, (perfil.valorPagado / perfil.valorSecop2) * 100) : null
  // El año en curso va incompleto: se deja fuera, como en el Panorama.
  const anios = perfil.porAnio.filter((a) => Number(a.anio) < new Date().getFullYear()).slice(-5).map((a) => ({ anio: String(a.anio), v2: a.valor, v1: 0 }))
  const desde = perfil.desde ? new Date(perfil.desde).getFullYear() : null
  const hasta = perfil.hasta ? new Date(perfil.hasta).getFullYear() : null
  const [verTodos, setVerTodos] = useState(false)
  const [verModalidades, setVerModalidades] = useState(false)

  const Desplegar = ({ abierto, onClick, children }) => (
    <button type="button" onClick={onClick} aria-expanded={abierto} className="toque text-nota font-semibold text-primary enlace-visible inline-flex items-center gap-1">
      {children}
      <Icon name="chevronAbajo" className={`h-3.5 w-3.5 transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`} />
    </button>
  )

  return (
    <div className="space-y-5">
      <PageHeader title={limpiarNombre(perfil.nombre)} />

      {/* NIT y sede en un renglón; la sede es puerta al Panorama de ese lugar.
          Se dice "sede" y no "donde contrata": en SECOP el lugar es el de la
          entidad, no el de la obra (INVÍAS figura 100% en Bogotá). */}
      <p className="-mt-3 text-cuerpo text-textSecondary leading-relaxed">
        {perfil.nit && <>NIT {perfil.nit}</>}
        {sede && (
          <>
            {perfil.nit && ' · '}Sede: {[sede.ciudad, sede.departamento].filter(Boolean).join(', ')} · Ver{' '}
            {sede.ciudad && (
              <>
                <Link to={`/?${new URLSearchParams({ departamento: sede.departamento, ciudad: sede.ciudad })}`} className="toque font-semibold enlace-perfil enlace-visible">{sede.ciudad}</Link>
                {' '}o{' '}
              </>
            )}
            <Link to={`/?${new URLSearchParams({ departamento: sede.departamento })}`} className="toque font-semibold enlace-perfil enlace-visible">
              {sede.ciudad ? `todo ${sede.departamento}` : sede.departamento}
            </Link>
          </>
        )}
      </p>
      {avisoSecop1 && (
        <p className="-mt-3 flex items-center gap-2 text-nota text-textSecondary" role="status">
          {perfil.secop1Pendiente && <span className="h-3 w-3 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />}
          {avisoSecop1}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        <Modulo className="lg:col-span-6" icono="billete" pregunta="¿Cuánto contrata?">
          <div className="grid gap-6 md:grid-cols-2 md:items-end xl:grid-cols-[auto_1fr_1fr]">
            <div>
              <Cifra grande>{formatCOPCorto(perfil.valorTotal)}</Cifra>
              <p className="text-cuerpo mt-2 [&_b]:font-bold">
                en <b>{perfil.totalContratos.toLocaleString('es-CO')} contratos</b>
                {desde && hasta ? (desde === hasta ? `, en ${desde}` : `, de ${desde} a ${hasta}`) : ''}
              </p>
            </div>
            <Parte estado={perfil.estado.porAnio} alto="h-32">{anios.length > 1 ? <BarrasAnios filas={anios} titulo="Firmado cada año" /> : <div />}</Parte>
            <div className="md:col-span-2 xl:col-span-1">
              {soloSecop1 ? (
                <p className="text-nota text-textSecondary">SECOP I no reporta pagos.</p>
              ) : pctPagado != null && (
                <>
                  <div className="flex justify-between gap-3 text-cuerpo">
                    <span>Facturado</span>
                    <span className="font-bold tabular-nums">{formatCOPCorto(facturado)}</span>
                  </div>
                  <div className="flex justify-between gap-3 text-cuerpo">
                    <span>Con pago registrado</span>
                    <span className="font-bold tabular-nums">{formatCOPCorto(perfil.valorPagado)}</span>
                  </div>
                  <div className="relative h-3 bg-surface rounded-full mt-1.5" aria-hidden="true">
                    <div className="crecer absolute inset-y-0 left-0 rounded-full bg-primary/35" style={{ width: `${Math.max(pctFacturado, 0.8)}%` }} />
                    <div className="crecer absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${Math.max(pctPagado, 0.8)}%` }} />
                  </div>
                  <Leyenda>
                    Se ha facturado <b>{formatPct(pctFacturado, 0)}</b> de lo contratado en SECOP II
                    {facturado > 0 && <>, y <b>{formatPct((perfil.valorPagado / facturado) * 100, 0)}</b> de eso tiene pago registrado. Si es poco, puede que falte el registro y no el pago</>}.
                  </Leyenda>
                </>
              )}
            </div>
          </div>
        </Modulo>

        <Modulo
          className="lg:col-span-3"
          icono="rankings"
          pregunta="¿A quién le contrata?"
          pie={perfil.contratistas_lista.length > 5 && (
            <Desplegar abierto={verTodos} onClick={() => setVerTodos((v) => !v)}>
              {verTodos ? 'Ver menos' : `Ver los ${perfil.contratistas_lista.length} más grandes`}
            </Desplegar>
          )}
        >
          <Parte estado={perfil.estado.contratistas} alto="h-80">
          {concentracion != null && (
            <Titular
              cifra={formatPct(concentracion)}
              frase={<>del dinero se lo lleva su principal contratista. Ha contratado con <b>{perfil.contratistas.toLocaleString('es-CO')}</b> personas y empresas distintas.</>}
            />
          )}
          {verTodos ? (
            <ListaBarra
              total={perfil.valorTotal}
              relativa
              items={perfil.contratistas_lista.map((c) => ({
                clave: c.documento,
                label: c.nombre,
                etiqueta: <EnlaceContratista nombre={c.nombre} documento={c.documento} />,
                valor: c.valor,
                valorTexto: copActores(c.valor),
                secundario: c.credito ? `${nContratos(c.n)} · préstamo a la entidad, no una compra` : nContratos(c.n),
              }))}
            />
          ) : perfil.contratistas_lista.length > 0 && (
            <TopCinco
              items={perfil.contratistas_lista.slice(0, 5).map((c) => ({
                clave: c.documento,
                etiqueta: <EnlaceContratista nombre={c.nombre} documento={c.documento} />,
                valor: c.valor,
                valorTexto: copActores(c.valor),
                secundario: `${c.credito ? `${nContratos(c.n)} · préstamo a la entidad, no una compra` : nContratos(c.n)} · ${formatPct(pct(c.valor, perfil.valorTotal))} del total`,
              }))}
            />
          )}
          </Parte>
        </Modulo>

        <Modulo
          className="lg:col-span-3"
          icono="categorias"
          tono="warning"
          pregunta="¿Cómo escoge a quién contratar?"
          pie={(
            <Desplegar abierto={verModalidades} onClick={() => setVerModalidades((v) => !v)}>Por modalidad</Desplegar>
          )}
        >
          <Titular
            cifra={formatPct(pctDirecta)}
            tono="warning"
            etiqueta={<FrenteAlPais valor={pctDirecta} pais={pais?.directa} />}
            frase={<>de sus contratos se dan <b>sin concurso</b>{ambasFuentes ? ' (en SECOP II)' : ''}.</>}
          />
          <div className="space-y-3">
            <FilaPais etiqueta="Contratos sin concurso" detalle={detalleContratos} valor={pctDirecta} pais={pais?.directa} />
            {pctValorDirecta != null && <FilaPais etiqueta="Dinero sin concurso" detalle={detalleDinero} valor={pctValorDirecta} pais={pais?.valorDirecta} />}
          </div>
          {verModalidades && (
            <div className="mt-5">
              <Parte estado={perfil.estado.modalidades} alto="h-40">
              <ListaBarra
                total={perfil.totalContratos}
                items={perfil.modalidades.map((m) => ({
                  clave: m.modalidad,
                  label: etiquetaModalidad(m.modalidad) || 'Sin registro',
                  ayuda: m.modalidad,
                  valor: m.n,
                  etiqueta: MODALIDADES.includes(m.modalidad) ? (
                    <Link to={`/investigar?${new URLSearchParams({ modalidad: m.modalidad, entidad: perfil.nombre })}`} className="enlace-perfil enlace-visible">
                      {etiquetaModalidad(m.modalidad)}
                    </Link>
                  ) : undefined,
                  secundario: copModalidades(m.valor),
                }))}
              />
              </Parte>
            </div>
          )}
        </Modulo>

        {!soloSecop1 && (
          <Modulo className="lg:col-span-6" icono="noticias" tono="success" pregunta="¿Registra bien lo que contrata?">
            <Parte estado={perfil.estado.calidad} alto="h-64">
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <Titular
                  cifra={formatPct(perfil.calidad.tasaIncompletos, 1)}
                  tono="danger"
                  etiqueta={<FrenteAlPais valor={perfil.calidad.tasaIncompletos} pais={refNacional?.tasaIncompletos} />}
                  frase={<>de sus contratos en SECOP II tienen <b>información incompleta</b>: cerrados sin ningún pago, o vencidos hace más de un año y aún abiertos.</>}
                />
                <FilaPais etiqueta="Información incompleta" valor={perfil.calidad.tasaIncompletos} pais={refNacional?.tasaIncompletos} tono="danger" />
                {/* Los errores son tasas mínimas (0,1%, el país 0,36%): una barra
                    no se distingue de vacía. Se dicen en cifras y frente al país. */}
                <div className="mt-4 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <p className="text-cuerpo [&_b]:font-bold">
                    <b>{perfil.calidad.errores.toLocaleString('es-CO')}</b> contratos con errores en el dato
                    <span className="text-textSecondary"> ({formatPct(perfil.calidad.tasaErrores, 2)}; país {refNacional?.tasaErrores != null ? formatPct(refNacional.tasaErrores, 2) : '…'})</span>
                  </p>
                  <VecesElPais valor={perfil.calidad.tasaErrores} pais={refNacional?.tasaErrores} />
                </div>
              </div>
              <div>
                {defectos.length > 0 ? (
                  <>
                    <p className="text-nota text-textSecondary mb-2">Qué se encontró, en {perfil.totalContratosSecop2.toLocaleString('es-CO')} contratos</p>
                    <ul className="space-y-1.5">
                      {defectos.map(({ d, n }) => (
                        <li key={d.campo} className="flex items-baseline justify-between gap-4 text-cuerpo border-b border-border pb-1.5">
                          <span className="text-textPrimary">{d.label}</span>
                          <span className="shrink-0 tabular-nums font-bold text-textPrimary">{n.toLocaleString('es-CO')}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-cuerpo text-textSecondary">No se encontraron errores ni registros sin terminar.</p>
                )}
                <Methodology>
                  <strong>Errores</strong> son contradicciones del propio dato: contratista sin
                  identificación, fecha de fin anterior al inicio, valor en $0 con presupuesto
                  comprometido, o pagos por encima del valor. <strong>Información incompleta</strong> son
                  registros que nadie terminó. Se calcula solo sobre SECOP II, que es el que reporta
                  pagos y estado. <strong>Esto mide el registro, no la contratación.</strong>
                </Methodology>
              </div>
            </div>
            </Parte>
          </Modulo>
        )}

        <Modulo className="lg:col-span-6" icono="digitos" pregunta="¿Cuáles son sus contratos más grandes?">
          <Parte estado={perfil.estado.contratos} alto="h-96">
          <DataTable
            columns={columns}
            rows={perfil.contratos}
            keyField="id"
            tanda={10}
            renderDetail={(row) => <ContractDetail contract={row} />}
          />
          </Parte>
        </Modulo>
      </div>

      <Methodology>
        Las cifras suman SECOP II y SECOP I cuando la entidad aparece en ambos. Los nombres de
        entidad no coinciden entre los dos sistemas, así que SECOP I se suma por NIT, y solo si
        el NIT no lo comparten varias dependencias. Los pagos solo existen en SECOP II.
        La concentración es sobre el valor, no sobre el número de contratos, y no indica
        irregularidad por sí sola: hay servicios con un único proveedor posible.
      </Methodology>
    </div>
  )
}

const SIN_ABIERTAS = new Set()

export function Entidad() {
  const { nombre } = useParams()
  const query = usePerfilEntidad(nombre)
  // Media nacional de calidad, para leer las tasas de la entidad. Viene del
  // Índice por entidad con su combinación por defecto, que en producción está
  // precalculada en Edge Config y responde al instante. Antes el perfil la
  // calculaba en vivo recorriendo el país entero, y como esperaba a todas sus
  // consultas antes de pintar, esa sola consulta —80 s desde sep 2026— dejaba
  // la ficha de cualquier entidad colgada. Al ser la misma cifra que publica
  // "Errores en SECOP", además, las dos páginas ya no pueden discrepar.
  const refNacional = useCalidadDatos({}, 'peor', 'errores').data?.referencia
  // Referencia del país para "sin concurso": la misma del Panorama, que en
  // producción sale del resumen diario y responde al instante.
  const nacional = useDashboardStats({}, SIN_ABIERTAS)
  const g = nacional.generales?.data
  const pais = g ? { directa: pct(g.directa, g.totalCompetencia), valorDirecta: pct(g.valorDirecta, g.valorCompetencia) } : null

  return (
    <div>
      <Volver a="/" etiqueta="Ir al Panorama" />
      <QueryState query={query} empty="No encontramos contratos de esta entidad.">
        {(perfil) =>
          perfil.totalContratos === 0 ? (
            <p className="text-lectura text-textSecondary py-8" role="status">
              {perfil.secop1Pendiente
                ? 'Buscando esta entidad en SECOP I…'
                : perfil.secop1Fallo
                  ? 'SECOP I no respondió, y en SECOP II no hay contratos con este nombre. Inténtalo de nuevo en un momento.'
                  : 'No encontramos contratos registrados con este nombre de entidad.'}
            </p>
          ) : (
            <Perfil perfil={perfil} refNacional={refNacional} pais={pais} />
          )
        }
      </QueryState>
    </div>
  )
}
