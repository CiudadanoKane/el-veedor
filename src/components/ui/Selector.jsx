import { Icon } from './Icon'

// Selector que se lee dentro de una frase: del tamaño del texto que lo rodea y
// tan ancho como la opción ELEGIDA.
//
// El <select> suelto fallaba en las dos cosas (dic 2026): el navegador le da el
// ancho de su opción más larga, y en el teléfono todo campo sube a 16 px para
// que el iPhone no amplíe la página al tocarlo. Cada selector acababa ocupando
// un renglón. Aquí lo que se ve es texto normal, y encima va el <select> nativo,
// transparente y a 16 px: se toca, se enfoca y se lee con lector de pantalla igual.
// Por eso sobresale 5 px arriba y abajo: la pastilla es baja, el toque no.
//
// Una opción puede traer un tercer texto, corto: es el que se ve en el teléfono con
// el selector cerrado, para que la frase quepa en un renglón. En la lista y en
// pantalla ancha va siempre completa.
const PASTILLA = 'rounded-full bg-bg py-1 pl-2.5 pr-1 font-semibold text-textPrimary ring-1 ring-border hover:ring-primary/50'

export function Selector({ id, etiqueta, value, onChange, opciones, disabled = false, className = PASTILLA }) {
  const elegida = opciones.find(([v]) => v === value) ?? opciones[0]
  return (
    <span className={`relative inline-flex min-w-0 max-w-full items-center gap-0.5 text-cuerpo leading-snug
      focus-within:ring-2 focus-within:ring-primary ${disabled ? 'opacity-40' : ''} ${className}`}>
      <span aria-hidden="true" className="min-w-0 flex-1 truncate">
        {elegida?.[2]
          ? <><span className="sm:hidden">{elegida[2]}</span><span className="hidden sm:inline">{elegida[1]}</span></>
          : elegida?.[1]}
      </span>
      <Icon name="chevronAbajo" className="h-3 w-3 shrink-0 opacity-60" strokeWidth={2.5} />
      <select
        id={id}
        aria-label={etiqueta}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-x-0 -inset-y-[5px] w-full cursor-pointer appearance-none bg-bg text-textPrimary opacity-0 disabled:cursor-default"
      >
        {opciones.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </span>
  )
}
