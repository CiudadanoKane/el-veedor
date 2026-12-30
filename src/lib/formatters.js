import { SEMAFORO } from './constants'

const COP_INTL = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})
// Intl escribe "$ 500.000" con un espacio duro tras el signo; el resto del
// sitio escribe "$7 millones" sin él, y en una misma ficha convivían "$ 0" y
// "$379 mil millones" (revisión de nov 2026). Sin espacio en todos.
const COP = { format: (v) => COP_INTL.format(v).replace(/\$\s+/, '$') }

const es = (n, dec = 1) =>
  n.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: dec })

// Una cifra en su unidad (millones, billones…). Desde 100 el decimal mueve la
// cifra menos del 1% y solo estorba: "$29.801,9 millones" se lee "$29.801
// millones". Se trunca y no se redondea, para no anunciar un millón que no
// está. Por debajo de 100 sí pesa —entre $18,9 y $18 billones hay un 5%— y
// se conserva.
const enUnidad = (n) => (Math.abs(n) >= 100 ? es(Math.trunc(n), 0) : es(n))

// "$1 billón", no "$1 billones".
const conUnidad = (n, uno, varios) => {
  const cifra = enUnidad(n)
  return `$${cifra} ${cifra === '1' ? uno : varios}`
}

// Escala colombiana: billón = 10^12, millón = 10^6
export function formatCOP(value) {
  if (value == null) return '—'
  const abs = Math.abs(value)
  if (abs >= 1e12) return conUnidad(value / 1e12, 'billón', 'billones')
  // Escalón intermedio: sin él, un contrato de 6×10¹¹ se lee "$600.728,9
  // millones", seis dígitos que nadie procesa de un vistazo. Solo aplica desde
  // 100 mil millones porque debajo de ahí "3.500 millones" sigue siendo la
  // forma más natural en español, y es como lo dice la prensa.
  if (abs >= 1e11) return `$${enUnidad(value / 1e9)} mil millones`
  if (abs >= 1e6) return conUnidad(value / 1e6, 'millón', 'millones')
  if (abs >= 1e3) return `$${es(value / 1e3, 0)} mil`
  return COP.format(value)
}

// Un formateador para TODA una lista, con la unidad elegida por su cifra mayor.
//
// formatCOP pasa a "mil millones" solo desde 100 mil millones, y en una cifra
// suelta eso está bien. En una lista, no: en "Evolución por año" de una
// alcaldía salía "$78.095,1 millones" justo debajo de "$993 mil millones", dos
// unidades distintas en filas vecinas, y había que hacer la cuenta para saber
// cuál era mayor. Si la lista llega a la escala de mil millones, todo lo que
// está desde mil millones se dice en esa unidad ("$78,1 mil millones"). Lo de
// menos de mil millones sigue en millones —"$850 millones" junto a "$1,2 mil
// millones" se compara sin cuentas— y lo de billones, en billones.
//
// Si la lista no llega a 100 mil millones no cambia nada: ahí "3.500 millones"
// es la forma natural, la de la prensa (ver formatCOP).
export function formatCOPLista(valores) {
  const max = Math.max(0, ...valores.map((v) => Math.abs(Number(v) || 0)))
  const enMilMillones = max >= 1e11
  return (value) => {
    if (value == null) return '—'
    const abs = Math.abs(value)
    if (enMilMillones && abs >= 1e9 && abs < 1e11) return `$${enUnidad(value / 1e9)} mil millones`
    return formatCOP(value)
  }
}

// Cifras destacadas del Panorama, los mapas y la comparación de ciudades.
//
// Hasta nov 2026 abreviaba con una letra: "$78,6 B", "$182.555 M". La revisión
// del sitio encontró que "B" se lee como el billion inglés (mil millones), mil
// veces menos que un billón. Ahora lleva la palabra, como formatCOP; para que
// quepa en una tarjeta, StatCard pinta la unidad más pequeña que la cifra (ver
// partirUnidad).
export function formatCOPCorto(value) {
  return formatCOP(value)
}

// "$78,6 billones" → ["$78,6", "billones"]. Para mostrar la unidad con otro
// tamaño de letra; si no hay unidad, la cifra va entera.
export function partirUnidad(texto) {
  const m = /^(.*\d)\s+((?:mil )?(?:bill(?:ones|ón)|mill(?:ones|ón)))$/.exec(String(texto))
  return m ? [m[1], m[2]] : [String(texto), null]
}

// Etiquetas de los ejes de los gráficos: cortas, pero en español. Antes los
// ejes decían "300k", "1200k" y, en dinero, "300kM" (la k reemplazaba el "mil"
// de "mil millones"). Las marcas del eje son números redondos, así que basta
// un decimal.
export function formatEje(valor, tipo) {
  if (valor == null) return ''
  if (tipo === 'porcentaje') return `${Math.round(valor)}%`
  const abs = Math.abs(valor)
  if (tipo === 'dinero') {
    if (abs >= 1e12) return `${es(valor / 1e12)} bill.`
    if (abs >= 1e9) return `${es(valor / 1e9)} mil mill.`
    if (abs >= 1e6) return `${es(valor / 1e6)} mill.`
    if (abs >= 1e3) return `${es(valor / 1e3)} mil`
    return es(valor, 0)
  }
  if (abs >= 1e6) return `${es(valor / 1e6)} mill.`
  if (abs >= 1e3) return `${es(valor / 1e3)} mil`
  return es(valor, 0)
}

// Una sola unidad para una fila de barras angostas, dicha en el título: «Firmado
// cada año, en miles de millones» y sobre cada barra solo «338». Con la unidad
// en cada barra se salían de la tarjeta en un teléfono de 360 px, y «$338 mil M»
// no se entendía.
export function unidadDeBarras(max) {
  const [div, nombre] = max >= 1e13 ? [1e12, 'billones de pesos'] : max >= 1e9 ? [1e9, 'miles de millones de pesos'] : [1e6, 'millones de pesos']
  return { nombre, cifra: (v) => es(v / div, v / div >= 100 ? 0 : v / div >= 1 ? 1 : 2) }
}

export function formatCOPFull(value) {
  if (value == null) return '—'
  return COP.format(value)
}

export function daysSince(dateStr) {
  if (!dateStr) return null
  const diff = Date.now() - new Date(dateStr).getTime()
  return Math.floor(diff / 86_400_000)
}

// Los umbrales viven en constants.js. Estaban escritos a mano aquí además de
// allá, así que cambiar la constante no cambiaba nada: dos fuentes de verdad
// para el mismo número, y una de ellas muerta.
export function semaforo(days) {
  if (days == null || days <= 0) return null
  if (days <= SEMAFORO.VERDE_MAX) return 'verde'
  if (days <= SEMAFORO.AMBAR_MAX) return 'ambar'
  return 'rojo'
}

export function formatDate(dateStr) {
  if (!dateStr) return '—'
  // "2022-08-04" a secas, JavaScript la lee como medianoche UTC, que en
  // Colombia es todavía el día anterior: las fechas de las noticias salían un
  // día antes. Con hora explícita se lee como hora local, igual que las de
  // SECOP ("2022-08-04T00:00:00.000").
  const s = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00` : dateStr
  return new Date(s).toLocaleDateString('es-CO', {
    // "8 de nov.", no "08 de nov.": el cero delante es de formulario.
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Para celdas de tabla: «3 jun 2026», con espacios que no se parten. La forma
// larga («3 de jun de 2026») se partía en tres renglones en columnas angostas.
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function formatFechaCorta(dateStr) {
  if (!dateStr) return '—'
  const s = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T00:00:00` : dateStr
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getDate()}\u00a0${MESES_CORTOS[d.getMonth()]}\u00a0${d.getFullYear()}`
}

// "1 contrato", "2 contratos": el conteo con su plural correcto.
export function nContratos(n) {
  const v = Number(n) || 0
  return `${v.toLocaleString('es-CO')} ${v === 1 ? 'contrato' : 'contratos'}`
}

// Convierte un número de días a una forma humana (meses / años).
// Devuelve null si el número de días ya es fácil de leer por sí solo.
export function humanDuration(days) {
  if (days == null) return null
  const abs = Math.abs(days)
  if (abs < 60) return null
  if (abs < 365) {
    const m = Math.round(abs / 30)
    return `${m} ${m === 1 ? 'mes' : 'meses'}`
  }
  let years = Math.floor(abs / 365)
  let months = Math.round((abs % 365) / 30)
  // 360 días sobre el año redondean a 12 meses: es un año más, no "1 año 12 m".
  if (months >= 12) {
    years += 1
    months = 0
  }
  const anios = `${years} ${years === 1 ? 'año' : 'años'}`
  if (years >= 5 || months === 0) return anios
  // Antes "1 año 6 m": la "m" sola no se lee como meses.
  return `${anios} y ${months} ${months === 1 ? 'mes' : 'meses'}`
}

// Porcentaje seguro (evita división por cero)
export function pct(part, whole) {
  if (!whole || part == null) return null
  return (part / whole) * 100
}

export function formatPct(value, dec = 1) {
  if (value == null) return '—'
  return `${es(value, dec)}%`
}
