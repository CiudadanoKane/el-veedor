import { describe, it, expect } from 'vitest'
import { agrupacionSegun, agrupacionesFijas } from './filtrosInvestigar'

const hoy = new Date('2026-12-23')

describe('agrupacionSegun', () => {
  it('todos los años: por año', () => {
    expect(agrupacionSegun({ desde: '', hasta: '' }, hoy)).toBe('anio')
    expect(agrupacionSegun({ desde: '2020-01-01', hasta: '' }, hoy)).toBe('anio')
  })
  it('un año o dos: por mes', () => {
    expect(agrupacionSegun({ desde: '2026-01-01', hasta: '' }, hoy)).toBe('mes')
    expect(agrupacionSegun({ desde: '2024-01-01', hasta: '2025-12-31' }, hoy)).toBe('mes')
  })
  it('un solo mes: por quién contrata o a quién', () => {
    expect(agrupacionSegun({ desde: '2026-03-01', hasta: '2026-03-31' }, hoy)).toBe('entidad')
    expect(agrupacionSegun({ desde: '2026-03-01', hasta: '2026-03-31', entidad: 'ICBF' }, hoy)).toBe('contratista')
  })
  it('lo ya filtrado con un valor exacto no se ofrece para agrupar', () => {
    expect(agrupacionesFijas({ tipo: 'Obra', modalidad: '', entidad: 'ICBF' })).toEqual(['tipo'])
  })
})
