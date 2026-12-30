import { describe, it, expect } from 'vitest'
import { archivoPanorama, soqlSecop1PorLugar, agruparSecop1, generalesSecop1De } from './panoramaLugares.js'

const fila = (departamento_entidad, municipio_entidad, n, valor) => ({ departamento_entidad, municipio_entidad, n, valor })

describe('resúmenes por lugar', () => {
  it('un departamento y una ciudad con el mismo nombre no comparten archivo', () => {
    expect(archivoPanorama({ department: 'Atlántico' })).toBe('_panorama-d-atlantico.json')
    expect(archivoPanorama({ department: 'Bolívar', city: 'Cartagena' })).toBe('_panorama-c-bolivar-cartagena.json')
  })

  it('agrupa la misma consulta de SECOP I que usa cada lugar', () => {
    const q = soqlSecop1PorLugar()
    expect(q).toMatch(/^SELECT departamento_entidad, municipio_entidad, count\(uid\) as n/)
    expect(q).toMatch(/GROUP BY departamento_entidad, municipio_entidad LIMIT 5000$/)
  })

  it('suma el departamento y traduce los nombres de SECOP I a los del selector', () => {
    const l = agruparSecop1([
      fila('Bogotá D.C.', 'Bogotá D.C.', '10', '100'), fila('Antioquia', 'Itagüí', '3', '30'), fila('Antioquia', 'Medellín', '2', '20'),
    ])
    expect(generalesSecop1De(l, { department: 'Distrito Capital de Bogotá' })[0].n).toBe(10)
    expect(generalesSecop1De(l, { department: 'Antioquia' })[0]).toMatchObject({ n: 5, valor: 50 })
    expect(generalesSecop1De(l, { department: 'Antioquia', city: 'Itagui' })[0].n).toBe(3)
    expect(generalesSecop1De(l, { department: 'Antioquia', city: 'No existe' })[0].n).toBe(0)
  })
})
