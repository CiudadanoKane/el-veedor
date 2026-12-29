import { describe, it, expect } from 'vitest'
import { redactarPeticion, preguntasDe, sugeridasDe } from './peticion'

const obra = {
  id: 'CO1.PCCNTR.1', reference: 'LP-1', source: 'SECOP II', entityName: 'MUNICIPIO DE SOLEDAD',
  contractType: 'Obra', modality: 'Licitación pública', status: 'En ejecución',
  endDate: '2023-12-19T00:00:00', contractorName: 'PERSONA DE PRUEBA', description: 'Mejoras  al acueducto',
}

describe('petición de información', () => {
  it('numera solo lo elegido e identifica el contrato', () => {
    const t = redactarPeticion(obra, ['pagos', 'entrega'])
    expect(t).toContain('CO1.PCCNTR.1 (referencia LP-1)')
    expect(t).toContain('1. El acta de recibo final de la obra')
    expect(t).toContain('2. La relación de las facturas')
    expect(t).not.toContain('3. ')
    expect(t).toContain('«Mejoras al acueducto»')
  })
  it('no nombra al contratista: puede ser una persona', () => {
    expect(redactarPeticion(obra, ['pagos'])).not.toMatch(/persona de prueba/i)
  })
  it('sin nada elegido no hay carta', () => {
    expect(redactarPeticion(obra, [])).toBe('')
  })
  it('solo ofrece preguntar por la contratación directa si lo fue', () => {
    expect(preguntasDe(obra).map((p) => p.clave)).not.toContain('directa')
    expect(sugeridasDe({ ...obra, modality: 'Contratación directa' })).toContain('directa')
  })
  it('sugiere la entrega cuando el plazo ya pasó', () => {
    expect(sugeridasDe(obra)).toContain('entrega')
    expect(sugeridasDe({ ...obra, endDate: '2999-01-01' })).not.toContain('entrega')
  })
  it('corta un objeto larguísimo', () => {
    expect(redactarPeticion({ ...obra, description: 'palabra '.repeat(200) }, ['pagos'])).toContain('…»')
  })
})
