import { describe, it, expect } from 'vitest'
import { excedeLimite } from './limiteTasa'

const req = (ip) => ({ headers: { 'x-forwarded-for': ip } })

describe('límite de uso de la IA', () => {
  it('ocho búsquedas completas por minuto, no tres', () => {
    for (let i = 0; i < 8; i++) {
      for (const grupo of ['interpretar', 'web', 'puente']) expect(excedeLimite(req('1.1.1.1'), { grupo }), `${i} ${grupo}`).toBeNull()
    }
    expect(excedeLimite(req('1.1.1.1'), { grupo: 'interpretar' })).toEqual({ segundos: 60 })
  })
  it('el tope global suma todas las clases', () => {
    const o = { porMinuto: 99, porHora: 99, global: 26 }
    expect(excedeLimite(req('2.2.2.2'), { ...o, grupo: 'web' })).toBeNull()
    expect(excedeLimite(req('3.3.3.3'), { ...o, grupo: 'puente' })).toBeNull()
    expect(excedeLimite(req('4.4.4.4'), { ...o, grupo: 'web' })).toMatchObject({ global: true })
  })
})
