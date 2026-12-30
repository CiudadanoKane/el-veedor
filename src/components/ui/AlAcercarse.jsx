import { Suspense, useEffect, useRef, useState } from 'react'

// Monta lo que está muy abajo en la página solo cuando el lector se acerca, con
// su código y sus datos. En el Panorama, la gráfica y el mapa eran la mitad del
// peso de la portada, y los pagaba también quien nunca bajaba hasta ellos
// (dic 2026). `alto` reserva el espacio para que la página no salte.
export function AlAcercarse({ alto = 'min-h-[32rem]', className = '', children }) {
  const ref = useRef(null)
  const [cerca, setCerca] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (cerca || !ref.current) return
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) setCerca(true)
    }, { rootMargin: '500px 0px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [cerca])
  const hueco = <div ref={ref} className={`${alto} ${className}`} aria-hidden="true" />
  return cerca ? <Suspense fallback={hueco}>{children}</Suspense> : hueco
}
