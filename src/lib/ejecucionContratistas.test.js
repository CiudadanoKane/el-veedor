import { describe, it, expect, vi, afterEach } from 'vitest'
import { condicionesEvaluables } from './ejecucionContratistas.js'

afterEach(() => vi.useRealTimers())

describe('condicionesEvaluables', () => {
  it('deja fuera los contratos que terminaron hace menos de 30 días', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-31T15:00:00Z'))
    expect(condicionesEvaluables()).toContain("fecha_de_fin_del_contrato < '2027-01-01T00:00:00'")
  })
})
