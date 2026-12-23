// Qué columnas muestra la tabla de Investigar en el teléfono, y cuál queda fija
// al deslizar. La elección vive en la URL (`cols`, `fija`), para que un enlace
// compartido muestre la misma tabla, y se recuerda en el dispositivo. Con la
// elección por defecto no se escribe nada en ninguno de los dos.
//
// No están «días de prórroga» ni «valor pagado» (medido dic 2026): el campo de
// días de SECOP no acumula las prórrogas (ver plazoDelContrato), y el pagado
// figura en $0 en cerca de un tercio de los contratos ya terminados. En la ficha
// van con su explicación; sueltos en una columna engañarían.
export const COLUMNAS = {
  contratista: { nombre: 'Contratista', ancho: 146 },
  valor: { nombre: 'Valor (millones)', corto: 'Valor', unidad: 'millones', ancho: 82, orden: 'valor', opciones: ['De mayor a menor', 'De menor a mayor'] },
  firma: { nombre: 'Firma', ancho: 66, orden: 'fecha', opciones: ['Más recientes primero', 'Más antiguos primero'] },
  entidad: { nombre: 'Entidad', ancho: 210 },
  objeto: { nombre: 'Objeto', ancho: 290 },
  tipo: { nombre: 'Tipo', ancho: 130 },
  modalidad: { nombre: 'Modalidad', ancho: 160 },
  estado: { nombre: 'Estado', ancho: 120 },
  termina: { nombre: 'Termina', ancho: 78 },
}
export const ORDEN_COLUMNAS = Object.keys(COLUMNAS)
// Las tres que caben completas en un teléfono sin deslizar.
export const POR_DEFECTO = { cols: ['contratista', 'valor', 'firma'], fija: 'contratista' }
export const CLAVE = 'veedor-columnas-investigar'

// De texto («contratista,valor») a una elección válida, o null si no trae nada
// que sirva. Las columnas van siempre en el mismo orden; la fija, primero.
export function leerEleccion(textoCols, textoFija) {
  const pedidas = String(textoCols || '').split(',')
  const cols = ORDEN_COLUMNAS.filter((k) => pedidas.includes(k))
  if (!cols.length) return null
  return { cols, fija: cols.includes(textoFija) ? textoFija : '' }
}

export const esPorDefecto = ({ cols, fija }) =>
  fija === POR_DEFECTO.fija && cols.length === POR_DEFECTO.cols.length && cols.every((k) => POR_DEFECTO.cols.includes(k))

export function enOrden({ cols, fija }) {
  return fija ? [fija, ...cols.filter((k) => k !== fija)] : cols
}

export function alternarColumna({ cols, fija }, k) {
  if (!cols.includes(k)) return { cols: ORDEN_COLUMNAS.filter((c) => c === k || cols.includes(c)), fija }
  if (cols.length === 1) return { cols, fija } // siempre queda al menos una
  return { cols: cols.filter((c) => c !== k), fija: fija === k ? '' : fija }
}

export const alternarFija = ({ cols, fija }, k) => ({ cols, fija: fija === k ? '' : k })

// La cifra en millones, sin la unidad (va en el encabezado). Los valores chicos
// conservan decimales: un contrato de $800.000 no puede leerse «1» ni «0».
export function enMillones(valor) {
  if (valor == null) return '—'
  const m = valor / 1e6
  if (m > 0 && m < 0.01) return '< 0,01'
  const abs = Math.abs(m)
  return m.toLocaleString('es-CO', { maximumFractionDigits: abs < 1 ? 2 : abs < 10 ? 1 : 0 })
}
