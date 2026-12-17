import { Link } from 'react-router-dom'
import { nombreCiudad } from '../lib/nombreLugar'
import { PageHeader } from '../components/layout/Layout'
import { NotaCard } from '../components/ui/NotaCard'
import { EnlaceEntidad, EnlaceContratista } from '../components/ui/EnlacePerfil'
import { useFilters } from '../context/FiltersContext'
import { useNoticiasData } from '../hooks/useNoticias'
import { formatCOP, formatCOPCorto, daysSince, humanDuration, formatPct, formatDate } from '../lib/formatters'
import { esPersonaJuridica } from '../lib/identidad'
import { PESTANAS_ALERTAS, PESTANAS_ERRORES } from '../lib/pestanas'
import { limpiarTexto, limpiarNombre } from '../lib/textoVisible'

/* ---------------------------------------------------------------------------
   Noticias basadas en datos.
   Un feed de notas cortas y factuales generadas EN VIVO desde SECOP: se
   recalculan en cada visita, como el resto del sitio. No hay redacción humana
   ni fuentes externas — cada nota describe un hecho que sale de las mismas
   consultas ya blindadas de Alertas y Errores, y enlaza a la evidencia. Es la
   puerta de entrada que narra las señales que la plataforma ya calcula.

   Dos tipos de nota: agregadas (un conteo del ámbito) y de caso específico
   (el tope de la lista de una alerta, que nombra un contrato). Ambas describen,
   no juzgan — el principio de la plataforma vive también aquí.
--------------------------------------------------------------------------- */

// Conserva el filtro geográfico activo al enlazar a la sección de destino, para
// que el feed sea coherente de punta a punta: si la nota habla de Antioquia, el
// enlace lleva a la alerta ya filtrada por Antioquia.
function conFiltros(path, t, filters) {
  const p = new URLSearchParams()
  if (t) p.set('t', t)
  if (filters.department) p.set('departamento', filters.department)
  if (filters.city) p.set('ciudad', filters.city)
  if (filters.entity) p.set('entidad', filters.entity)
  const qs = p.toString()
  return qs ? `${path}?${qs}` : path
}

// Qué se contrató, corto y con mayúscula inicial: es lo que distingue un caso
// del siguiente cuando la entidad se repite ("Departamento del Atlántico" dos
// veces no decía nada).
function objetoCorto(texto, max = 90) {
  const s = limpiarTexto(texto || '').trim()
  if (!s) return null
  const o = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
  return o.length > max ? `${o.slice(0, max).replace(/\s+\S*$/, '')}…` : o
}

// Un caso de la lista "También": toda la fila es UN enlace (al contrato o al
// perfil). Arriba el dato y quién; debajo, en gris y en un renglón, el detalle.
// Antes eran dos enlaces seguidos (objeto y entidad) y se leían como uno.
function Caso({ to, dato, quien, detalle }) {
  return (
    <Link to={to} className="group -mx-2 flex items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-surface">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <b className="font-bold text-textPrimary tabular-nums whitespace-nowrap">{dato}</b>
          <span className="text-textPrimary truncate">{limpiarNombre(quien)}</span>
        </span>
        {detalle && <span className="block truncate text-textSecondary">{detalle}</span>}
      </span>
      <span className="text-textSecondary group-hover:text-primary" aria-hidden="true">→</span>
    </Link>
  )
}
const aContrato = (id) => `/buscar?${new URLSearchParams({ q: id })}`
const aContratista = (doc) => `/contratista/${encodeURIComponent(doc)}`

// Las notas de caso nombran UN contrato: el texto que lo nombra lleva a él (el
// buscador lo abre por su código), sin pasar por la lista de la alerta.
function EnlaceContrato({ id, children }) {
  if (!id) return children
  return (
    <Link to={`/buscar?${new URLSearchParams({ q: id })}`} className="enlace-perfil enlace-visible">
      {children}
    </Link>
  )
}

export function Noticias() {
  const { filters } = useFilters()

  // En desarrollo, mismas queries y mismas query keys que Alertas/Errores
  // (la caché se reaprovecha al navegar entre secciones). En producción,
  // una sola petición cacheada a /api/noticias — ver useNoticias.js.
  const {
    adicion, obra, cerrado, sinContratista, fechas, generadoEn,
    competencia, prorrogas, concentracion, directa,
  } = useNoticiasData(filters)

  const ambito = nombreCiudad(filters.city, filters.department) || filters.department || 'Colombia'
  // A prueba de nulos: un dato faltante en UNA nota tumbaba la sección entera.
  // Pasó con el Valle del Cauca (oct 2026): el tercer caso de adición de tiempo
  // no tenía plazo original reconstruible y "Noticias" mostraba "Algo falló".
  const num = (n) => (n == null ? '—' : n.toLocaleString('es-CO'))
  const finDiasPlazo = (c) => c.plazoOriginal + (c.diasAcumulados || 0)
  // --- Caso específico: adición de tiempo (la nota insignia del roadmap) ---
  const notaAdicion = (() => {
    const base = { key: 'adicion', categoria: 'Adición de tiempo', icon: 'reloj', tono: 'warning' }
    if (adicion.lista.isLoading) return { ...base, cargando: true }
    // Las tres primeras filas de la pestaña a la que enlaza, tal cual y en su
    // orden. NO se filtra ni se reordena aquí: cualquier criterio propio haría
    // que "el caso del que habla la noticia" y "lo primero que se ve al seguir
    // el enlace" volvieran a ser cosas distintas, que es el bug que esto
    // arregla. Si el destino cambia de orden o de guardas, la noticia le sigue
    // sola.
    const casos = adicion.lista.data || []
    const a = casos[0]
    if (!a) return null
    return {
      ...base,
      cifra: a.pctAdicion != null ? `+${num(a.pctAdicion)}%` : `+${num(a.diasAcumulados)} días`,
      unidad: 'de plazo',
      contexto: 'Que un contrato se prorrogue no es irregular por sí solo; lo llamativo es la magnitud. Mostramos varias por si la primera es un error de registro.',
      enlace: { to: conFiltros('/alertas', PESTANAS_ALERTAS.adiciones, filters), texto: 'Ver todas las adiciones de tiempo' },
      titular: (
        <>
          <EnlaceContrato id={a.id}>Un contrato</EnlaceContrato> de <strong><EnlaceEntidad nombre={a.entityName} /></strong>
          {a.plazoOriginal != null ? <> pasó de {num(a.plazoOriginal)} a {num(finDiasPlazo(a))} días de plazo</> : <> amplió su plazo</>}.
          {a.posibleError && <span className="text-textSecondary font-normal"> Puede ser un error de registro: más de diez veces su plazo original.</span>}
        </>
      ),
      objeto: objetoCorto(a.description, 140),
      secundarios: casos.slice(1, 3).map((c) => ({
        key: c.id,
        node: (
          <Caso
            to={aContrato(c.id)}
            dato={c.pctAdicion != null ? `+${num(c.pctAdicion)}%` : `+${num(c.diasAcumulados)} días`}
            quien={c.entityName}
            detalle={`${c.plazoOriginal != null ? `De ${num(c.plazoOriginal)} a ${num(finDiasPlazo(c))} días` : ''}${c.posibleError ? ' · posible error de registro' : ''}${objetoCorto(c.description) ? ` · ${objetoCorto(c.description)}` : ''}`}
          />
        ),
      })),
    }
  })()

  // Los nombres de estas notas —en el titular y en "También"— llevan a su
  // perfil, con la misma marca visible que en el resto del sitio. Antes eran
  // texto: la nota contaba que una empresa prorrogó el 59% de sus contratos y
  // para mirarla había que ir a buscarla.

  // --- Caso específico: obra paralizada ---
  const notaObra = (() => {
    const base = { key: 'obra', categoria: 'Obra vencida', icon: 'alerta', tono: 'danger' }
    if (obra.lista.isLoading) return { ...base, cargando: true }
    const casos = (obra.lista.data || []).filter((x) => x.sinEjecutar)
    const o = casos[0]
    if (!o) return null
    const venc = humanDuration(daysSince(o.endDate))
    return {
      ...base,
      // Antes decía que el dinero pendiente "es evidencia de que la obra no
      // terminó". No lo era: las obras que encabezaban la nota no tenían ni un
      // pago ni una factura registrados (ver condicionesObraParalizada).
      cifra: formatCOPCorto(o.sinEjecutar),
      unidad: 'sin ejecutar',
      contexto: 'Solo cuenta obras con algún pago o factura registrados y a las que les falta al menos el 10% del valor; lo sin ejecutar es lo que falta por facturar o pagar. Su plazo venció hace más de seis meses. Mostramos varias por si la primera es un dato atípico.',
      enlace: { to: conFiltros('/alertas', PESTANAS_ALERTAS.obra, filters), texto: 'Ver las obras paralizadas' },
      titular: (
        <>
          Es lo que falta por ejecutar de <EnlaceContrato id={o.id}>una obra</EnlaceContrato> de <strong><EnlaceEntidad nombre={o.entityName} /></strong>
          {venc ? `, vencida hace ${venc}` : ', ya vencida'}.
        </>
      ),
      objeto: objetoCorto(o.description, 140),
      secundarios: casos.slice(1, 3).map((c) => ({
        key: c.id,
        node: <Caso to={aContrato(c.id)} dato={formatCOPCorto(c.sinEjecutar)} quien={c.entityName} detalle={objetoCorto(c.description)} />,
      })),
    }
  })()

  // --- Patrón de contratista: prórrogas repetidas (solo empresas) ---
  const notaProrrogas = (() => {
    const base = { key: 'prorrogas', categoria: 'Patrón de prórrogas', icon: 'reloj', tono: 'warning' }
    if (prorrogas.isLoading) return { ...base, cargando: true }
    const ref = prorrogas.data?.referencia
    // Solo empresas (NIT) y presentes en varias entidades: una prórroga aislada
    // es ruido; el mismo patrón frente a varias contrapartes deja de ser
    // casualidad. Las personas naturales quedan fuera a propósito (identidad.js).
    const casos = (prorrogas.data?.contratistas || []).filter(
      (c) => esPersonaJuridica(c.tipoDocumento) && c.entidades >= 3 && c.nombre,
    )
    const c0 = casos[0]
    if (!c0 || !ref) return null
    return {
      ...base,
      cifra: `${Math.round(c0.tasaProrroga)}%`,
      unidad: 'con prórroga',
      contexto: `Una prórroga aislada no dice nada; el mismo patrón frente a varias entidades deja de ser casualidad. El promedio nacional es ${formatPct(ref.tasaProrroga)}.`,
      enlace: { to: `/contratista/${encodeURIComponent(c0.documento)}`, texto: 'Ver el perfil de la empresa' },
      titular: (
        <>
          <strong><EnlaceContratista nombre={c0.nombre} documento={c0.documento} /></strong> tuvo prórroga en esa parte de sus{' '}
          {num(c0.total)} contratos, con <strong>{num(c0.entidades)} entidades distintas</strong>.
        </>
      ),
      secundarios: casos.slice(1, 3).map((c) => ({
        key: c.documento,
        node: (
          <Caso to={aContratista(c.documento)} dato={`${Math.round(c.tasaProrroga)}%`} quien={c.nombre} detalle={`Con ${num(c.entidades)} entidades`} />
        ),
      })),
    }
  })()

  // --- Patrón de contratista: concentración con una sola entidad (nacional) ---
  const notaConcentracion = (() => {
    // Se mide a nivel nacional (lección de Vaupés); en una vista filtrada por
    // territorio sería incoherente, así que se oculta cuando hay filtro activo.
    if (filters.department || filters.city || filters.entity) return null
    const base = { key: 'concentracion', categoria: 'Concentración con una entidad', icon: 'rankings', tono: 'warning' }
    if (concentracion.isLoading) return { ...base, cargando: true }
    const casos = (concentracion.data || []).filter((c) => esPersonaJuridica(c.tipoDocumento) && c.nombre)
    const c0 = casos[0]
    if (!c0) return null
    return {
      ...base,
      cifra: formatCOPCorto(c0.valor),
      unidad: 'con una entidad',
      contexto: 'Trabajar con una sola entidad no es irregular, pero concentrar montos altos en una sola relación vale la pena mirarlo. Se mide en todo el país: dentro de un departamento tener un único contratante suele ser lo normal.',
      enlace: { to: `/contratista/${encodeURIComponent(c0.documento)}`, texto: 'Ver el perfil de la empresa' },
      titular: (
        <>
          <strong><EnlaceContratista nombre={c0.nombre} documento={c0.documento} /></strong> recibió ese valor en {num(c0.contratos)}{' '}
          contratos, todos con una sola entidad: <EnlaceEntidad nombre={c0.entidad} />.
        </>
      ),
      secundarios: casos.slice(1, 3).map((c) => ({
        key: c.documento,
        node: (
          <Caso to={aContratista(c.documento)} dato={formatCOPCorto(c.valor)} quien={c.nombre} detalle={`${num(c.contratos)} contratos con ${limpiarNombre(c.entidad)}`} />
        ),
      })),
    }
  })()

  // --- Patrón de contratista: directa de gran cuantía (la modalidad la elige la entidad) ---
  const notaDirecta = (() => {
    const base = { key: 'directa', categoria: 'Sin concurso, contratos grandes', icon: 'billete', tono: 'warning' }
    if (directa.isLoading) return { ...base, cargando: true }
    const casos = (directa.data || []).filter((c) => esPersonaJuridica(c.tipoDocumento) && c.nombre)
    const c0 = casos[0]
    if (!c0) return null
    return {
      ...base,
      cifra: formatCOPCorto(c0.valor),
      unidad: 'sin concurso',
      contexto: 'La modalidad la elige la entidad, no el contratista. Aun así, dónde se acumula la contratación directa de mayor valor es una pregunta de veeduría. No cuenta los créditos con bancos ni los contratos entre entidades públicas, que por ley van sin concurso.',
      enlace: { to: `/contratista/${encodeURIComponent(c0.documento)}`, texto: 'Ver el perfil de la empresa' },
      titular: (
        <>
          <strong><EnlaceContratista nombre={c0.nombre} documento={c0.documento} /></strong> recibió ese valor en {ambito}, en{' '}
          {num(c0.contratos)} contratos adjudicados sin concurso.
        </>
      ),
      secundarios: casos.slice(1, 3).map((c) => ({
        key: c.documento,
        node: (
          <Caso to={aContratista(c.documento)} dato={formatCOPCorto(c.valor)} quien={c.nombre} detalle={`${num(c.contratos)} contratos sin concurso`} />
        ),
      })),
    }
  })()

  // --- Agregada: estructura de la competencia ---
  const notaCompetencia = (() => {
    const base = { key: 'competencia', categoria: 'Competencia', icon: 'categorias', tono: 'neutral' }
    if (competencia.isLoading) return { ...base, cargando: true }
    const d = competencia.data
    if (!d || d.pct == null) return null
    return {
      ...base,
      cifra: `${Math.round(d.pct)} de cada 100`,
      unidad: 'sin concurso',
      contexto: 'La contratación directa es legal en muchos casos, pero sin concurso nada disciplina el precio.',
      enlace: { to: conFiltros('/', null, filters), texto: 'Ver el desglose en el Panorama' },
      titular: (
        <>
          Así se adjudican los contratos de SECOP II en {ambito}: por contratación directa, sin abrir un concurso.
        </>
      ),
    }
  })()

  // --- Agregada: cerrados sin pago registrado ---
  const notaCerrado = (() => {
    const base = { key: 'cerrado', categoria: 'Registro de pagos', icon: 'billete', tono: 'warning' }
    if (cerrado.conteo.isLoading) return { ...base, cargando: true }
    const d = cerrado.conteo.data
    if (!d?.total) return null
    return {
      ...base,
      cifra: num(d.total),
      contexto: 'Casi siempre falta el dato, no el pago: SECOP deja el campo vacío en un tercio de los contratos cerrados.',
      enlace: { to: conFiltros('/errores', PESTANAS_ERRORES.cerradosinpago, filters), texto: 'Ver los contratos' },
      titular: (
        <>
          Contratos de {ambito} que se dieron por cerrados sin registrar un solo pago
          {d.valor ? <>: <strong>{formatCOP(d.valor)}</strong> sin rastro</> : null}.
        </>
      ),
    }
  })()

  // --- Agregada: contratos sin contratista identificado ---
  const notaSinContratista = (() => {
    const base = { key: 'sincontratista', categoria: 'Contratista sin identificar', icon: 'alerta', tono: 'danger' }
    if (sinContratista.conteo.isLoading) return { ...base, cargando: true }
    const d = sinContratista.conteo.data
    if (!d?.total) return null
    return {
      ...base,
      cifra: num(d.total),
      contexto: 'Sin el NIT o la cédula del contratista, ese pago público no se puede rastrear.',
      enlace: { to: conFiltros('/errores', PESTANAS_ERRORES.sincontratista, filters), texto: 'Ver los contratos' },
      titular: (
        <>
          Contratos de {ambito} que no registran a quién se le pagó
          {d.valor ? <>: <strong>{formatCOP(d.valor)}</strong> involucrados</> : null}.
        </>
      ),
    }
  })()

  // --- Agregada: fechas imposibles ---
  const notaFechas = (() => {
    const base = { key: 'fechas', categoria: 'Fechas imposibles', icon: 'calendario', tono: 'danger' }
    if (fechas.conteo.isLoading) return { ...base, cargando: true }
    const d = fechas.conteo.data
    if (!d?.total) return null
    return {
      ...base,
      cifra: num(d.total),
      contexto: 'Un contrato no puede terminar antes de empezar: casi siempre es un error de digitación de la entidad.',
      enlace: { to: conFiltros('/errores', PESTANAS_ERRORES.fechas, filters), texto: 'Ver los contratos' },
      titular: (
        <>
          Contratos de {ambito} con una fecha de fin anterior a su fecha de inicio.
        </>
      ),
    }
  })()

  const notas = [
    notaAdicion, notaObra, notaProrrogas, notaConcentracion, notaDirecta,
    notaCompetencia, notaCerrado, notaSinContratista, notaFechas,
  ].filter(Boolean)

  const algoCargando = notas.some((n) => n.cargando)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Señales del día"
        subtitle="Observaciones automáticas sobre los datos de SECOP, no noticias de prensa. Cada una enlaza a la evidencia: describen hechos, no hacen juicios."
      />

      <p className="text-nota text-textSecondary -mt-2">
        {generadoEn
          ? <>Calculadas con los datos de SECOP del <strong className="font-semibold text-textPrimary">{formatDate(generadoEn)}</strong>. Se recalculan cada día.</>
          : 'Se recalculan cada día con los datos de SECOP.'}
      </p>

      {notas.length === 0 && !algoCargando ? (
        <p className="text-textSecondary py-12">
          No hay observaciones para este filtro. Prueba con un ámbito más amplio.
        </p>
      ) : (
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)] md:grid-cols-2 [&>*]:min-w-0">
          {notas.map((n) => (
            <NotaCard
              key={n.key}
              categoria={n.categoria}
              icon={n.icon}
              tono={n.tono}
              cargando={n.cargando}
              cifra={n.cifra}
              objeto={n.objeto}
              unidad={n.unidad}
              secundarios={n.secundarios}
              contexto={n.contexto}
              enlace={n.enlace}
            >
              {n.titular}
            </NotaCard>
          ))}
        </div>
      )}
    </div>
  )
}
