import { useEffect, useState } from 'react'

// SOLO PARA EL LABORATORIO (rama ideas-lectura): un selector flotante para
// comparar en vivo paletas y una opción de lectura cómoda. Pone atributos en
// <html> que index.css lee; la elección se guarda en este navegador.
const PALETAS = [
  ['actual', 'Actual'],
  ['suave', 'Gris suave'],
  ['papel', 'Papel'],
  ['azul', 'Azul'],
]

function useAtributo(nombre, clave, inicial) {
  const [valor, setValor] = useState(() => localStorage.getItem(clave) || inicial)
  useEffect(() => {
    document.documentElement.setAttribute(nombre, valor)
    localStorage.setItem(clave, valor)
  }, [nombre, clave, valor])
  return [valor, setValor]
}

export function SelectorPaleta() {
  const [paleta, setPaleta] = useAtributo('data-paleta', 'lab-paleta', 'actual')
  const [lectura, setLectura] = useAtributo('data-lectura', 'lab-lectura', 'normal')
  const [abierto, setAbierto] = useState(true)

  return (
    <div className="fixed z-30 right-3 bottom-20 lg:bottom-4 bg-side text-white text-nota shadow-lg p-2.5 w-[200px]">
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        className="w-full text-left font-bold"
      >
        Laboratorio {abierto ? '▾' : '▸'}
      </button>
      {abierto && (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-2 gap-1">
            {PALETAS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                onClick={() => setPaleta(v)}
                className={`px-2 py-1.5 border ${paleta === v ? 'bg-white text-side border-white font-bold' : 'border-sideSoft/50 text-sideSoft hover:text-white'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-sideSoft">
            <input
              type="checkbox"
              checked={lectura === 'comoda'}
              onChange={(e) => setLectura(e.target.checked ? 'comoda' : 'normal')}
            />
            Lectura cómoda
          </label>
        </div>
      )}
    </div>
  )
}
