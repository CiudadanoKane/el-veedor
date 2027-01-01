import { createHash } from 'node:crypto'
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  archivoPanorama, soqlSecop1PorLugar, agruparSecop1, generalesSecop1De, fechaDelResumen, resumenVigente, REGLA_RESUMEN,
} from './panoramaLugares.js'
import { PANORAMA_SOQL } from './dashboardQueries.js'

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

describe('regla del resumen guardado', () => {
  afterEach(() => vi.useRealTimers())

  it('la huella corresponde a las consultas de hoy', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-06-15T17:00:00Z'))
    const consultas = [...Object.values(PANORAMA_SOQL).map((soql) => soql({ department: 'A', city: 'B' })), soqlSecop1PorLugar()]
    const huella = createHash('sha256').update(consultas.join(';').replace(/\s+/g, ' ')).digest('hex').slice(0, 12)
    expect(REGLA_RESUMEN, 'Cambiaron las reglas: pon esta huella en REGLA_RESUMEN y corre adiciones.yml al publicar').toBe(huella)
  })

  it('no acepta un resumen calculado con otra regla', () => {
    expect(resumenVigente({ regla: REGLA_RESUMEN })).toBe(true)
    expect(resumenVigente({ regla: 'otra', generadoEn: '2027-03-01T10:00:00Z' })).toBe(false)
    expect(resumenVigente({ generadoEn: '2027-01-01T16:24:00Z' })).toBe(false)
    expect(resumenVigente(null)).toBe(false)
  })
})

describe('fechaDelResumen', () => {
  it('la del archivo, o la cifra más vieja del resumen nacional', () => {
    expect(fechaDelResumen({ generadoEn: '2026-12-30T10:00:00Z' })).toBe('2026-12-30T10:00:00Z')
    expect(fechaDelResumen({ actualizado: { mora: '2026-12-30', generales: '2026-12-27', cierre: 'antes' } })).toBe('2026-12-27')
    expect(fechaDelResumen(undefined)).toBeNull()
  })
})
