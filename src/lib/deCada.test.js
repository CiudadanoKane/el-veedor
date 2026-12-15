import { describe, it, expect } from 'vitest'
import { deCada } from './deCada'

describe('deCada', () => {
  it('redondea a décimos en el rango medio', () => {
    expect(deCada(41.3)).toBe('4 de cada 10')
    expect(deCada(90.4)).toBe('9 de cada 10')
    expect(deCada(19.4)).toBe('2 de cada 10')
  })
  it('usa centésimos en los extremos para no decir 0 ni 10', () => {
    expect(deCada(4.2)).toBe('4 de cada 100')
    expect(deCada(97)).toBe('97 de cada 100')
  })
  it('sin dato devuelve null', () => {
    expect(deCada(null)).toBeNull()
  })
})
