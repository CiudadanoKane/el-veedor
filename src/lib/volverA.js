// Tras cerrar algo largo, deja a la vista el punto donde se abrió. Salto directo
// y no animado, y después de que React pinte lo ya cerrado: la página se encoge
// y uno quedaba en un lugar cualquiera.
export function volverA(buscar, margen = 130) {
  setTimeout(() => {
    const el = buscar()
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - margen
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
  }, 0)
}
