// Exportar a CSV lo que muestra el Buscador. Con punto y coma y BOM, que es
// como Excel en español abre el archivo con tildes y columnas bien separadas;
// las cifras van sin separador de miles para que se puedan sumar.

const COLUMNAS = [
  ['Fuente', (c) => c.source],
  ['Entidad', (c) => c.entityName],
  ['NIT entidad', (c) => c.entityNit],
  ['Departamento', (c) => c.department],
  ['Ciudad', (c) => c.city],
  ['Contratista', (c) => c.contractorName],
  ['Documento contratista', (c) => c.contractorId],
  ['Objeto', (c) => c.description],
  ['Modalidad', (c) => c.modality],
  ['Tipo de contrato', (c) => c.contractType],
  ['Estado', (c) => c.status],
  ['Valor', (c) => c.contractValue],
  ['Valor pagado', (c) => c.valuePaid],
  ['Fecha de firma', (c) => fecha(c.signDate)],
  ['Fecha de inicio', (c) => fecha(c.startDate)],
  ['Fecha de fin', (c) => fecha(c.endDate)],
  ['Días adicionados', (c) => c.daysAdded],
  ['Referencia', (c) => c.reference],
  ['Enlace SECOP', (c) => c.processUrl],
]

function fecha(v) {
  return v ? String(v).slice(0, 10) : ''
}

function celda(v) {
  if (v == null) return ''
  const s = typeof v === 'number' ? String(Math.round(v)) : String(v).replace(/\s+/g, ' ').trim()
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function contratosACsv(contratos) {
  const filas = [COLUMNAS.map(([t]) => t), ...contratos.map((c) => COLUMNAS.map(([, f]) => f(c)))]
  return '\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n')
}

export function descargarCsv(contratos, nombre) {
  const blob = new Blob([contratosACsv(contratos)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
