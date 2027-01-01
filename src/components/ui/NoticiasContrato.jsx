import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNoticiasContrato, claveNoticias } from '../../hooks/useBusquedaWeb'
import { consultaDeContrato } from '../../lib/noticiasContrato'
import { ListaFuentes } from './ResultadosWeb'
import { Icon } from './Icon'

// «¿Qué se ha publicado?»: prensa y páginas oficiales sobre este contrato. Solo
// al tocar el botón: cada búsqueda cuesta y muchos contratos no tienen prensa.
export function NoticiasContrato({ contrato }) {
  const busqueda = consultaDeContrato(contrato)
  const cliente = useQueryClient()
  // Al volver a abrir la ficha, lo que ya se buscó sigue ahí.
  const [pedido, setPedido] = useState(() => !!busqueda && !!cliente.getQueryData(claveNoticias(busqueda.consulta)))
  const query = useNoticiasContrato(busqueda?.consulta, pedido)
  if (!busqueda) return null

  const resultados = query.data?.resultados ?? []
  const propias = resultados.filter((r) => r.relacion === 'contrato')
  const contexto = resultados.filter((r) => r.relacion !== 'contrato')

  return (
    // La ficha vive dentro de una fila que se cierra al tocarla.
    <section className="rounded-xl bg-bg border border-border p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
      <h4 className="text-nota font-bold text-textSecondary">¿Qué se ha publicado?</h4>

      {!pedido && (
        <>
          <p className="mt-2 max-w-2xl text-cuerpo leading-snug">
            Busca este contrato en la prensa y en páginas oficiales.
            {!busqueda.empresa && ' Como lo recibe una persona, buscamos por lo contratado y no por su nombre.'}
          </p>
          <button
            type="button"
            onClick={() => setPedido(true)}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-cuerpo font-semibold text-bg hover:bg-primary/90"
          >
            <Icon name="noticias" className="h-4 w-4" />
            Buscar noticias
          </button>
        </>
      )}

      <div aria-live="polite">
        {pedido && query.isFetching && !query.data && (
          <p className="mt-3 flex items-center gap-2 text-cuerpo text-textSecondary">
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            Buscando… tarda unos segundos.
          </p>
        )}

        {query.isError && !query.isFetching && (
          <p className="mt-3 text-cuerpo text-textSecondary">
            {query.error?.estado === 429
              ? 'Hiciste varias búsquedas seguidas: espera un minuto.'
              : 'No se pudo buscar ahora.'}{' '}
            <button type="button" onClick={() => query.refetch()} className="font-semibold text-primary enlace-sutil">Reintentar</button>
          </p>
        )}

        {query.isSuccess && !resultados.length && (
          <p className="mt-3 max-w-2xl text-cuerpo leading-snug">
            <b>No encontramos publicaciones sobre este contrato.</b> Es lo más común, y no dice nada bueno ni malo de él.
          </p>
        )}

        {propias.length > 0 && (
          <Grupo titulo="Parecen hablar de este contrato"><ListaFuentes resultados={propias} contrato={contrato} /></Grupo>
        )}
        {contexto.length > 0 && (
          <Grupo titulo="Contexto: el mismo proyecto o la misma empresa"><ListaFuentes resultados={contexto} contrato={contrato} /></Grupo>
        )}
        {resultados.length > 0 && (
          <p className="mt-4 border-t border-border/70 pt-3 text-nota text-textSecondary leading-snug">
            Una IA encontró y resumió estas fuentes, y puede equivocarse de contrato: ábrelas antes de citarlas. No son datos de SECOP.
          </p>
        )}
      </div>
    </section>
  )
}

function Grupo({ titulo, children }) {
  return (
    <div className="mt-4">
      <h5 className="mb-3 text-cuerpo font-bold">{titulo}</h5>
      {children}
    </div>
  )
}
