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

// null cuando la fila no trae el tipo (algunas consultas no lo piden): sin
// dato no se dice "Otro", que se leería como un tipo registrado.
export function grupoTipo(tipo) {
  if (tipo == null || String(tipo).trim() === '') return null
  return GRUPOS.find((g) => g.re.test(tipo)) ?? OTRO
}
