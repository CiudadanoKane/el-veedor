import { Icon } from './Icon'

// Al final de lo que se despliega: cierra sin tener que subir a buscar el botón
// que lo abrió. Quien lo use devuelve la vista a ese punto (ver volverA).
export function BotonOcultar({ onClick, children = 'Ocultar detalle' }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="mt-5 w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 inline-flex items-center justify-center gap-1.5
                 rounded-full border border-border text-cuerpo font-semibold text-primary
                 hover:border-primary hover:bg-primary/5 transition-colors"
    >
      {children}
      <Icon name="chevronAbajo" className="h-4 w-4 rotate-180" />
    </button>
  )
}
