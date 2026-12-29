import { describe, it, expect } from 'vitest'
import { CASOS } from './casosAprende'

describe('casos de Aprende', () => {
  it.each(CASOS.map((c) => [c.nombre, c]))('%s se puede resolver', (_, c) => {
    expect(c.id).toMatch(/^CO1\.PCCNTR\.\d+$/)
    const claves = c.datos.map(([k]) => k)
    if (c.rondas) c.rondas.forEach((r) => expect(claves).toContain(r.clave))
    else expect(c.opciones.filter((o) => o.correcta)).toHaveLength(1)
  })
})
