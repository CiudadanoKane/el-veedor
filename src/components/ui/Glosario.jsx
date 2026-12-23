import { Plegable } from './Plegable'

// Diccionario de términos, cada uno plegado: quien ya sabe qué es un CDP pasa
// de largo, y quien no, lo abre.
export function Glosario({ terminos }) {
  return (
    <div>
      {terminos.map((t) => (
        <Plegable key={t.termino} titulo={t.termino}>
          <p className="text-textPrimary">{t.definicion}</p>
          {t.ojo && <p><strong className="font-semibold">A qué poner ojo:</strong> {t.ojo}</p>}
        </Plegable>
      ))}
    </div>
  )
}
