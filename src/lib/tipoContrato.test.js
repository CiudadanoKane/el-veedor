import { describe, it, expect } from 'vitest'
import { grupoTipo, grupoMostrado } from './tipoContrato'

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

describe('grupoMostrado', () => {
  it('usa el tipo registrado cuando dice algo', () => {
    const g = grupoMostrado('Obra', 'SUMINISTRO DE ALIMENTOS')
    expect(g.id).toBe('obra')
    expect(g.estimado).toBeUndefined()
  })
  it('con "Otro" o sin tipo, lo deduce del objeto y lo marca estimado', () => {
    // La gerencia de unas obras es un servicio: la palabra que va primero manda.
    const g = grupoMostrado('Otro', 'GERENCIA INTEGRAL Y COORDINACION DE LAS OBRAS NECESARIAS PARA LA EJECUCION')
    expect(g.id).toBe('servicios')
    expect(g.estimado).toBe(true)
    expect(grupoMostrado(undefined, 'CONTRATO DE EMPRÉSTITO DE DEUDA PÚBLICA').id).toBe('financiero')
    expect(grupoMostrado('Otro Tipo de Contrato', 'AUNAR ESFUERZOS TÉCNICOS Y ADMINISTRATIVOS').id).toBe('convenio')
  })
  it('si el objeto tampoco dice, no inventa', () => {
    expect(grupoMostrado('Otro', 'CONTRATO 123')).toBeNull()
  })

  it('gana el tipo cuya palabra aparece primero en el objeto', () => {
    expect(grupoMostrado('Otro', 'PRESTACIÓN DE SERVICIOS EN LA ADQUISICIÓN PREDIAL Y REASENTAMIENTO').id).toBe('servicios')
    expect(grupoMostrado('Otro', 'INTERVENTORÍA A LA CONSTRUCCIÓN DEL PUENTE').id).toBe('interventoria')
  })
})
