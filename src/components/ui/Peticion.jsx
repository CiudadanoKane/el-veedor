import { useRef, useState } from 'react'
import { preguntasDe, sugeridasDe, redactarPeticion } from '../../lib/peticion'
import { Icon } from './Icon'

// Elegir qué se quiere saber y copiar la carta. Lo usan la ficha de cada
// contrato y Aprende. Quien lo monte le pone `key` con el id del contrato, para
// que las preguntas sugeridas se recalculen al cambiar.
export function Peticion({ contrato }) {
  const [elegidas, setElegidas] = useState(() => sugeridasDe(contrato))
  const [aviso, setAviso] = useState('')
  const carta = useRef(null)
  const texto = redactarPeticion(contrato, elegidas)

  const alternar = (k) => {
    setAviso('')
    setElegidas((xs) => (xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k]))
  }
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Copiada. Completa lo que va entre corchetes.')
    } catch {
      window.getSelection()?.selectAllChildren(carta.current)
      setAviso('La carta quedó seleccionada: cópiala.')
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-8 lg:items-start">
      <div>
        <p className="text-cuerpo font-bold">¿Qué quieres saber?</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {preguntasDe(contrato).map((p) => {
            const si = elegidas.includes(p.clave)
            return (
              <button
                key={p.clave}
                type="button"
                aria-pressed={si}
                onClick={() => alternar(p.clave)}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border-2 px-3 text-cuerpo font-semibold ${
                  si ? 'border-primary bg-primary/10 text-primary' : 'border-border text-textPrimary hover:border-primary'
                }`}
              >
                {si && <Icon name="visto" className="h-3.5 w-3.5" />}
                {p.chip}
              </button>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={copiar}
            disabled={!texto}
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-cuerpo font-semibold text-bg hover:bg-primary/90 disabled:opacity-40"
          >
            Copiar la carta
          </button>
          <span role="status" className="text-nota font-semibold">{aviso}</span>
        </div>
        <p className="mt-4 max-w-prose text-nota leading-snug text-textSecondary">
          Envíala por la página de la entidad, en «PQRS» o «Atención al ciudadano», y guarda el número de radicado. Para
          entregar documentos tiene 10 días hábiles. Si te preocupa dar tu nombre, la Procuraduría recibe solicitudes con
          identidad reservada (Ley 1712 de 2014).
        </p>
      </div>
      <div
        ref={carta}
        className="whitespace-pre-wrap rounded border border-border bg-bg p-4 text-nota leading-relaxed shadow-md [overflow-wrap:anywhere] sm:p-5"
      >
        {texto || 'Elige al menos una pregunta.'}
      </div>
    </div>
  )
}

// En la ficha del contrato, plegada tras un botón: la ficha ya es larga.
export function PeticionContrato({ contrato }) {
  const [abierta, setAbierta] = useState(false)
  if (!contrato?.id || !contrato.entityName) return null
  return (
    // La ficha vive dentro de una fila que se cierra al tocarla.
    <section className="rounded-xl bg-bg border border-border p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
      <h4 className="text-nota font-bold text-textSecondary">¿Te quedó una duda?</h4>
      {abierta ? (
        <div className="mt-3"><Peticion contrato={contrato} /></div>
      ) : (
        <>
          <p className="mt-2 max-w-2xl text-cuerpo leading-snug">
            Cualquiera puede pedirle a la entidad los documentos de este contrato. Te armamos el borrador.
          </p>
          <button
            type="button"
            onClick={() => setAbierta(true)}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-cuerpo font-semibold text-primary ring-1 ring-primary hover:bg-primary/5"
          >
            <Icon name="documento" className="h-4 w-4" />
            Preparar la carta
          </button>
        </>
      )}
    </section>
  )
}
