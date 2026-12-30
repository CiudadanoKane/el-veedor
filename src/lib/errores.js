// Lo que se le dice a la persona cuando una consulta falla. Antes salía el
// error tal cual («Socrata error 429: {"code":…}»), que no dice qué pasó ni qué
// hacer. El detalle técnico queda en la consola del navegador.
export function mensajeDeError(err) {
  if (err?.status === 429 || err?.status === 503) return 'SECOP está muy ocupado en este momento. Espera un minuto y vuelve a intentar.'
  if (err?.agotado) return 'SECOP tardó demasiado en responder. Prueba en un momento, o con un lugar o un período más corto.'
  if (err?.name === 'TypeError' && err.deSocrata) return 'No pudimos conectarnos con SECOP. Revisa tu conexión a internet y vuelve a intentar.'
  return 'SECOP no respondió bien esta consulta. Suele resolverse en unos minutos.'
}

// Las consultas a SECOP ya se reintentan en socrataClient.js; lo demás
// (archivos propios, /api), una vez.
export const reintentar = (fallos, err) => fallos < 1 && !err?.deSocrata
