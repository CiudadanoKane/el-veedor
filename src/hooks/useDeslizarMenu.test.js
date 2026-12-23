import { describe, it, expect } from 'vitest'
import { quedaAbierto } from './useDeslizarMenu'

const ancho = 256
describe('quedaAbierto', () => {
  it('cerrado: abre con un tercio del ancho o con impulso', () => {
    expect(quedaAbierto({ abierto: false, dx: 100, ms: 600, ancho })).toBe(true)
    expect(quedaAbierto({ abierto: false, dx: 40, ms: 60, ancho })).toBe(true)
    expect(quedaAbierto({ abierto: false, dx: 40, ms: 600, ancho })).toBe(false)
  })
  it('abierto: cierra hacia la izquierda, y se queda si fue poco', () => {
    expect(quedaAbierto({ abierto: true, dx: -100, ms: 600, ancho })).toBe(false)
    expect(quedaAbierto({ abierto: true, dx: -40, ms: 60, ancho })).toBe(false)
    expect(quedaAbierto({ abierto: true, dx: -40, ms: 600, ancho })).toBe(true)
  })
})
