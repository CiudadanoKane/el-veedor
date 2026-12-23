import { useEffect, useRef } from 'react'

// Panel que sube desde abajo en el teléfono. <dialog> nativo: atrapa el foco,
// cierra con Escape y con el gesto de volver de Android.
export function Hoja({ titulo, onCerrar, pie, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    const antes = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = antes }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => { e.preventDefault(); onCerrar() }}
      onClick={(e) => { if (e.target === ref.current) onCerrar() }}
      className="m-0 mt-auto w-full max-w-none max-h-[88dvh] overflow-hidden rounded-t-2xl bg-bg p-0 text-textPrimary backdrop:bg-black/50"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <h2 className="m-0 py-3 text-titulo-3 font-extrabold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-2 grid h-11 w-11 place-items-center text-titulo-3 text-textSecondary">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">{children}</div>
        {pie && <div className="flex shrink-0 gap-2 border-t border-border px-4 py-3">{pie}</div>}
      </div>
    </dialog>
  )
}

export function BotonHoja({ principal = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`min-h-11 flex-1 rounded-full px-3 text-cuerpo font-semibold ring-1 ring-primary disabled:opacity-40 ${principal ? 'bg-primary text-bg' : 'text-primary'} ${className}`}
      {...props}
    />
  )
}
