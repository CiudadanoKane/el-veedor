// Ayudas puras de Investigar: enlaces a vistas filtradas y qué graficar.

// Obras que la entidad registró como suspendidas, de todos los años.
export const OBRAS_SUSPENDIDAS = Object.freeze({ tipo: 'Obra', estado: 'Suspendido', periodo: 'todo' })

const DIA = 86_400_000

// Con qué agrupar la gráfica cuando la persona no lo ha elegido, según lo que
// ya filtró. Siempre "por mes" dejaba la gráfica en blanco en el teléfono al
// ver todos los años: 90 barras de 0,4 px.
export function agrupacionSegun(f, hoy = new Date()) {
  if (!f.desde) return 'anio'
  const dias = ((f.hasta ? new Date(f.hasta) : hoy) - new Date(f.desde)) / DIA
  if (dias > 730) return 'anio'
  if (dias > 31) return 'mes'
  // Un solo mes sería una sola barra: mejor, en qué se reparte.
  return f.entidad ? 'contratista' : 'entidad'
}

// Agrupar por algo que ya está fijo daría una sola barra. Entidad y contratista
// no se fijan: su filtro es "contiene" y puede abarcar varios.
export const agrupacionesFijas = (f) => ['modalidad', 'tipo'].filter((k) => f[k])

// La fecha de hace un año, en la hora de quien mira («2025-12-30»).
export function haceUnAnio(hoy = new Date()) {
  return new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate()).toLocaleDateString('sv-SE')
}
