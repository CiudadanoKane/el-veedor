import { describe, it, expect } from 'vitest'
import { nombreCorto } from './nombreCorto'

describe('nombreCorto', () => {
  it('abrevia los títulos legales de los distritos', () => {
    expect(nombreCorto('Distrito Especial Industrial y Portuario de Barranquilla')).toBe('Distrito de Barranquilla')
    expect(nombreCorto('Distrito Turístico y Cultural de Cartagena de Indias')).toBe('Distrito de Cartagena de Indias')
  })
  it('departamento pasa a gobernación', () => {
    expect(nombreCorto('Departamento del Atlántico')).toBe('Gobernación del Atlántico')
    expect(nombreCorto('Departamento de Antioquia')).toBe('Gobernación de Antioquia')
  })
  it('usa las siglas conocidas', () => {
    expect(nombreCorto('Instituto Colombiano de Bienestar Familiar Regional Atlántico')).toBe('ICBF Regional Atlántico')
  })
  it('quita el tipo de sociedad', () => {
    expect(nombreCorto('Servicios de Alimentacion NP SA')).toBe('Servicios de Alimentacion NP')
    expect(nombreCorto('Colombia Telecomunicaciones S.A. ESP BIC')).toBe('Colombia Telecomunicaciones')
    expect(nombreCorto('K-Yena S.A.S.')).toBe('K-Yena')
  })
  it('deja igual lo que ya es corto', () => {
    expect(nombreCorto('Consorcio Tajamar Occidental')).toBe('Consorcio Tajamar Occidental')
    expect(nombreCorto('ICBF Regional Atlántico')).toBe('ICBF Regional Atlántico')
  })
})
