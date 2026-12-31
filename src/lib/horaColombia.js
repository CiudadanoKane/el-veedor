// El dataset de modificaciones (u8cx-r425) guarda sus fechas en horario
// universal; el de contratos (jbjy-vk9h), en hora de Colombia. Comprobado el 31
// dic 2026: CO1.PCCNTR.2056223 termina el 2021-11-13T04:59 en el primero y el
// 2021-11-12T23:59 en el segundo. Sin convertir, uno de cada cuatro cambios
// salía con la fecha del día siguiente, y las prórrogas podían contar un día mal.
//
// Colombia no cambia de hora en el año: siempre son cinco horas.
export function horaColombia(fecha) {
  if (!fecha) return fecha
  // Una fecha sin hora no dice en qué horario está: se deja igual.
  const m = String(fecha).match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/)
  const ms = m ? Date.parse(`${m[1]}Z`) : NaN
  return Number.isNaN(ms) ? fecha : new Date(ms - 5 * 3_600_000).toISOString().slice(0, -1)
}
