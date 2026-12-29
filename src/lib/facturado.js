// Lo facturado de un contrato de SECOP II.
//
// `valor_facturado` ya incluye lo pagado y, en la práctica, solo suma facturas
// que la entidad aprobó (dic 2026: las que quedan en «Registro» no cuentan). Es
// mejor pista que `valor_pagado`, que muchas entidades no llenan: el estadio
// Metropolitano tenía 92% facturado y $0 pagado.
//
// No es «avance de obra»: puede incluir anticipos. Y $0 facturado no prueba que
// no se facturó: muchas entidades tampoco registran las facturas.
//
// `valor_pendiente_de_ejecucion` no sirve para esto: es valor menos PAGADO.
export const UMBRAL_COMPLETA = 0.99

// null cuando no se puede decir nada: SECOP I no trae facturas.
export function facturacion(c) {
  const valor = Number(c?.contractValue)
  if (!c || c.source === 'SECOP I' || !(valor > 0) || c.valueInvoiced == null) return null
  const facturado = Math.min(valor, Math.max(0, Number(c.valueInvoiced) || 0))
  const pagado = Math.min(valor, Math.max(0, Number(c.valuePaid) || 0))
  return {
    facturado,
    pagado,
    sinFacturar: valor - facturado,
    pct: (facturado / valor) * 100,
    pctPagado: (pagado / valor) * 100,
    completa: facturado >= valor * UMBRAL_COMPLETA,
  }
}

// Lo mismo en SoQL. El tope por contrato evita que una factura con ceros de más
// se coma lo que falta por facturar en los demás.
export const FACTURADO_SOQL =
  'case(valor_facturado > valor_del_contrato, valor_del_contrato, true, valor_facturado)'
export const FACTURO_TODO =
  `(valor_del_contrato > 0 AND valor_facturado >= valor_del_contrato * ${UMBRAL_COMPLETA})`
export const FALTA_FACTURAR =
  `(valor_del_contrato <= 0 OR valor_facturado IS NULL OR valor_facturado < valor_del_contrato * ${UMBRAL_COMPLETA})`
export const POR_FACTURA = { completa: [FACTURO_TODO], falta: [FALTA_FACTURAR] }
