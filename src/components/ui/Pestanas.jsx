import { Segmented } from './Segmented'
import { useEsMovil } from '../../hooks/useEsMovil'

// Pestañas de página. En tablet y escritorio, pastillas sueltas. En el
// teléfono, un selector de una sola línea («Ver: Quién recibe más ▾»): las
// cinco a siete pastillas partían en tres renglones y empujaban la primera
// cifra fuera de la pantalla. El selector nativo muestra todas las opciones al
// tocarlo, así que no se esconde ninguna, como sí pasaba al deslizar de lado.
export function Pestanas({ value, onChange, options }) {
  const esMovil = useEsMovil()
  if (!esMovil) return <Segmented envolver value={value} onChange={onChange} options={options} />
  return (
    <label className="flex items-center gap-2 text-cuerpo">
      <span className="text-textSecondary shrink-0">Ver:</span>
      <span className="relative min-w-0 flex-1">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none bg-primary text-bg font-semibold rounded-full pl-4 pr-9 py-2
                     focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer truncate"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
          ))}
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-bg text-nota">▼</span>
      </span>
    </label>
  )
}
