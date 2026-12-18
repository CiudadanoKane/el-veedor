import { describe, it, expect } from 'vitest'
import { contratosACsv } from './csv'

describe('contratosACsv', () => {
  it('usa punto y coma, BOM y comillas cuando hace falta', () => {
    const csv = contratosACsv([{ source: 'SECOP II', entityName: 'Alcaldía; Centro', description: 'Obra "A"\nfase 2', contractValue: 1234.6, signDate: '2025-03-04T00:00:00.000' }])
    const [cab, fila] = csv.slice(1).split('\r\n')
    expect(csv.startsWith('\ufeff')).toBe(true)
    expect(cab.split(';')[0]).toBe('Fuente')
    expect(fila).toContain('"Alcaldía; Centro"')
    expect(fila).toContain('"Obra ""A"" fase 2"')
    expect(fila).toContain(';1235;')
    expect(fila).toContain('2025-03-04')
  })
})
