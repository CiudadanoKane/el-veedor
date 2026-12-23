import { Link } from 'react-router-dom'
import { Plegable } from './Plegable'
import { Etiqueta } from './Tarjetas'

// Las seis etapas por las que pasa un contrato público, en orden y plegadas:
// la secuencia se lee de un vistazo y cada una se abre con lo que debería
// pasar, lo que puede fallar y la página del sitio que lo mide.
//
// Antes iban dos veces seguidas: un diagrama de cajas y flechas y, debajo, las
// mismas seis etapas desplegadas (dic 2026).
export function Proceso({ etapas }) {
  return (
    <div>
      {etapas.map((etapa, i) => (
        <Plegable key={etapa.titulo} numero={i + 1} titulo={etapa.titulo}>
          <p className="text-textPrimary">{etapa.explicacion}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Etiqueta color="success">Cuando va bien</Etiqueta>
              <p className="mt-1.5">{etapa.bien}</p>
            </div>
            <div>
              <Etiqueta color="warning">Dónde falla</Etiqueta>
              <p className="mt-1.5">{etapa.falla}</p>
            </div>
          </div>
          {etapa.enlace && (
            <Link to={etapa.enlace.to} className="toque inline-block font-semibold text-primary enlace-visible">
              {etapa.enlace.texto} →
            </Link>
          )}
        </Plegable>
      ))}
    </div>
  )
}
