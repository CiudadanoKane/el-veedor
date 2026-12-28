import { Icon } from '../ui/Icon'
import { grupoTipo } from '../../lib/tipoContrato'
import { etiquetaEstado, etiquetaModalidad } from '../../lib/catalogos'

// Cómo se escogió y en qué estado va, con el color de su tema: ámbar si fue
// contratación directa; en el estado, un punto (azul en curso, verde cerrado,
// ámbar suspendido). El texto es el mismo de SECOP: el color solo ayuda a verlo.
export function Modalidad({ valor, tipo }) {
  const t = etiquetaModalidad(valor)
  if (!t) return null
  // Los créditos con bancos no cuentan como «Sin competencia» en el sitio.
  const directa = /^contrataci[oó]n directa/i.test(t) && grupoTipo(tipo)?.id !== 'financiero'
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-nota font-semibold leading-snug ${directa ? 'bg-warning/[0.12] text-warning' : 'bg-textPrimary/[0.06] text-textSecondary'}`}>
      {t}
    </span>
  )
}

export function Estado({ valor }) {
  const t = etiquetaEstado(valor)
  if (!t) return null
  const c = /suspend/i.test(t) ? 'bg-warning' : /cerrad|terminad|liquidad/i.test(t) ? 'bg-success' : /ejecuci|modificad/i.test(t) ? 'bg-primary' : 'bg-textSecondary/50'
  return (
    <span className="inline-flex items-center gap-1.5 text-nota text-textSecondary">
      <span className={`h-2 w-2 shrink-0 rounded-full ${c}`} aria-hidden="true" />{t}
    </span>
  )
}

export const Actor = ({ icono, rotulo, children }) => (
  <div className="flex min-w-0 items-start gap-2.5">
    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Icon name={icono} className="h-3.5 w-3.5" strokeWidth={2} /></span>
    <div className="min-w-0 break-words text-cuerpo leading-snug">
      <span className="block text-nota text-textSecondary">{rotulo}</span>{children}
    </div>
  </div>
)
