import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// React de mentira, lo justo para un hook con useState, useRef y useEffect: el
// proyecto no trae DOM de pruebas y aquí solo importa cuándo se limpia el efecto.
const h = vi.hoisted(() => ({ celdas: [], i: 0, efectos: [] }))
vi.mock('react', () => ({
  useState: (ini) => { const k = h.i++; h.celdas[k] ??= { v: ini }; return [h.celdas[k].v, (v) => { h.celdas[k].v = v }] },
  useRef: (ini) => { const k = h.i++; return (h.celdas[k] ??= { current: ini }) },
  useEffect: (fn, deps) => { const k = h.i++; h.efectos.push([k, fn, deps]) },
}))
// Con otro nombre: aquí se llama como función suelta, fuera de un componente.
const { useContador: contar } = await import('./useVisto.js')

let cuadro
const pintar = (texto, activo) => {
  h.i = 0; h.efectos = []
  contar(texto, activo)
  for (const [k, fn, deps] of h.efectos) {
    const c = h.celdas[k]
    if (c && c.deps.every((d, j) => Object.is(d, deps[j]))) continue
    c?.limpiar?.()
    h.celdas[k] = { deps, limpiar: fn() }
  }
  h.i = 0; h.efectos = []
  return contar(texto, activo)
}

describe('useContador: nunca deja a la vista una cifra a medio contar', () => {
  beforeEach(() => {
    h.celdas = []
    vi.useFakeTimers()
    vi.spyOn(performance, 'now').mockReturnValue(1000)
    vi.stubGlobal('requestAnimationFrame', (f) => { cuadro = f; return 1 })
    vi.stubGlobal('cancelAnimationFrame', () => { cuadro = null })
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('un primer cuadro con hora anterior no da "-0"', () => {
    pintar('20 contratistas', true)
    cuadro(990)
    expect(pintar('20 contratistas', true)).toBe('0 contratistas')
  })
  it('si la tarjeta sale de pantalla a mitad, queda la cifra real', () => {
    pintar('86,5%', true)
    cuadro(1100)
    expect(pintar('86,5%', true)).not.toBe('86,5%')
    expect(pintar('86,5%', false)).toBe('86,5%')
    expect(pintar('86,5%', true)).toBe('86,5%')
  })
  it('si la cifra cambia a mitad, sale la nueva', () => {
    pintar('86,5%', true)
    cuadro(1100)
    expect(pintar('40%', true)).toBe('40%')
  })
  it('si el navegador deja de pintar, el temporizador la termina', () => {
    pintar('86,5%', true)
    cuadro(1100)
    vi.advanceTimersByTime(1400)
    expect(pintar('86,5%', true)).toBe('86,5%')
  })
  it('sin cortes, termina en la cifra real', () => {
    pintar('$1,8 billones', true)
    cuadro(1900)
    expect(pintar('$1,8 billones', true)).toBe('$1,8 billones')
  })
})
