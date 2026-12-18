import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'

// Enlace de regreso que devuelve exactamente a donde se estaba.
//
// Antes apuntaba a una ruta fija, así que quien llegaba a un perfil desde un
// ranking filtrado por ciudad volvía a la página limpia y tenía que rehacer el
// filtro. Y el problema crecía: a un perfil se llega desde el ranking, desde el
// buscador y desde el índice de ejecución, y una ruta fija solo puede acertarle
// a uno de los tres.
//
// Retroceder en el historial conserva filtros, pestaña y posición sin que esta
// página tenga que saber nada de quien la invocó. La ruta fija queda solo para
// quien entra directo por un enlace compartido, donde no hay historial al que
// volver — React Router marca esa primera entrada con key 'default'.
// Una pastilla visible arriba y, cuando esa sale de la pantalla al bajar, otra
// flotante abajo a la izquierda (encima de la barra de secciones en el
// teléfono): quien entró a un perfil desde un ranking quiere volver a la lista
// sin subir hasta el principio.
export function Volver({ a, etiqueta }) {
  const navigate = useNavigate()
  const location = useLocation()
  const ref = useRef(null)
  const [fuera, setFuera] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setFuera(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const historial = location.key !== 'default'
  const texto = historial ? 'Volver' : etiqueta
  const ir = historial ? { onClick: () => navigate(-1) } : {}
  const base =
    'toque inline-flex items-center gap-1.5 rounded-full font-semibold text-cuerpo transition-colors'
  const Pastilla = ({ className, ...resto }) =>
    historial ? (
      <button type="button" {...ir} className={`${base} ${className}`} {...resto}>
        <span aria-hidden="true">←</span> {texto}
      </button>
    ) : (
      <Link to={a} className={`${base} ${className}`} {...resto}>
        <span aria-hidden="true">←</span> {texto}
      </Link>
    )

  return (
    <>
      <div ref={ref} className="mb-4 sm:mb-6">
        <Pastilla className="bg-primary/10 text-primary hover:bg-primary/15 px-3.5 py-1.5" />
      </div>
      <div
        className={`fixed z-30 left-4 lg:left-auto lg:right-8 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-6
                    transition-all duration-200 ${fuera ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'}`}
        aria-hidden={!fuera}
      >
        <Pastilla
          tabIndex={fuera ? 0 : -1}
          className="bg-primary text-bg px-4 py-2 shadow-[0_4px_14px_-4px_rgb(0_0_0/0.35)] hover:opacity-90"
        />
      </div>
    </>
  )
}
