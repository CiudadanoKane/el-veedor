import { describe, it, expect } from 'vitest'
import { grupoTipo } from './tipoContrato'

describe('grupoTipo', () => {
  it('agrupa los tipos reales de SECOP', () => {
    const g = (t) => grupoTipo(t)?.id
    expect(g('Prestación de servicios')).toBe('servicios')
    expect(g('Servicios financieros')).toBe('financiero')
    expect(g('Operaciones de Crédito Público')).toBe('financiero')
    expect(g('Decreto 092 de 2017')).toBe('convenio')
    expect(g('Asociación Público Privada')).toBe('obra')
    expect(g('Obra')).toBe('obra')
    expect(g('Suministros')).toBe('suministro')
    expect(g('Compraventa')).toBe('suministro')
    expect(g('Arrendamiento de inmuebles')).toBe('arriendo')
    expect(g('Comodato')).toBe('arriendo')
    expect(g('Interventoría')).toBe('interventoria')
    expect(g('Consultoría')).toBe('consultoria')
    expect(g('Otro')).toBe('otro')
  })
  it('sin dato no inventa un tipo', () => {
    expect(grupoTipo(undefined)).toBeNull()
    expect(grupoTipo('')).toBeNull()
  })
})
