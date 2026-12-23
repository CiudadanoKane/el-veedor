import { useEffect } from 'react'

// Abrir el panel izquierdo deslizando desde el borde, y cerrarlo deslizando de
// vuelta. El panel sigue al dedo, y al soltar se decide por distancia o impulso.
//
// La franja es ancha a propósito: los primeros ~25 px del borde se los queda el
// teléfono para su gesto de «atrás» (iPhone, y Android con navegación por
// gestos) y esos toques no llegan a la página. Lo que sigue, sí.
export const FRANJA = 56
const IMPULSO = 0.4 // px por ms

// Decide qué hacer al soltar. `dx`: lo que se movió el dedo.
export function quedaAbierto({ abierto, dx, ms, ancho }) {
  const v = dx / Math.max(ms, 1)
  if (Math.abs(v) > IMPULSO) return v > 0
  return abierto ? dx > -ancho / 3 : dx > ancho / 3
}

// Lo que ya usa el movimiento de lado: un control deslizable, o la tabla de
// Investigar cuando está corrida (ahí deslizar a la derecha la devuelve).
function ocupado(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.matches?.('input[type="range"]') || n.scrollLeft > 0) return true
  }
  return false
}

export function useDeslizarMenu({ abierto, abrir, cerrar, panel, velo }) {
  useEffect(() => {
    let g = null
    const limpiar = () => {
      for (const el of [panel.current, velo.current]) {
        if (el) el.style.transition = el.style.transform = el.style.visibility = el.style.opacity = ''
      }
    }
    const mover = (e) => {
      if (!g) return
      const t = e.touches[0]
      const dx = t.clientX - g.x
      const dy = t.clientY - g.y
      if (!g.activo) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return
        if (Math.abs(dx) < Math.abs(dy) * 1.2 || (abierto ? dx > 0 : dx < 0)) return soltar()
        g.activo = true
      }
      if (e.cancelable) e.preventDefault()
      g.dx = dx
      const x = Math.min(0, Math.max(-g.ancho, abierto ? dx : dx - g.ancho))
      Object.assign(panel.current.style, { transition: 'none', visibility: 'visible', transform: `translateX(${x}px)` })
      Object.assign(velo.current.style, { transition: 'none', opacity: 1 + x / g.ancho })
    }
    const soltar = () => {
      document.removeEventListener('touchmove', mover)
      g = null
    }
    const terminar = (e) => {
      if (!g) return
      const { activo, dx, t0, ancho } = g
      soltar()
      if (!activo) return
      limpiar()
      if (e.type === 'touchcancel') return
      const queda = quedaAbierto({ abierto, dx, ms: e.timeStamp - t0, ancho })
      if (queda !== abierto) (queda ? abrir : cerrar)()
    }
    const empezar = (e) => {
      if (g) { limpiar(); return soltar() } // segundo dedo: es un zoom
      if (e.touches.length !== 1 || !panel.current || !window.matchMedia('(max-width: 1023px)').matches) return
      const t = e.touches[0]
      if (!abierto && (t.clientX > FRANJA || document.querySelector('dialog[open]') || ocupado(e.target))) return
      g = { x: t.clientX, y: t.clientY, t0: e.timeStamp, dx: 0, ancho: panel.current.offsetWidth }
      document.addEventListener('touchmove', mover, { passive: false })
    }
    document.addEventListener('touchstart', empezar, { passive: true })
    document.addEventListener('touchend', terminar)
    document.addEventListener('touchcancel', terminar)
    return () => {
      soltar()
      document.removeEventListener('touchstart', empezar)
      document.removeEventListener('touchend', terminar)
      document.removeEventListener('touchcancel', terminar)
    }
  }, [abierto, abrir, cerrar, panel, velo])
}
