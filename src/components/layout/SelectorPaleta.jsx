import { useEffect, useState } from 'react'

// SOLO PARA EL LABORATORIO (rama ideas-lectura): un selector flotante para
// comparar en vivo paletas y una opción de lectura cómoda. Pone atributos en
// <html> que index.css lee; la elección se guarda en este navegador.
function useAtributo(nombre, clave, inicial) {
  const [valor, setValor] = useState(() => localStorage.getItem(clave) || inicial)
  useEffect(() => {
    document.documentElement.setAttribute(nombre, valor)
    localStorage.setItem(clave, valor)
  }, [nombre, clave, valor])
  return [valor, setValor]
}

const TARJETAS = [
  ['fondo', 'Fondo de color'],
  ['costado', 'Línea al costado'],
  ['arriba', 'Línea arriba'],
  ['titulo', 'Título con línea'],
  ['etiqueta', 'Título etiqueta'],
  ['neutra', 'Solo íconos y cifras'],
]
const BASES = [
  ['gris', 'Gris'],
  ['blanco', 'Blanco'],
]

function Grupo({ titulo, opciones, valor, onCambio }) {
  return (
    <div>
      <div className="text-sideSoft mb-1">{titulo}</div>
      <div className="grid grid-cols-2 gap-1">
        {opciones.map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => onCambio(v)}
            className={`px-2 py-1.5 border leading-tight ${valor === v ? 'bg-white text-side border-white font-bold' : 'border-sideSoft/50 text-sideSoft hover:text-white'}`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  )
}

export function SelectorPaleta() {
  const [tarjeta, setTarjeta] = useAtributo('data-tarjeta', 'lab-tarjeta', 'fondo')
  const [base, setBase] = useAtributo('data-tarjeta-base', 'lab-tarjeta-base', 'gris')
  const [abierto, setAbierto] = useState(true)

  return (
    <div className="fixed z-30 right-3 bottom-20 lg:bottom-4 bg-side text-white text-nota shadow-lg p-2.5 w-[220px]">
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        className="w-full text-left font-bold"
      >
        Laboratorio {abierto ? '▾' : '▸'}
      </button>
      {abierto && (
        <div className="mt-2 space-y-3">
          <Grupo titulo="Tarjetas" opciones={TARJETAS} valor={tarjeta} onCambio={setTarjeta} />
          {tarjeta !== 'fondo' && <Grupo titulo="Fondo de la tarjeta" opciones={BASES} valor={base} onCambio={setBase} />}
        </div>
      )}
    </div>
  )
}
