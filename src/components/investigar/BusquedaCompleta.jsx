import { mensajeDeError } from '../../lib/errores'
import { useState } from 'react'
import { Seccion as SeccionBase } from '../ui/Seccion'
import { Link } from 'react-router-dom'
import { useFilters } from '../../context/FiltersContext'
import { useBusqueda } from '../../hooks/useBusqueda'
import { useBusquedaDocumentos } from '../../hooks/useBusquedaDocumentos'
import { useBusquedaAproximada } from '../../hooks/useBusquedaAproximada'
import { usePuentePrensa } from '../../hooks/useBusquedaWeb'
import { useContratosPorId } from '../../hooks/useContratosPorId'
import { palabrasClave } from '../../lib/busquedaAproximada'
import { sinTildes } from '../../lib/acentos'
import { PESTANAS_ALERTAS } from '../../lib/pestanas'
import { OBRAS_SUSPENDIDAS } from '../../lib/filtrosInvestigar'
import { haySenales } from '../../lib/senalesInvestigar'
import { AdjudicadosSinContrato } from '../ui/AdjudicadosSinContrato'
import { ResultadosWeb } from '../ui/ResultadosWeb'
import { TablaContratos } from './TablaContratos'
import { useDuenoDelNit } from '../../hooks/useInvestigar'
import { limpiarNombre } from '../../lib/textoVisible'
import { Icon } from '../ui/Icon'

// La búsqueda completa, dentro de Investigar. La tabla responde con lo que
// dice el objeto del contrato; esto suma, en la misma página, lo que la tabla
// no alcanza a ver:
// - un número de proceso o de contrato, en las dos fuentes y en los procesos;
// - los documentos anexos que nombran lo buscado (el nombre coloquial de una
//   obra casi nunca está en el objeto: "calle 72" está en el presupuesto);
// - si la frase exacta trajo poco, los contratos con todas sus palabras
//   aunque no juntas, y los que nombra la prensa;
// - lo adjudicado que todavía no es contrato;
// - las noticias, y el aviso cuando se pregunta algo que SECOP no registra.
// Hasta dic 2026 todo esto vivía en otra página (/investigar/ampliada).

const norm = (s) => sinTildes(s || '').replace(/\s+/g, ' ').trim()

// Preguntas de juicio que SECOP no registra como texto —nadie escribe
// "sobrecosto" en el objeto de su contrato— y el indicador de Alertas que más
// se les acerca. La IA elige el tema (campo "tema" en api/buscar-ia.js).
const TEMAS = {
  adiciones_valor: {
    pestana: PESTANAS_ALERTAS.adicionescosto,
    explica: 'SECOP no dice si un contrato tiene sobrecostos. Lo que sí registra es cuánta plata se le sumó después de firmado.',
    enlace: 'Ver las adiciones de presupuesto',
  },
  adiciones_plazo: {
    pestana: PESTANAS_ALERTAS.adiciones,
    explica: 'SECOP no marca un contrato como retrasado. Aquí ves los que registran alguna prórroga del plazo.',
    enlace: 'Ver las prórrogas de plazo',
  },
  vencidos: {
    pestana: PESTANAS_ALERTAS.vencidos,
    explica: 'SECOP no dice si un contrato está retrasado. Aquí ves los que siguen abiertos con el plazo ya vencido; muchos pudieron terminar sin que nadie cerrara el registro.',
    enlace: 'Verlos por antigüedad en Alertas',
  },
  obra_paralizada: {
    explica: 'SECOP no marca una obra como abandonada. Aquí ves lo más cercano: las que siguen abiertas con el plazo vencido. También están las que la entidad registró como suspendidas. Ninguna de las dos prueba que esté abandonada.',
    enlaces: [
      ['/investigar', OBRAS_SUSPENDIDAS, 'Ver las obras suspendidas'],
    ],
  },
}

export function AvisoTema({ tema }) {
  const { rutaConAmbito } = useFilters()
  const t = TEMAS[tema]
  if (!t) return null
  return (
    <div className="border-l-2 border-primary pl-3 max-w-2xl">
      <p className="m-0 text-cuerpo text-textPrimary leading-snug">{t.explica}</p>
      {(t.enlaces || [['/alertas', { t: t.pestana }, t.enlace]]).map(([ruta, extra, texto]) => (
        <Link
          key={texto}
          to={rutaConAmbito(ruta, extra)}
          className="toque mt-1 mr-4 inline-block text-cuerpo font-semibold text-primary enlace-visible"
        >
          {texto} →
        </Link>
      ))}
    </div>
  )
}

// Tarjeta, como el resto del sitio. La tabla va de borde a borde en el teléfono.
const Seccion = ({ titulo, explica, icono = 'documento', children }) => (
  <SeccionBase titulo={titulo} intro={explica} tono="primary" icono={icono}>{children}</SeccionBase>
)

function Cargando({ texto }) {
  return (
    <p className="flex items-center gap-2 text-cuerpo text-textSecondary">
      <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      {texto}
    </p>
  )
}

// Un número de proceso o de contrato: se busca en SECOP II, SECOP I y los
// procesos, sin los filtros de la tabla (quien pega un número quiere ese
// contrato, esté cerrado o en otra ciudad). El lugar elegido solo pone
// primero los de aquí.
export function ResultadosPorNumero({ numero, geo, abierto, abrir }) {
  const query = useBusqueda({ texto: numero, orden: 'valor' }, geo)
  const filas = query.data?.contratos ?? []
  const dueno = useDuenoDelNit(numero).data
  const esNit = !!(dueno?.entidad || dueno?.contratista)
  return (
    <section aria-live="polite">
      {esNit && (
        <div className="mb-5">
          <p className="m-0 mb-2 text-cuerpo font-semibold">{numero} es un NIT. ¿Qué contratos quieres ver?</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              ['entidad', 'edificio', 'Los que firma como entidad', { entidad: dueno.entidad?.nombre }],
              ['contratista', 'persona', 'Los que recibe como contratista', { contratista: numero }],
            ].map(([k, icono, rotulo, filtro]) => dueno[k] && (
              <Link
                key={k}
                to={`/investigar?${new URLSearchParams({ ...filtro, periodo: 'todo' })}`}
                className="flex items-center gap-3 rounded-xl bg-bg p-3.5 ring-1 ring-border hover:ring-2 hover:ring-primary"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Icon name={icono} className="h-5 w-5" /></span>
                <span className="min-w-0 text-cuerpo leading-snug">
                  <span className="block text-nota text-textSecondary">{rotulo}</span>
                  <b className="font-semibold">{limpiarNombre(dueno[k].nombre)}</b>
                  <span className="block text-nota font-semibold text-primary">{dueno[k].n.toLocaleString('es-CO')} en SECOP II →</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
      {query.isLoading ? (
        <Cargando texto={`Buscando el número ${numero} en SECOP II, SECOP I y los procesos…`} />
      ) : query.isError ? (
        <p className="text-cuerpo text-textSecondary">
          {mensajeDeError(query.error)}{' '}
          <button type="button" onClick={() => query.refetch()} className="font-semibold text-primary enlace-sutil">Reintentar</button>
        </p>
      ) : !filas.length ? (
        <p className="text-cuerpo text-textSecondary max-w-2xl">
          Ningún contrato de SECOP II ni de SECOP I tiene el número «{numero}». Si el proceso es reciente, puede que
          todavía no tenga contrato firmado.
        </p>
      ) : (
        <>
          <p className="m-0 mb-2 text-cuerpo">
            <b className="text-titulo-2 font-extrabold tabular-nums">{filas.length.toLocaleString('es-CO')}</b>{' '}
            {filas.length === 1 ? 'contrato con' : 'contratos con'} el número «{numero}»
            {query.data?.entidades > 1 && !esNit && <span className="text-textSecondary">. Varias entidades usan el mismo número: revisa cuál es.</span>}
          </p>
          <TablaContratos filas={filas} abierto={abierto} abrir={abrir} numerar={false} />
        </>
      )}
      <AdjudicadosSinContrato texto={numero} filtrosGeo={geo} className="mt-5" />
    </section>
  )
}

// Lo que suma la búsqueda a la tabla, debajo de ella. `vistos`: los contratos
// que la tabla ya muestra, para no repetirlos.
export function MasDeLaBusqueda({ f, sector, geo, lugar, totalN, vistos, abierto, abrir }) {
  const texto = f.q
  const criterios = {
    texto,
    sector,
    orden: f.orden === 'fecha' ? 'reciente' : 'valor',
    estados: f.estados,
    modalidad: f.modalidad,
    tipo: f.tipo,
    segmento: f.segmento,
    valorMin: f.valorMin,
    valorMax: f.valorMax,
    fechaDesde: f.desde,
    fechaHasta: f.hasta,
    terminos: [],
  }
  // Los anexos están en SECOP II (2021 en adelante) y no saben de entidad ni
  // de contratista: con esos filtros traerían contratos que la tabla excluye.
  const conAnexos = f.fuente === '2' && !f.entidad && !f.contratista && !haySenales(f) && !!(texto || sector)
  const documentos = useBusquedaDocumentos(criterios, geo, { pausada: !conAnexos })
  // Lo que ya dice la frase en el objeto está en la tabla (en esta página o en
  // otra): de los anexos, solo lo nuevo.
  const enAnexos = (documentos.data?.contratos ?? [])
    .filter((c) => !vistos.has(c.id) && !(texto && norm(c.description).includes(norm(texto))))

  // Si la frase exacta encontró poco (menos de 5), las otras dos vías.
  const poco = totalN != null && totalN < 5
  const pedirAproximada = f.fuente === '2' && !f.contratista && !haySenales(f) && poco && palabrasClave(texto).length >= 2
  const aproximada = useBusquedaAproximada(criterios, geo, pedirAproximada)
  const casiTodas = aproximada.data?.todas === false
  const aproximados = pedirAproximada
    ? (aproximada.data?.contratos ?? []).filter((c) => !vistos.has(c.id) && !enAnexos.some((a) => a.id === c.id))
    : []

  const consultaPrensa = texto && texto.length >= 3
    ? [texto, ...[sector, lugar].filter((x) => x && !norm(texto).includes(norm(x)))].join(' ')
    : ''
  const puente = usePuentePrensa(consultaPrensa, { departamento: geo.department, ciudad: geo.city }, poco && !!consultaPrensa)
  const medio = puente.data?.fuentes?.[0]?.dominio || 'la prensa'
  const yaListados = new Set([...vistos, ...enAnexos.map((c) => c.id), ...aproximados.map((c) => c.id)])
  const idsPuente = poco
    ? [...new Set((puente.data?.obras ?? []).flatMap((o) => o.contratos.map((c) => c.id)))].filter((id) => !yaListados.has(id)).slice(0, 6)
    : []
  const dePrensa = useContratosPorId(idsPuente).data ?? []

  const buscandoAnexos = conAnexos && documentos.isLoading
  const elSector = sector || documentos.data?.sectorDeducido
  const que = [texto && `«${texto}»`, elSector && `«${elSector}»`].filter(Boolean).join(' o ')
  // Con todas las palabras, la lista entera. A falta de alguna, se parecen poco
  // («túnel Caribe Verde» traía 50 del Malecón): cinco, y después de la prensa.
  const [todasLasParecidas, setTodasLasParecidas] = useState(false)
  const parecidas = casiTodas && !todasLasParecidas ? aproximados.slice(0, 5) : aproximados
  const bloqueParecidas = aproximados.length > 0 && (
    <Seccion
      titulo={casiTodas ? 'Contratos parecidos' : 'Con todas las palabras, aunque no juntas'}
      explica={casiTodas
        ? `Tienen casi todas las palabras de «${texto}», pero no todas. Pueden no ser lo que buscas.`
        : `La frase exacta encontró poco. Estos contratos tienen las palabras de «${texto}» en otro orden o separadas: revisa si son lo que buscas.`}
    >
      <TablaContratos filas={parecidas} abierto={abierto} abrir={abrir} numerar={false} />
      {parecidas.length < aproximados.length && (
        <button type="button" onClick={() => setTodasLasParecidas(true)} className="toque mt-3 text-cuerpo font-semibold text-primary enlace-visible">
          Ver los {aproximados.length}
        </button>
      )}
    </Seccion>
  )

  return (
    <>
      {(buscandoAnexos || enAnexos.length > 0) && (
        <Seccion
          titulo="También en los documentos anexos"
          explica={`Contratos cuyos archivos (presupuestos, anexos técnicos, planos) nombran ${que}, aunque el objeto del contrato no lo diga. Solo SECOP II, desde 2021.`}
        >
          {buscandoAnexos ? (
            <Cargando texto="Buscando en los nombres de los documentos anexos…" />
          ) : (
            <TablaContratos
              filas={enAnexos}
              abierto={abierto}
              abrir={abrir}
              numerar={false}
              nota={(r) => r.documentos?.length
                ? `Encontrado en: ${r.documentos[0]}${r.documentos.length > 1 ? ` y ${r.documentos.length - 1} archivo${r.documentos.length > 2 ? 's' : ''} más` : ''}`
                : ''}
            />
          )}
        </Seccion>
      )}

      {pedirAproximada && aproximada.isLoading && <Cargando texto="Buscando contratos con palabras parecidas…" />}
      {!casiTodas && bloqueParecidas}

      {dePrensa.length > 0 && (
        <Seccion
          titulo="Los que nombra la prensa"
          icono="noticias"
          explica={`Contratos que ${medio} asocia con «${texto}». Los encontró una IA leyendo las noticias: compruébalo en el detalle de cada uno.`}
        >
          <TablaContratos filas={dePrensa} abierto={abierto} abrir={abrir} numerar={false} nota={() => `Lo nombra ${medio}`} />
        </Seccion>
      )}

      {texto && <AdjudicadosSinContrato texto={texto} filtrosGeo={geo} className="" />}

      {consultaPrensa && <ResultadosWeb consulta={consultaPrensa} />}

      {casiTodas && bloqueParecidas}
    </>
  )
}
