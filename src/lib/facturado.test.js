import { describe, it, expect } from 'vitest'
import { facturacion } from './facturado'

const c = (x) => ({ source: 'SECOP II', contractValue: 100, valuePaid: 0, valueInvoiced: 0, ...x })

describe('facturacion', () => {
  it('lo facturado sin pago registrado no queda como pendiente', () => {
    expect(facturacion(c({ valueInvoiced: 92 }))).toMatchObject({ pct: 92, sinFacturar: 8, pctPagado: 0, completa: false })
  })
  it('una factura por encima del valor no da más de 100%', () => {
    expect(facturacion(c({ valueInvoiced: 1000 }))).toMatchObject({ pct: 100, sinFacturar: 0, completa: true })
  })
  it('99% cuenta como completa: son diferencias de centavos', () => {
    expect(facturacion(c({ valueInvoiced: 99.5 })).completa).toBe(true)
  })
  it('sin dato no dice nada', () => {
    expect(facturacion(c({ source: 'SECOP I' }))).toBeNull()
    expect(facturacion(c({ contractValue: 0 }))).toBeNull()
    expect(facturacion(c({ valueInvoiced: null }))).toBeNull()
  })
})
