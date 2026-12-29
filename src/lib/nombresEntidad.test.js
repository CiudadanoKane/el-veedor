import { describe, it, expect } from 'vitest'
import { condicionEntidad, condicionContratista, patronesDeEntidad } from './nombresEntidad'

const coincide = (nombre, real) => patronesDeEntidad(nombre)
  .some((p) => new RegExp(`^${p.replace(/%/g, '.*')}$`).test(real))

describe('nombres de entidades como los escribe SECOP', () => {
  it('gobernaciones y alcaldías por su nombre jurídico', () => {
    expect(coincide('Gobernación del Atlántico', 'DEPARTAMENTO DEL ATLANTICO**')).toBe(true)
    expect(coincide('Departamento de Nariño', 'GOBERNACION DE NARIÑO')).toBe(true)
    expect(coincide('Alcaldía de Barranquilla', 'DISTRITO ESPECIAL INDUSTRIAL Y PORTUARIO DE BARRANQUILLA')).toBe(true)
    expect(coincide('Alcaldía Municipal de Soledad', 'MUNICIPIO DE SOLEDAD')).toBe(true)
    expect(coincide('Municipio de Pasto', 'ALCALDIA DE PASTO')).toBe(true)
  })
  it('no arrastra otras entidades', () => {
    expect(coincide('Alcaldía de Medellín', 'FONDO DE VALORIZACION DEL MUNICIPIO DE MEDELLIN')).toBe(false)
    expect(coincide('Alcaldía de Barranquilla', 'AGENCIA DISTRITAL DE INFRAESTRUCTURA DEL DISTRITO DE BARRANQUILLA')).toBe(false)
    expect(patronesDeEntidad('ICBF')).toEqual([])
  })
  it('con y sin tilde, el nombre exacto incluido y las comillas escapadas', () => {
    const c = condicionEntidad('e', 'Departamento del Atlántico')
    expect(c).toContain("'departamento del atlantico'")
    expect(c).toContain("'departamento del atlántico'")
    expect(condicionContratista('c', "O'Higgins S.A.")).toContain("'o''higgins s.a.'")
  })
})
