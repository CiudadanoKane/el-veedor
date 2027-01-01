import { Link } from 'react-router-dom'
import { useBusquedaWeb } from '../../hooks/useBusquedaWeb'
import { esFuenteOficial } from '../../lib/busquedaWeb'
import { esDelContrato } from '../../lib/numeroEnSecop'
import { formatDate } from '../../lib/formatters'
import { Seccion } from './Seccion'

// "En las noticias y fuentes públicas": lo que la prensa, las entidades y los
// órganos de control dicen sobre lo que se busca, debajo de los contratos de
// SECOP.
//
// La pieza que más vale es el puente: si una noticia menciona el número de un
// proceso, ya se comprobó en SECOP (api/buscar-ia.js) y la tarjeta lleva a ese
// contrato aquí mismo. Un número que SECOP no tiene no se enlaza: se dice.
//
// Los resúmenes los escribe una IA a partir de la fuente; por eso se rotulan
// así, y el enlace al medio va siempre a la vista para leer el original.
export const ID_PRENSA = 'en-la-prensa'

export function ResultadosWeb({ consulta }) {
  const query = useBusquedaWeb(consulta)
  if (!import.meta.env.PROD || !consulta) return null

  const resultados = query.data?.resultados ?? []

  return (
    <Seccion
      id={ID_PRENSA}
      titulo="En las noticias y fuentes públicas"
      tono="primary"
      icono="noticias"
      intro={<>Lo que dicen la prensa y las páginas oficiales (alcaldías, gobernaciones, Contraloría) sobre «{consulta}». Los
        resúmenes los escribe una IA a partir de cada fuente: ábrela para leer el original.</>}
    >
     <div aria-live="polite">
      {query.isLoading && (
        <p className="flex items-center gap-2 text-cuerpo text-textSecondary">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          Buscando en la prensa y fuentes públicas… tarda unos segundos.
        </p>
      )}

      {query.isError && (
        <p className="text-cuerpo text-textSecondary">
          {query.error?.estado === 429
            ? 'Hiciste varias búsquedas seguidas y la de prensa necesita un descanso: espera un minuto.'
            : 'No se pudo buscar en la prensa ahora.'}{' '}
          Los contratos de arriba no dependen de esto.{' '}
          <button type="button" onClick={() => query.refetch()} className="font-semibold text-primary enlace-sutil">Reintentar</button>
        </p>
      )}

      {query.isSuccess && resultados.length === 0 && (
        <p className="text-cuerpo text-textSecondary">
          No encontramos noticias ni documentos públicos sobre esta búsqueda.
        </p>
      )}

      {resultados.length > 0 && (
        <ListaFuentes resultados={resultados} />
      )}
     </div>
    </Seccion>
  )
}

// La lista de fuentes, igual aquí y en la ficha de un contrato (`contrato`).
export function ListaFuentes({ resultados, contrato }) {
  return (
    <ul className="divide-y divide-border/70">
      {resultados.map((r) => (
        <li key={r.url} className="py-4 first:pt-0 last:pb-0">
          {/* "Fuente oficial": lo que publica una alcaldía de su propia
              obra es su versión, no la de la prensa. */}
          <div className="text-nota text-textSecondary">
            {esFuenteOficial(r.dominio) ? 'Fuente oficial' : 'Noticia'} · <span className="font-semibold text-textPrimary">{r.fuente}</span>
            {r.fecha && <> · {formatDate(r.fecha)}</>}
          </div>
          <a
            href={r.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-lectura font-semibold leading-snug enlace-perfil enlace-visible"
          >
            {r.titulo} <span aria-hidden>↗</span>
          </a>
          {r.resumen && (
            <p className="mt-1.5 text-cuerpo text-textSecondary leading-snug">{r.resumen}</p>
          )}
          <Proceso r={r} contrato={contrato} />
        </li>
      ))}
    </ul>
  )
}

function Proceso({ r, contrato }) {
  if (!r.procesoMencionado) return null
  if (contrato && esDelContrato(r.procesoMencionado, contrato)) {
    return (
      <p className="mt-3 text-nota text-textSecondary">
        Cita el número de este contrato: <strong className="break-words">{r.procesoMencionado}</strong>.
      </p>
    )
  }
  // SECOP no respondió: no sabemos si está, así que no se dice nada.
  if (r.procesoSinVerificar) return null
  if (!r.proceso) {
    return (
      <p className="mt-3 text-nota text-textSecondary">
        Cita el número <strong className="break-words">{r.procesoMencionado}</strong>. No lo encontramos en SECOP II:
        puede estar en SECOP I o escrito de otra forma.
      </p>
    )
  }
  const { numero, tipo, entidad, entidades } = r.proceso
  const params = new URLSearchParams({ numero })
  return (
    <div className="mt-3">
      <Link
        to={`/investigar?${params}`}
        className="toque inline-flex items-center gap-1 text-cuerpo font-semibold text-primary enlace-visible"
      >
        Ver el {tipo === 'contrato' ? 'contrato' : 'proceso'} {numero} en El Veedor →
      </Link>
      <p className="mt-1 text-nota text-textSecondary leading-snug">
        {entidad
          ? `De ${entidad}, verificado en SECOP.`
          : entidades > 1
            ? `Ese número lo usan ${entidades} entidades en SECOP; revisa cuál es la de la noticia.`
            : 'Verificado en SECOP.'}
      </p>
    </div>
  )
}
