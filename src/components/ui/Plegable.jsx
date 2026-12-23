import { Icon } from './Icon'

// Un renglón que se abre: título a la vista, explicación al tocar. Para las
// páginas de texto (Aprende, Metodología): dentro de su tarjeta se ve de qué
// habla cada cosa sin un muro de letras.
//
// `<details>` y no un botón con estado: el navegador lo abre solo cuando
// "Buscar en la página" encuentra algo dentro, y funciona con teclado.
export function Plegable({ titulo, numero, id, children }) {
  return (
    <details id={id} className="group border-b border-border/70 last:border-b-0 scroll-mt-20">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2.5 text-cuerpo font-semibold text-textPrimary hover:text-primary [&::-webkit-details-marker]:hidden">
        {numero != null && (
          <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-nota font-bold text-bg">
            {numero}
          </span>
        )}
        <span className="min-w-0 flex-1 leading-snug">{titulo}</span>
        <Icon name="chevronAbajo" className="h-4 w-4 shrink-0 text-textSecondary transition-transform group-open:rotate-180" />
      </summary>
      <div className={`max-w-3xl space-y-3 pb-5 text-cuerpo leading-relaxed text-textSecondary [&_strong]:text-textPrimary ${numero != null ? 'sm:pl-10' : ''}`}>
        {children}
      </div>
    </details>
  )
}
