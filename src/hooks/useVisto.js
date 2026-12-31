import { useEffect, useRef, useState } from 'react'

// Marca cuándo un elemento entra en pantalla por primera vez. Sirve para que
// las tarjetas del Panorama aparezcan, cuenten y hagan crecer sus barras cuando
// el lector llega a ellas, no antes. Sin IntersectionObserver, o con la
// preferencia de movimiento reducido, se da por visto de una vez.
// Mientras la página carga, las tarjetas de abajo pueden asomarse un instante
// (la página aún es corta) y luego quedar fuera cuando llegan los datos. Por eso,
// hasta que el lector se mueve, "visto" sigue a la visibilidad real; desde su
// primer desplazamiento, la primera vez que entra queda fijo.
let seMovio = false
if (typeof window !== 'undefined') {
  const marcar = () => { seMovio = true }
  for (const ev of ['scroll', 'wheel', 'touchmove', 'keydown']) window.addEventListener(ev, marcar, { once: true, passive: true })
}

export function useVisto() {
  const ref = useRef(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (quieto || typeof IntersectionObserver === 'undefined') { setVisto(true); return }
    const io = new IntersectionObserver((ents) => {
      const dentro = ents.some((e) => e.isIntersecting)
      if (dentro) { setVisto(true); if (seMovio) io.disconnect() }
      else if (!seMovio) setVisto(false)
    }, { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, visto]
}

// Cuenta desde cero hasta el número que trae el texto ("$36,8 billones",
// "90,4%", "4 de cada 10"), respetando sus decimales y separadores. Devuelve el
// texto tal cual mientras no esté visto o si no hay número.
//
// Una cifra a medio contar es una cifra falsa. Hasta el 31 dic 2026, si algo
// cortaba la cuenta (la tarjeta salía de pantalla, llegaban datos nuevos) el
// número de paso se quedaba puesto: Mosquera mostró "28,9%" en vez de 86,5% y
// "-0 contratistas" en vez de 20. Por eso todo corte vuelve al texto real, el
// número de paso solo vale para el texto del que salió, y un temporizador
// termina la cuenta si el navegador deja de pintar.
export function useContador(texto, activo, ms = 900) {
  const [t, setT] = useState(null)
  // Cuenta una sola vez: si después el número cambia (por ejemplo, al mover un
  // control), se muestra el nuevo al instante, sin volver a contar desde cero.
  const yaConto = useRef(false)
  useEffect(() => {
    if (!activo || typeof texto !== 'string' || yaConto.current) return
    yaConto.current = true
    const m = texto.match(/\d[\d.]*(?:,\d+)?/)
    if (!m) return
    const tok = m[0]
    const dec = tok.includes(',') ? tok.split(',')[1].length : 0
    const fin = parseFloat(tok.replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(fin) || fin === 0) return
    const fmt = (x) => x.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec })
    const t0 = performance.now()
    let raf
    const paso = (ahora) => {
      // El primer cuadro puede traer una hora anterior a t0: sin el piso, "-0".
      const p = Math.max(0, Math.min(1, (ahora - t0) / ms))
      const e = 1 - (1 - p) ** 3
      setT(p < 1 ? { de: texto, va: texto.replace(tok, fmt(fin * e)) } : null)
      if (p < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    const cortar = () => { cancelAnimationFrame(raf); setT(null) }
    const tope = setTimeout(cortar, ms + 400)
    return () => { clearTimeout(tope); cortar() }
  }, [texto, activo, ms])
  return t?.de === texto ? t.va : texto
}
