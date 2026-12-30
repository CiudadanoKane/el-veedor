import { formatFechaCorta } from '../../lib/formatters'

// De cuándo son las cifras que se calculan una vez al día. Sin la fecha, un
// ranking congelado no se distinguía de uno de hoy (pasó de agosto a octubre
// de 2026, y otra vez el 30 de diciembre).
export function FechaCalculo({ fecha, className = '' }) {
  if (!fecha || Number.isNaN(Date.parse(fecha))) return null
  const vieja = Date.now() - Date.parse(fecha) > 2 * 86_400_000
  return (
    <p className={`mb-0 text-nota text-textSecondary ${className}`}>
      Calculado el {formatFechaCorta(fecha)}.
      {vieja && ' SECOP no ha respondido bien estos días, así que todavía no se pudo actualizar.'}
    </p>
  )
}
