import { Icon } from './Icon'
import { grupoTipo } from '../../lib/tipoContrato'

// Pastilla con ícono y palabra del tipo de contrato, delante del objeto. Un
// solo color (azul apagado) para no competir con los que ya significan algo.
// El tipo exacto que registró SECOP va en el title.
export function TipoContrato({ tipo, className = '' }) {
  const g = grupoTipo(tipo)
  // "Otro" no dice nada y era la mitad de las pastillas en algunas entidades
  // (el Distrito de Barranquilla registra así sus gerencias integrales): sin
  // pastilla, el objeto se lee solo.
  if (!g || g.id === 'otro') return null
  return (
    <span
      title={`Tipo registrado en SECOP: ${tipo}`}
      className={`inline-flex items-center gap-1 mr-1.5 align-[1px] rounded-full bg-primary/[0.08] text-primary px-2 py-px text-nota font-semibold leading-5 whitespace-nowrap ${className}`}
    >
      <Icon name={g.icono} className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      {g.etiqueta}
    </span>
  )
}
