// Grupos de tipo de contrato, para la pastilla con ícono junto al objeto.
// SECOP tiene más de 20 tipos, con nombres distintos en SECOP I y II; aquí
// se agrupan en nueve. El tipo lo escoge la entidad al registrar: la pastilla
// dice lo que SECOP registra, sin corregirlo.
//
// El orden importa: "Servicios financieros" es financiero antes que
// servicio, y "Asociación Público Privada" es obra antes que convenio.
// Verificado con los tipos reales de SECOP II (dic 2026): Prestación de
// servicios 4,9 M, Otro 209 mil, Decreto 092 de 2017 (convenios con
// entidades sin ánimo de lucro) 207 mil, Suministros, Compraventa, Obra…
const GRUPOS = [
  { id: 'financiero', etiqueta: 'Financiero', icono: 'banco', re: /cr[eé]dito|empr[eé]stito|seguro|financier|fiduci|comisi[oó]n/i },
  { id: 'interventoria', etiqueta: 'Interventoría', icono: 'lupa', re: /interventor/i },
  { id: 'consultoria', etiqueta: 'Consultoría', icono: 'documento', re: /consultor|estudio|dise[ñn]o/i },
  { id: 'obra', etiqueta: 'Obra', icono: 'casco', re: /\bobra|concesi[oó]n|p[uú]blico ?-? ?privad/i },
  { id: 'convenio', etiqueta: 'Convenio', icono: 'manos', re: /convenio|interadministrativ|cooperaci[oó]n|decreto 092|asociaci[oó]n/i },
  { id: 'arriendo', etiqueta: 'Arrendamiento', icono: 'llave', re: /arrend|comodato/i },
  { id: 'suministro', etiqueta: 'Suministro', icono: 'caja', re: /suministro|compraventa|compra\b|acuerdo marco/i },
  { id: 'servicios', etiqueta: 'Servicios', icono: 'persona', re: /servicio/i },
]
const OTRO = { id: 'otro', etiqueta: 'Otro', icono: 'otro' }

// Cuando SECOP dice "Otro" o la fila no trae el tipo, se deduce del objeto.
// Va marcado como estimado (ver TipoContrato): es una lectura nuestra del
// texto, no lo que registró la entidad. Mismo orden de precedencia que arriba.
const POR_OBJETO = [
  { id: 'financiero', re: /empr[eé]stito|cr[eé]dito p[uú]blico|deuda p[uú]blica|p[oó]liza|seguros?\b|fiducia/i },
  { id: 'interventoria', re: /interventor/i },
  { id: 'consultoria', re: /consultor[ií]a|estudios? y dise[ñn]os?|estudios? t[eé]cnicos?|dise[ñn]os? (t[eé]cnicos?|de ingenier)/i },
  { id: 'convenio', re: /aunar esfuerzos|\bconvenio|interadministrativ|cooperaci[oó]n/i },
  { id: 'obra', re: /\bobras?\b|construcci[oó]n|pavimentaci[oó]n|remodelaci[oó]n|rehabilitaci[oó]n|adecuaci[oó]n|mejoramiento de (la )?(v[ií]a|malla)|infraestructura/i },
  { id: 'arriendo', re: /arrendamiento|comodato/i },
  { id: 'suministro', re: /suministro|adquisici[oó]n|compraventa|\bcompra\b|dotaci[oó]n/i },
  { id: 'servicios', re: /prestaci[oó]n de (los )?servicios|apoyo a la gesti[oó]n|servicios? (profesionales|de apoyo|de)|gerencia integral|operaci[oó]n|administraci[oó]n/i },
]
const SIN_TIPO = /^(otro|otro tipo de contrato|no especificado|no definido)$/i

// null cuando la fila no trae el tipo (algunas consultas no lo piden): sin
// dato no se dice "Otro", que se leería como un tipo registrado.
export function grupoTipo(tipo) {
  if (tipo == null || String(tipo).trim() === '') return null
  return GRUPOS.find((g) => g.re.test(tipo)) ?? OTRO
}

// El grupo para mostrar: el registrado si dice algo, y si no ("Otro", vacío)
// el deducido del objeto, con `estimado: true`. null si tampoco el objeto
// permite deducirlo.
export function grupoMostrado(tipo, objeto) {
  const sinTipo = tipo == null || SIN_TIPO.test(String(tipo).trim()) || String(tipo).trim() === ''
  if (!sinTipo) {
    const g = grupoTipo(tipo)
    if (g && g.id !== 'otro') return g
  }
  // Gana la palabra que aparece primero: el objeto suele empezar por lo que
  // se contrata. "PRESTACIÓN DE SERVICIOS EN LA ADQUISICIÓN PREDIAL…" es un
  // servicio, no un suministro, aunque diga "adquisición" más adelante.
  let hallado = null
  let primera = Infinity
  for (const x of objeto ? POR_OBJETO : []) {
    const m = x.re.exec(objeto)
    if (m && m.index < primera) { primera = m.index; hallado = x }
  }
  if (!hallado) return null
  return { ...GRUPOS.find((g) => g.id === hallado.id), estimado: true }
}
