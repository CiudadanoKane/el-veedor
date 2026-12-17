import { Icon } from './Icon'
import { grupoMostrado } from '../../lib/tipoContrato'

// Pastilla con ícono y palabra del tipo de contrato, delante del objeto. Un
// solo color (azul apagado) para no competir con los que ya significan algo.
// El tipo exacto que registró SECOP va en el title.
//
// Si SECOP dice "Otro" o la fila no trae el tipo, el tipo se deduce del
// objeto y la pastilla va marcada como estimada: borde punteado, sin fondo y
// con "≈" delante, para que no se lea como dato registrado.
export function TipoContrato({ tipo, objeto, className = '' }) {
  const g = grupoMostrado(tipo, objeto)
  if (!g) return null
  const titulo = g.estimado
    ? `Estimado a partir del objeto: SECOP registra ${tipo ? `«${tipo}»` : 'sin tipo'}`
    : `Tipo registrado en SECOP: ${tipo}`
  return (
    <span
      title={titulo}
      className={`inline-flex items-center gap-1 mr-1.5 align-[1px] rounded-full px-2 py-px text-nota font-semibold leading-5 whitespace-nowrap text-primary ${
        g.estimado ? 'border border-dashed border-primary/50' : 'bg-primary/[0.08] border border-transparent'
      } ${className}`}
    >
      <Icon name={g.icono} className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      {g.estimado && <span aria-hidden="true">≈</span>}
      {g.etiqueta}
      {g.estimado && <span className="sr-only"> (estimado)</span>}
    </span>
  )
}
