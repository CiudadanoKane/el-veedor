import { describe, it, expect } from 'vitest'
import { leerEleccion, esPorDefecto, enOrden, alternarColumna, alternarFija, enMillones, POR_DEFECTO } from './columnasInvestigar'

describe('columnas de Investigar', () => {
  it('lee la elección de la URL y descarta lo que no existe', () => {
    expect(leerEleccion('objeto,valor,inventada', 'valor')).toEqual({ cols: ['valor', 'objeto'], fija: 'valor' })
    expect(leerEleccion('valor', 'contratista')).toEqual({ cols: ['valor'], fija: '' })
    expect(leerEleccion('inventada', 'valor')).toBeNull()
    expect(leerEleccion(null, null)).toBeNull()
  })
  it('la columna fija va primero', () => {
    expect(enOrden({ cols: ['contratista', 'valor', 'firma'], fija: 'valor' })).toEqual(['valor', 'contratista', 'firma'])
    expect(enOrden({ cols: ['contratista', 'valor'], fija: '' })).toEqual(['contratista', 'valor'])
  })
  it('agrega, quita y nunca deja la tabla vacía', () => {
    expect(alternarColumna({ cols: ['valor', 'objeto'], fija: '' }, 'firma').cols).toEqual(['valor', 'firma', 'objeto'])
    expect(alternarColumna({ cols: ['valor', 'firma'], fija: 'valor' }, 'valor')).toEqual({ cols: ['firma'], fija: '' })
    expect(alternarColumna({ cols: ['valor'], fija: 'valor' }, 'valor')).toEqual({ cols: ['valor'], fija: 'valor' })
  })
  it('fija una sola y la suelta', () => {
    const conValor = alternarFija(POR_DEFECTO, 'valor')
    expect(conValor.fija).toBe('valor')
    expect(alternarFija(conValor, 'valor').fija).toBe('')
    expect(esPorDefecto(POR_DEFECTO)).toBe(true)
    expect(esPorDefecto(conValor)).toBe(false)
  })
  it('los valores chicos no se redondean a cero', () => {
    expect(enMillones(5663e6)).toBe('5.663')
    expect(enMillones(36.94e6)).toBe('37')
    expect(enMillones(800000)).toBe('0,8')
    expect(enMillones(1)).toBe('< 0,01')
    expect(enMillones(0)).toBe('0')
    expect(enMillones(null)).toBe('—')
  })
})
