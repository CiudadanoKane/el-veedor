import { describe, it, expect } from 'vitest'
import { comprobarNumero, condicionContratoPorNumero, esDelContrato } from './numeroEnSecop.js'

const CALI = 'SANTIAGO DE CALI DISTRITO ESPECIAL - SECRETARIA DEL DEPORTE Y LA RECREACION'
const noticia = { procesoMencionado: '4162.010.26.1.3298-2020', entidadMencionada: 'Alcaldía de Cali' }
const secop = ({ procesos = [], contratos = [] }) => async (ds) => {
  const x = ds === 'p6dx-8zbt' ? procesos : contratos
  if (x instanceof Error) throw x
  return x.map((entidad) => ({ entidad, n: '1' }))
}

describe('comprobarNumero', () => {
  it('encuentra el número aunque sea el del contrato y no el del proceso', async () => {
    const r = await comprobarNumero(noticia, secop({ contratos: [CALI] }))
    expect(r.proceso).toEqual({ numero: '4162.010.26.1.3298-2020', tipo: 'contrato', entidad: CALI, entidades: 1 })
  })
  it('sigue encontrando procesos, y escoge la entidad de la noticia', async () => {
    const r = await comprobarNumero(noticia, secop({ procesos: ['MUNICIPIO DE CUBARA', CALI], contratos: [CALI] }))
    expect(r.proceso).toMatchObject({ tipo: 'proceso', entidad: CALI, entidades: 2 })
  })
  it('prefiere el contrato de la entidad de la noticia al proceso de otra', async () => {
    const r = await comprobarNumero(noticia, secop({ procesos: ['MUNICIPIO DE CUBARA'], contratos: [CALI] }))
    expect(r.proceso).toMatchObject({ tipo: 'contrato', entidad: CALI })
  })
  it('si no está, lo dice; si SECOP falla, no afirma nada', async () => {
    expect(await comprobarNumero(noticia, secop({}))).toEqual({ proceso: null, procesoSinVerificar: false })
    expect(await comprobarNumero(noticia, secop({ procesos: new Error('sin respuesta') })))
      .toEqual({ proceso: null, procesoSinVerificar: true })
  })
  it('un fallo en una fuente no tapa lo que encontró la otra', async () => {
    const r = await comprobarNumero(noticia, secop({ procesos: new Error('sin respuesta'), contratos: [CALI] }))
    expect(r.proceso.tipo).toBe('contrato')
    expect(r.procesoSinVerificar).toBe(false)
  })
})

it('no da por verificado un número que solo es el comienzo de otro', () => {
  const c = condicionContratoPorNumero("46'00")
  expect(c).toContain("referencia_del_contrato = '46''00'")
  expect(c).toContain("starts_with(referencia_del_contrato, '46''00 ')")
  expect(c).not.toContain('documento_proveedor')
})

it('reconoce el número del contrato que se está viendo', () => {
  const contrato = { id: 'CO1.PCCNTR.2056223', reference: '4162.010.26.1.3298-2020' }
  expect(esDelContrato('No. 4162.010.26.1.3298-2020', contrato)).toBe(true)
  expect(esDelContrato('co1.pccntr.2056223', contrato)).toBe(true)
  expect(esDelContrato('4162.010.26.1.3298', contrato)).toBe(false)
  expect(esDelContrato('LP-1', {})).toBe(false)
})
