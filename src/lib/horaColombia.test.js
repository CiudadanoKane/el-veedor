import { describe, it, expect } from 'vitest'
import { horaColombia } from './horaColombia'
import { plazoDelContrato } from './adiciones'

describe('horaColombia', () => {
  it('pasa a la noche anterior lo aprobado después de las 7 p. m.', () => {
    expect(horaColombia('2026-09-17T00:13:58.809')).toBe('2026-09-16T19:13:58.809')
  })
  it('deja el mismo fin que trae el contrato', () => {
    expect(horaColombia('2021-11-13T04:59:00.000')).toBe('2021-11-12T23:59:00.000')
  })
  it('no toca lo vacío, lo que no trae hora ni lo ilegible', () => {
    expect([null, undefined, '2026-09-17', 'No definido'].map(horaColombia)).toEqual([null, undefined, '2026-09-17', 'No definido'])
  })
  it('una modificación sin prórroga deja el plazo en cero días añadidos', () => {
    const mod = (fin) => [{ fecha: '2021-05-25T18:16:16.246', dias: 0, finContrato: fin }]
    const base = { inicio: '2021-01-07T14:30:00.000', fin: '2021-11-12T23:59:00.000' }
    expect(plazoDelContrato({ ...base, modificaciones: mod(horaColombia('2021-11-13T04:59:00.000')) })).toMatchObject({ diasAcumulados: 0, fuente: 'historial' })
    // Sin convertir, el fin reconstruido quedaba un día después del real.
    expect(plazoDelContrato({ ...base, modificaciones: mod('2021-11-13T04:59:00.000') }).fuente).toBe('campo')
  })
})
