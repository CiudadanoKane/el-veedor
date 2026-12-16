// "4 de cada 10" se entiende de un vistazo; "41,3%" pide hacer la cuenta.
// Por debajo de 10% (o por encima de 95%) "de cada 10" redondearía a 0 o a 10
// y mentiría: ahí se dice "de cada 100".
export function deCada(p) {
  if (p == null || !Number.isFinite(p)) return null
  const diez = Math.round(p / 10)
  if (p >= 10 && p < 95 && diez >= 1 && diez <= 9) return `${diez} de cada 10`
  return `${Math.round(p)} de cada 100`
}
