import { describe, it, expect } from 'vitest'
import { SENALES, ROTULOS_SENALES, leerSenales, condicionesSenales, haySenales } from './senalesInvestigar'
import { moraConditions } from './soql'

const url = (s) => leerSenales(new URLSearchParams(s))

describe('señales de Investigar', () => {
  it('lee solo valores conocidos', () => {
    expect(url('quien=empresa&plazo=loquesea&nivel=toString')).toEqual({ quien: 'empresa', plazo: '', prorroga: '', competencia: '', nivel: '' })
    expect(haySenales(url(''))).toBe(false)
  })

  it('cada opción tiene rótulo y condición en las dos fuentes', () => {
    for (const k of SENALES) {
      for (const v of Object.keys(ROTULOS_SENALES[k])) {
        for (const fuente of ['1', '2']) {
          const c = condicionesSenales({ ...url(`${k}=${v}`), fuente })
          expect(c.length, `${k}=${v} en ${fuente}`).toBeGreaterThan(0)
          expect(c.join()).not.toMatch(/undefined|null/)
        }
      }
    }
  })

  it('«vencido» es la misma regla de Contratos vencidos', () => {
    expect(condicionesSenales({ ...url('plazo=vencido'), fuente: '2' })).toEqual(moraConditions())
  })

  it('persona y empresa son complementarias', () => {
    const [p] = condicionesSenales({ ...url('quien=persona'), fuente: '2' })
    const [e] = condicionesSenales({ ...url('quien=empresa'), fuente: '2' })
    expect(e).toBe(`NOT ${p}`)
  })
})
