import { limpiarNombre, limpiarTexto } from './textoVisible'

// Borrador de petición de información sobre un contrato. Se arma en el
// navegador: nada de lo que la persona escriba o elija sale de su equipo.
//
// Pide DOCUMENTOS y no explicaciones: son 10 días hábiles en vez de 15 y la
// respuesta se puede contrastar. Y pregunta sin afirmar: que SECOP no registre
// un pago no prueba que no se hizo.
const esObra = (c) => /obra/i.test(c.contractType || '')
const esDirecta = (c) => /directa/i.test(c.modality || '')
const vencido = (c) => !!c.endDate && new Date(c.endDate) < new Date()

// `sugerida`: queda marcada al abrir, porque los datos del contrato la hacen
// pertinente. `aplica`: si no se cumple, ni se ofrece.
export const PREGUNTAS = [
  {
    clave: 'entrega',
    chip: 'Si ya se entregó',
    pide: (c) => esObra(c)
      ? 'El acta de recibo final de la obra o, si no existe, el documento que indique su porcentaje de avance actual.'
      : 'El acta de recibo o de terminación o, si no existe, el último informe de ejecución.',
    sugerida: vencido,
  },
  {
    clave: 'pagos',
    chip: 'Cuánto se ha pagado',
    pide: () => 'La relación de las facturas aprobadas y de los pagos hechos, con fecha y valor.',
    sugerida: () => true,
  },
  {
    clave: 'cambios',
    chip: 'Por qué cambió',
    pide: () => 'Las adiciones, prórrogas y demás modificaciones firmadas, con los documentos que las justifican.',
    sugerida: (c) => c.daysAdded > 0 || c.status === 'Modificado',
  },
  {
    clave: 'vigilancia',
    chip: 'Qué dice quien lo vigila',
    pide: (c) => esObra(c)
      ? 'El último informe de interventoría o de supervisión.'
      : 'El último informe de supervisión.',
  },
  {
    clave: 'directa',
    chip: 'Por qué fue directo',
    pide: () => 'El acto o documento que justifica la contratación directa y los estudios previos.',
    aplica: esDirecta,
    sugerida: () => true,
  },
  {
    clave: 'plazo',
    chip: 'Cuándo termina',
    pide: () => 'El documento que fija la fecha de terminación vigente.',
  },
]

export const preguntasDe = (c) => PREGUNTAS.filter((p) => !p.aplica || p.aplica(c))
export const sugeridasDe = (c) => preguntasDe(c).filter((p) => p.sugerida?.(c)).map((p) => p.clave)

const MAX_OBJETO = 240
function objetoCorto(texto) {
  const t = limpiarTexto(texto || '').replace(/\s+/g, ' ').trim()
  if (t.length <= MAX_OBJETO) return t
  return `${t.slice(0, MAX_OBJETO).replace(/\s+\S*$/, '')}…`
}

export function redactarPeticion(c, claves) {
  const pedidos = preguntasDe(c).filter((p) => claves.includes(p.clave))
  if (!pedidos.length) return ''
  const objeto = objetoCorto(c.description)
  const referencia = c.reference && c.reference !== c.id ? ` (referencia ${c.reference})` : ''
  return [
    `Señores\n${limpiarNombre(c.entityName) || '[nombre de la entidad]'}`,
    `Asunto: petición de información sobre el contrato ${c.id}`,
    'En ejercicio del derecho de petición (artículo 23 de la Constitución y Ley 1755 de 2015) y del derecho de acceso a la información pública (Ley 1712 de 2014), '
      + `solicito copia de lo siguiente sobre el contrato ${c.id}${referencia}, publicado en ${c.source || 'SECOP II'}${objeto ? `, cuyo objeto es «${objeto}»` : ''}:`,
    pedidos.map((p, i) => `${i + 1}. ${p.pide(c)}`).join('\n'),
    'Si alguno de estos documentos no existe o es reservado, pido que me lo indiquen y expliquen la razón.',
    'Pido recibir la respuesta en este correo: [tu correo]',
    'Atentamente,\n[tu nombre]\n[tu documento de identidad]',
  ].join('\n\n')
}
