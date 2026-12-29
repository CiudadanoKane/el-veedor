import { describe, it, expect } from 'vitest'
import { consultaDeContrato, esEmpresa, MAX_CONSULTA_CONTRATO } from './noticiasContrato'

const base = {
  description: 'OBRAS PARA LA REMODELACIÓN DEL ESTADIO METROPOLITANO', entityName: 'DISTRITO DE BARRANQUILLA',
  city: 'Barranquilla', department: 'Atlántico', signDate: '2025-12-24T15:33:11.920',
}

describe('noticias de un contrato', () => {
  it('distingue empresas de personas, y ante la duda es persona', () => {
    expect(esEmpresa({ contractorName: 'CONSORCIO METRO ESTADIO', contractorId: 'No Definido' })).toBe(true)
    expect(esEmpresa({ contractorName: 'ASEOCOLBA S.A.', contractorId: '1' })).toBe(true)
    expect(esEmpresa({ contractorName: 'UT PAE SUCRE 2024', contractorId: '' })).toBe(true)
    expect(esEmpresa({ contractorName: 'EDUBAR', contractorId: '800091140' })).toBe(true)
    expect(esEmpresa({ contractorName: 'Juan Pérez Salas', contractorId: '88261037' })).toBe(false)
    expect(esEmpresa({ contractorName: 'Ana Rosa Sasoque', contractorId: '1045678901' })).toBe(false)
    expect(esEmpresa({})).toBe(false)
  })
  it('lleva la empresa', () => {
    const { consulta, empresa } = consultaDeContrato({ ...base, contractorName: 'CONSORCIO METRO ESTADIO' })
    expect(empresa).toBe(true)
    expect(consulta).toMatch(/Contratista: consorcio metro estadio/i)
    expect(consulta).toContain('Firmado: 2025-12')
  })
  it('nunca lleva el nombre de una persona, ni dentro del objeto', () => {
    const { consulta, empresa } = consultaDeContrato({
      ...base, description: 'SERVICIOS DE APOYO CON JUAN PEREZ SALAS, EN LA SECRETARÍA', contractorName: 'Juan Pérez Salas', contractorId: '88261037',
    })
    expect(empresa).toBe(false)
    expect(consulta).not.toMatch(/juan|p[eé]rez|salas|contratista/i)
    expect(consulta).toMatch(/secretar[ií]a/i)
  })
  it('respeta el tope y no busca sin objeto', () => {
    expect(consultaDeContrato({ ...base, description: 'obra vial '.repeat(200), contractorName: 'X S.A.' }).consulta.length).toBeLessThanOrEqual(MAX_CONSULTA_CONTRATO)
    expect(consultaDeContrato({ ...base, description: null })).toBeNull()
  })
})
