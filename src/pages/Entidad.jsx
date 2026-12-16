import { Link, useParams } from 'react-router-dom'
import { limpiarTexto, limpiarNombre } from '../lib/textoVisible'
import { Volver } from '../components/ui/Volver'
import { PageHeader } from '../components/layout/Layout'
import { QueryState } from '../components/ui/QueryState'
import { DataTable } from '../components/ui/DataTable'
import { ContractDetail } from '../components/ui/ContractDetail'
import { StatCard } from '../components/ui/StatCard'
import { ListaBarra } from '../components/ui/ListaBarra'
import { Methodology } from '../components/ui/Methodology'
import { usePerfilEntidad } from '../hooks/usePerfilEntidad'
import { ERRORES, INCOMPLETOS, useCalidadDatos } from '../hooks/useCalidadDatos'
import { etiquetaModalidad, MODALIDADES } from '../lib/catalogos'
import { SIN_GEOGRAFIA } from '../lib/departamentos'
import { formatCOP, formatCOPLista, formatDate, pct, formatPct, formatFechaCorta, nContratos } from '../lib/formatters'
import { EnlaceContratista } from '../components/ui/EnlacePerfil'
import { IndiceSecciones } from '../components/ui/IndiceSecciones'
import { Seccion } from '../components/ui/Seccion'


// Una tasa solo significa algo junto a la referencia nacional: 6% parece poco
// hasta saber que la media del país es 0,36%.
function Tasa({ etiqueta, valor, referencia, casos, total, decimales = 2 }) {
  const veces = referencia ? valor / referencia : 0
  const tono =
    valor === 0
      ? 'text-success'
      : veces >= 10
        ? 'text-danger'
        : veces >= 3
          ? 'text-warning'
          : 'text-textPrimary'

  return (
    <div>
      <div className="text-nota text-textSecondary font-semibold">
        {etiqueta}
      </div>
      <div className={`font-display text-[1.75rem] leading-none font-extrabold tracking-[-0.04em] mt-3 ${tono}`}>
        {formatPct(valor, decimales)}
      </div>
      <p className="text-cuerpo text-textSecondary mt-2 leading-snug">
        {casos.toLocaleString('es-CO')} de {total.toLocaleString('es-CO')} contratos
        <br />
        {/* La media llega aparte (ver RefNacional abajo) y puede tardar un
            instante más que el perfil: mientras tanto se dice, en vez de pintar
            un "0%" que se leería como dato. */}
        Media nacional: {referencia != null ? formatPct(referencia, decimales) : 'cargando…'}
      </p>
    </div>
  )
}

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

function Perfil({ perfil, refNacional }) {
  const periodo =
    perfil.desde && perfil.hasta
      ? `${formatDate(perfil.desde)} — ${formatDate(perfil.hasta)}`
      : '—'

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
  const copAnios = formatCOPLista(perfil.porAnio.map((a) => a.valor))

  const columns = [
    {
      key: 'description',
      header: 'Objeto',
      render: (r) => (
        <div className="max-w-[340px]">
          {r.source === 'SECOP I' && (
            <span className="mr-2 align-middle text-micro uppercase tracking-label
                             text-textSecondary border border-border px-1.5 py-0.5">
              SECOP I
            </span>
          )}
          <span className="text-textPrimary line-clamp-2">{limpiarTexto(r.description)}</span>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={limpiarNombre(perfil.nombre)}
        subtitle={perfil.nit ? `NIT: ${perfil.nit}` : undefined}
      />

      {/* El lugar de la entidad, como puerta al Panorama de ese lugar. Se dice
          "sede" y no "donde contrata": en SECOP el departamento y la ciudad
          son los de la sede de la entidad, no los de la obra (INVÍAS figura
          100% en Bogotá). Sale del lugar más repetido en sus contratos. */}
      {sede && (
        // Ciudad y departamento a la vez: para una alcaldía lo natural es su
        // municipio, para una gobernación su departamento, y no hay cómo
        // saber cuál es cuál por el nombre sin equivocarse con alguna.
        <p className="-mt-4 text-cuerpo text-textSecondary leading-relaxed">
          Sede: {[sede.ciudad, sede.departamento].filter(Boolean).join(', ')} · Ver la contratación de{' '}
          {sede.ciudad && (
            <>
              <Link
                to={`/?${new URLSearchParams({ departamento: sede.departamento, ciudad: sede.ciudad })}`}
                className="toque font-semibold enlace-perfil enlace-visible"
              >
                {sede.ciudad}
              </Link>{' '}
              o de{' '}
            </>
          )}
          <Link
            to={`/?${new URLSearchParams({ departamento: sede.departamento })}`}
            className="toque font-semibold enlace-perfil enlace-visible"
          >
            {sede.ciudad ? `todo ${sede.departamento}` : sede.departamento}
          </Link>
        </p>
      )}

      {/* La ficha se pinta con SECOP II apenas llega y SECOP I se suma después
          (ver usePerfilEntidad): mientras tanto se dice, porque las cifras de
          abajo van a crecer y sin aviso parecería que cambiaron solas. */}
      {perfil.secop1Pendiente && (
        <p className="flex items-center gap-2 text-cuerpo text-textSecondary -mt-2" role="status">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          Sumando su historia en SECOP I… por ahora, las cifras de abajo son solo de SECOP II.
        </p>
      )}
      {perfil.secop1Fallo && (
        <p className="text-cuerpo text-textSecondary -mt-2 max-w-3xl leading-snug" role="status">
          No se pudo consultar su historia en SECOP I: las cifras de abajo son solo de SECOP II.
        </p>
      )}

      {soloSecop1 && (
        <p className="text-cuerpo text-textSecondary -mt-2 max-w-3xl leading-snug">
          Esta ficha solo reúne contratos de <strong className="text-textPrimary">SECOP I</strong>.
          Si la entidad también contrata en SECOP II, allá figura con otro nombre y sus cifras
          no están aquí.
        </p>
      )}
      {perfil.secop1SinCruce && perfil.totalContratosSecop2 > 0 && (
        <p className="text-cuerpo text-textSecondary -mt-2 max-w-3xl leading-snug">
          No encontramos su historia en <strong className="text-textPrimary">SECOP I</strong>: esa
          fuente deja sin NIT a parte de las entidades, así que puede existir con otro nombre.
          Las cifras de abajo son de SECOP II.
        </p>
      )}

      {/* Los nombres de entidad no coinciden entre SECOP I y II, así que SECOP I
          se suma por NIT — pero solo si es inequívoco. Cuando el NIT lo comparten
          varias dependencias, no se puede atribuir a esta entidad y se omite. */}
      {perfil.nitCompartido && (
        <p className="text-cuerpo text-textSecondary -mt-2 max-w-3xl leading-snug">
          Esta entidad comparte su NIT con otras dependencias, así que su historia en
          <strong className="text-textPrimary"> SECOP I</strong> no se pudo sumar por
          separado: por NIT se mezclaría con la de las demás. Las cifras de abajo son de
          SECOP II.
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-8 border-b border-border pb-8">
        <StatCard
          label="Contratos"
          value={perfil.totalContratos.toLocaleString('es-CO')}
          sub={periodo}
        />
        <StatCard
          label="Valor comprometido"
          principal
          value={formatCOP(perfil.valorTotal)}
          sub={
            // SECOP I no reporta pagos (ver ROADMAP.md sección 8): "Pagado" solo
            // cubre SECOP II. Se avisa cuando la entidad también tiene SECOP I.
            soloSecop1
              ? 'SECOP I no reporta pagos'
              : ambasFuentes
                ? `Pagado en SECOP II: ${formatCOP(perfil.valorPagado)} · ${nContratos(perfil.totalContratosSecop1)} de SECOP I sin pagos reportados`
                : `Pagado: ${formatCOP(perfil.valorPagado)}`
          }
        />
        <StatCard
          label="Contratistas"
          value={perfil.contratistas.toLocaleString('es-CO')}
          sub={
            ambasFuentes
              ? `En SECOP II. En SECOP I: ${perfil.contratistasSecop1.toLocaleString('es-CO')}. No se suman: pueden repetirse`
              : 'Personas y empresas distintas a las que ha contratado'
          }
        />
        <StatCard
          label="Sin competencia"
          value={formatPct(pct(perfil.sinCompetencia, perfil.baseCompetencia))}
          sub={ambasFuentes ? 'De sus contratos en SECOP II' : 'Contratos adjudicados de forma directa'}
          tone="warning"
        />
      </div>

      <IndiceSecciones
        secciones={[
          ...(soloSecop1 ? [] : [{ id: 'registro', titulo: 'Cómo registra' }]),
          { id: 'a-quien', titulo: 'A quién contrata' },
          { id: 'adjudica', titulo: 'Cómo adjudica' },
          ...(perfil.porAnio.length > 1 ? [{ id: 'evolucion', titulo: 'Por año' }] : []),
          { id: 'contratos', titulo: 'Contratos más grandes' },
        ]}
      />

      {!soloSecop1 && <Seccion
        id="registro"
        titulo="Cómo registra su información"
        intro="Qué tan completo y consistente queda el rastro público de lo que contrata."
      >
        <Methodology>
          <strong>Errores</strong> son contradicciones del propio dato: contratista sin
          identificación, fecha de fin anterior al inicio, valor en $0 con presupuesto
          comprometido, o pagos por encima del valor.{' '}
          <strong>Información incompleta</strong> son registros que nadie terminó:
          contratos "Cerrado" sin ningún pago reportado, o vencidos hace más de un año
          que siguen "en ejecución".
          <br />
          <br />
          Van separadas porque no son lo mismo ni van de la mano — hay entidades con 96%
          de información incompleta y 0% de errores.{' '}
          <strong>Esto mide el registro, no la contratación:</strong> una entidad puede
          registrar impecablemente y contratar mal, o al revés.
        </Methodology>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-8 max-w-2xl">
          <Tasa
            etiqueta="Errores"
            valor={perfil.calidad.tasaErrores}
            referencia={refNacional?.tasaErrores}
            casos={perfil.calidad.errores}
            total={perfil.totalContratosSecop2}
          />
          <Tasa
            etiqueta="Información incompleta"
            valor={perfil.calidad.tasaIncompletos}
            referencia={refNacional?.tasaIncompletos}
            casos={perfil.calidad.incompletos}
            total={perfil.totalContratosSecop2}
            decimales={1}
          />
        </div>
        {perfil.tieneSecop1 && (
          <p className="text-cuerpo text-textSecondary mt-4 max-w-2xl leading-snug">
            Calculado solo sobre los <strong className="text-textPrimary">
            {perfil.totalContratosSecop2.toLocaleString('es-CO')}</strong> contratos de esta
            entidad en <strong className="text-textPrimary">SECOP II</strong>: SECOP I no
            reporta los campos de pago y estado que estas reglas necesitan.
          </p>
        )}

        {defectos.length > 0 && (
          <ul className="mt-7 space-y-1.5 max-w-2xl">
            {defectos.map(({ d, n }) => (
              <li
                key={d.campo}
                className="flex items-baseline justify-between gap-4 text-cuerpo border-b border-border pb-1.5"
              >
                <span className="text-textPrimary">{d.label}</span>
                <span className="shrink-0 tabular-nums font-semibold text-textPrimary">
                  {n.toLocaleString('es-CO')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>}

      <Seccion
        id="a-quien"
        titulo="A quién contrata"
        intro={
          concentracion != null
            ? `Su principal contratista concentra el ${formatPct(concentracion)} del valor comprometido.`
            : 'Contratistas por valor recibido.'
        }
      >
        <Methodology>
          El porcentaje es sobre el <strong>valor</strong>, no sobre el número de
          contratos. Una concentración alta no indica irregularidad por sí sola: hay
          servicios con un único proveedor posible. Lo que muestra es{' '}
          <strong>dependencia</strong>. Se excluyen los contratos sin identificación del
          contratista, porque no se pueden atribuir a nadie.
        </Methodology>
        <div className="mt-4">
          <ListaBarra
            total={perfil.valorTotal}
            items={perfil.contratistas_lista.map((c) => ({
              clave: c.documento,
              label: c.nombre,
              // Cada contratista lleva a su perfil: la lista mostraba a quién
              // contrata la entidad y no dejaba ir a mirar a ninguno.
              etiqueta: <EnlaceContratista nombre={c.nombre} documento={c.documento} />,
              valor: c.valor,
              valorTexto: copActores(c.valor),
              secundario: c.credito ? `${nContratos(c.n)} · préstamo a la entidad, no una compra` : nContratos(c.n),
            }))}
          />
        </div>
      </Seccion>

      <Seccion
        id="adjudica"
        titulo="Cómo adjudica"
        intro="Modalidades por las que entrega sus contratos, por cantidad."
      >
        <ListaBarra
          total={perfil.totalContratos}
          items={perfil.modalidades.map((m) => ({
            clave: m.modalidad,
            label: etiquetaModalidad(m.modalidad) || 'Sin registro',
            // El "?" explica qué es cada modalidad: el reparto no dice nada si
            // no se sabe qué distingue una licitación de una directa.
            ayuda: m.modalidad,
            valor: m.n,
            // Cada modalidad lleva a esos contratos en el buscador, ya filtrados
            // por esta entidad: de "93% por contratación directa" a cuáles son.
            // Solo las del catálogo de SECOP II, que es lo que el buscador
            // filtra; una etiqueta propia de SECOP I daría una lista vacía.
            etiqueta: MODALIDADES.includes(m.modalidad) ? (
              <Link
                to={`/buscar?${new URLSearchParams({ modalidad: m.modalidad, entidad: perfil.nombre })}`}
                className="enlace-perfil enlace-visible"
              >
                {etiquetaModalidad(m.modalidad)}
              </Link>
            ) : undefined,
            secundario: copModalidades(m.valor),
            nota: /directa/i.test(m.modalidad || '')
              ? 'Sin concurso abierto: la entidad escoge al contratista'
              : undefined,
          }))}
        />
      </Seccion>

      {perfil.porAnio.length > 1 && (
        <Seccion
          id="evolucion"
          titulo="Evolución por año"
          intro="Contratos firmados en cada año. No es un acumulado."
        >
          <ListaBarra
            items={perfil.porAnio.map((a) => ({
              clave: a.anio,
              label: String(a.anio),
              valor: a.n,
              secundario: copAnios(a.valor),
            }))}
          />
        </Seccion>
      )}

      <Seccion
        id="contratos"
        titulo="Contratos de mayor valor"
        intro="Hasta 50 contratos, del más alto al más bajo."
      >
        <DataTable
          columns={columns}
          rows={perfil.contratos}
          keyField="id"
          renderDetail={(row) => <ContractDetail contract={row} />}
        />
      </Seccion>
    </div>
  )
}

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

  return (
    <div>
      <Volver a="/" etiqueta="Ir al Panorama" />
      <QueryState query={query} empty="No encontramos contratos de esta entidad.">
        {(perfil) =>
          perfil.totalContratos === 0 ? (
            <p className="text-lectura text-textSecondary py-8" role="status">
              {perfil.secop1Pendiente
                ? 'Buscando esta entidad en SECOP I…'
                : 'No encontramos contratos registrados con este nombre de entidad.'}
            </p>
          ) : (
            <Perfil perfil={perfil} refNacional={refNacional} />
          )
        }
      </QueryState>
    </div>
  )
}
