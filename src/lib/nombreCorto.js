// Nombre corto para espacios estrechos (el podio de Rankings), siempre a partir
// del nombre ya limpio (limpiarNombre). El nombre completo sigue en la tarjeta
// de abajo y en el título al pasar el cursor: esto solo abrevia, nunca cambia
// de quién se habla.
//
// Criterio, en este orden:
//   1. Siglas oficiales muy conocidas (ICBF, SENA, INVÍAS…): las que la gente
//      usa más que el nombre largo.
//   2. Los títulos legales de distritos y municipios: «Distrito Especial,
//      Industrial y Portuario de Barranquilla» → «Distrito de Barranquilla»;
//      «Alcaldía Municipal de X» → «Alcaldía de X».
//   3. «Departamento de/del X» → «Gobernación de/del X», que es como se le dice.
//   4. Sin el tipo de sociedad al final (S.A.S., S.A., E.S.P., BIC, Ltda.):
//      no distingue a nadie dentro de un podio.
//   5. Lo que siga largo lo corta la columna en dos renglones.

const SIGLAS = [
  [/^instituto colombiano de bienestar familiar\b/i, 'ICBF'],
  [/^servicio nacional de aprendizaje\b/i, 'SENA'],
  [/^instituto nacional de v[ií]as\b/i, 'INVÍAS'],
  [/^agencia nacional de infraestructura\b/i, 'ANI'],
  [/^unidad nacional para la gesti[oó]n del riesgo de desastres\b/i, 'UNGRD'],
  [/^departamento administrativo nacional de estad[ií]stica\b/i, 'DANE'],
  [/^fondo financiero de proyectos de desarrollo\b/i, 'FONADE'],
]

const SOCIEDAD = /[\s,]+(s\.?\s?a\.?\s?s\.?|s\.?\s?a\.?|e\.?\s?s\.?\s?p\.?|bic|ltda\.?|s\.?\s?en\s?c\.?)\.?$/i

export function nombreCorto(nombre) {
  if (!nombre) return nombre
  let n = String(nombre).trim()

  for (const [re, sigla] of SIGLAS) {
    if (re.test(n)) return n.replace(re, sigla).replace(/\s+/g, ' ').trim()
  }

  // «Distrito Especial, Industrial y Portuario de Barranquilla», «Distrito
  // Turístico y Cultural de Cartagena de Indias», «Distrito Capital de Bogotá».
  n = n.replace(/^distrito\b.*?\sde\s+/i, 'Distrito de ')
  n = n.replace(/^alcald[ií]a\s+(municipal|distrital|mayor)\s+de\s+/i, 'Alcaldía de ')
  n = n.replace(/^municipio\s+de\s+/i, 'Alcaldía de ')
  n = n.replace(/^departamento\s+(del?)\s+/i, (_, de) => `Gobernación ${de.toLowerCase()} `)

  // Hasta tres pasadas: «… S.A.S. BIC», «… S.A. E.S.P.».
  for (let i = 0; i < 3; i++) n = n.replace(SOCIEDAD, '')

  return n.trim()
}
