import { describe, it, expect } from 'vitest'
import { filtrosDeLaIA, filtrosSinIA, leerMillones, escribirMillones, sinLugar, buscarLugares, senalesDeLaFrase } from './interpretacion'

const ia = (x) => ({ texto: '', sector: '', terminos: [], modalidad: '', tipo: '', estados: [], departamento: '', ciudad: '', entidad: '', contratista: '', tema: '', valorMin: 0, valorMax: 0, fechaDesde: '', fechaHasta: '', ...x })
const ATL = { department: 'Atlántico' }
const catalogo = {
  departamentos: ['Atlántico', 'Bolívar', 'Sucre'],
  ciudadesPorDepartamento: { Atlántico: ['Barranquilla', 'Malambo', 'Puerto Colombia', 'Soledad'], Bolívar: ['Cartagena', 'Barranco De Loba'], Sucre: ['Santiago De Tolú'] },
}

describe('de la IA a los filtros (casos de la prueba del 28 dic 2026)', () => {
  it('el lugar no se repite en el texto', () => {
    expect(filtrosDeLaIA(ia({ texto: 'hospital de Malambo', ciudad: 'Malambo' }), 'hospital de Malambo', { ...ATL, city: 'Malambo' }).q).toBe('hospital')
    expect(filtrosDeLaIA(ia({ texto: 'Puerto Colombia', ciudad: 'Puerto Colombia' }), 'en qué se gasta la plata Puerto Colombia', { ...ATL, city: 'Puerto Colombia' }).q).toBe('')
    expect(sinLugar('Gran Malecón de Barranquilla norte', ['Barranquilla'])).toBe('Gran Malecón de Barranquilla norte')
  })
  it('sin lugar reconocido, el texto queda igual', () => {
    expect(filtrosDeLaIA(ia({ texto: 'hospital de Monguí' }), 'hospital de Monguí').q).toBe('hospital de Monguí')
  })
  it('«obras» no se busca como texto si ya es el tipo', () => {
    const f = filtrosDeLaIA(ia({ texto: 'obras', tipo: 'Obra', valorMin: 5e8 }), 'obras en Soledad de más de 500 millones', { ...ATL, city: 'Soledad' })
    expect(f).toMatchObject({ q: '', tipo: 'Obra', valorMin: '500000000', estado: '' })
    expect(filtrosDeLaIA(ia({ texto: 'obras de drenaje', tipo: 'Obra' }), 'obras de drenaje').q).toBe('obras de drenaje')
    expect(filtrosDeLaIA(ia({ texto: 'obras drenaje', tipo: 'Obra' }), 'obras drenaje').q).toBe('obras drenaje')
  })
  it('conserva las alternativas de la IA', () => {
    const f = filtrosDeLaIA(ia({ texto: 'arreglo de calles', terminos: ['pavimentación', 'Arreglo de Calles', 'recarpeteo'] }), 'arreglo de calles en Soledad', { ...ATL, city: 'Soledad' })
    expect(f.terminos).toBe('pavimentación|recarpeteo')
  })
  it('las preguntas de juicio ponen sus filtros', () => {
    expect(filtrosDeLaIA(ia({ tema: 'obra_paralizada' }), 'obras abandonadas en Barranquilla')).toMatchObject({ tipo: 'Obra', plazo: 'vencido' })
    expect(filtrosDeLaIA(ia({ tema: 'vencidos', texto: 'empresas' }), 'empresas con plazo vencido')).toMatchObject({ q: '', quien: 'empresa', plazo: 'vencido' })
    expect(filtrosDeLaIA(ia({ tema: 'adiciones_valor' }), 'sobrecostos')).not.toHaveProperty('plazo')
  })
  it('«empresa» en un nombre no es un filtro', () => {
    expect(senalesDeLaFrase('contratos de la Empresa de Acueducto')).toEqual({})
    expect(senalesDeLaFrase('empresas de servicios públicos')).toEqual({})
  })
  it('el contratista no se repite como texto', () => {
    expect(filtrosDeLaIA(ia({ texto: 'Sacyr', contratista: 'Sacyr' }), 'contratos de Sacyr')).toMatchObject({ q: '', contratista: 'Sacyr' })
  })
})

describe('sin la IA', () => {
  it('usa el lugar de la frase, no el anterior', () => {
    expect(filtrosSinIA('hospital de Malambo', catalogo)).toEqual({ lugar: { department: 'Atlántico', city: 'Malambo' }, filtros: { q: 'hospital', tipo: '' } })
    expect(filtrosSinIA('parque de Tolú', catalogo).filtros.q).toBe('parque')
    expect(filtrosSinIA('obras en Malambo', catalogo).filtros).toMatchObject({ q: '', tipo: 'Obra' })
  })
  it('sin lugar, la frase tal cual', () => {
    expect(filtrosSinIA('alimentación escolar', catalogo)).toEqual({ lugar: null, filtros: { q: 'alimentación escolar' } })
  })
})

describe('millones', () => {
  it('el punto separa miles', () => {
    expect(['1.000', '1,000', '1000', '1.500.000', '1,5', '1.5', '1.000,5', '500', '', 'abc'].map(leerMillones))
      .toEqual([1000, 1000, 1000, 1500000, 1.5, 1.5, 1000.5, 500, null, null])
  })
  it('ida y vuelta', () => {
    for (const p of [1e9, 5e8, 1.5e6, 2.5e10]) expect(leerMillones(escribirMillones(p)) * 1e6).toBe(p)
  })
})

describe('selector de lugar', () => {
  it('sin tildes, y primero lo que empieza igual', () => {
    expect(buscarLugares(catalogo, 'barran').map((x) => x.city)).toEqual(['Barranco De Loba', 'Barranquilla'])
    expect(buscarLugares(catalogo, 'atlantico')[0]).toMatchObject({ department: 'Atlántico', city: '' })
    expect(buscarLugares(catalogo, 'tolu')[0].city).toBe('Santiago De Tolú')
    expect(buscarLugares(catalogo, '')).toEqual([])
  })
})
