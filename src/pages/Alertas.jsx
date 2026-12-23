import { SeccionConPestanas } from '../components/alertas/SeccionConPestanas'
import { ContratosVencidos } from '../components/alertas/ContratosVencidos'
import { AdicionesTiempo, AdicionesCosto, AdicionesAmbas } from '../components/alertas/Adiciones'
import { Navigate, useSearchParams } from 'react-router-dom'

// Señales sobre la contratación: algo pasó con el contrato.
//
// Contratos vencidos y Adiciones eran pestañas propias del menú, pero son
// alertas igual que las demás.
//
// "Obra paralizada" existió hasta dic 2026: obras vencidas con plata sin
// ejecutar. Se quitó porque no probaba lo que decía (181 de las 272 ya tenían
// ejecutada la mitad o más, y 799 obras terminadas mostraban lo mismo). Las
// obras vencidas se ven en "Contratos vencidos", con el selector de tipo.
//
// "Adición de tiempo excesiva" existió como pestaña aparte (subconjunto de
// "Adiciones de plazo") y se unificó (ago 2026): su selector de nivel
// producía tres listas casi idénticas —umbrales acumulativos, no bandas—, y
// "Adiciones de plazo" ya mostraba el mismo detalle con su color por
// magnitud. Ver usePrevalenciaAdicionTiempo en useAdiciones.js.
// "Plazo y presupuesto" es la INTERSECCIÓN de las dos anteriores, y va justo
// después de ellas para que se lea en ese orden. Es redundante por definición
// —sus contratos están en las dos listas de arriba— pero
// tiene su razón: pedir más tiempo puede ser un imprevisto y pedir más plata
// también, mientras que las dos a la vez son una señal bastante más fuerte, y
// esconderla dentro de otra lista la desaprovecha. Medido antes de añadirla:
// 5,6% de los contratos evaluables del Atlántico.
const ALERTAS = [
  { id: 'vencidos', label: 'Contratos vencidos', Componente: ContratosVencidos },
  { id: 'adiciones', label: 'Adiciones de plazo', Componente: AdicionesTiempo },
  { id: 'adicionescosto', label: 'Adiciones de presupuesto', Componente: AdicionesCosto },
  { id: 'ambas', label: 'Plazo y presupuesto', Componente: AdicionesAmbas },
]

export function Alertas() {
  const [params] = useSearchParams()
  // Los enlaces viejos a "Obra paralizada" llegan a las obras vencidas.
  if (params.get('t') === 'obra') {
    const p = new URLSearchParams(params)
    p.delete('t')
    p.set('tipo', 'Obra')
    p.set('rango', 'todos')
    return <Navigate to={{ pathname: '/alertas', search: `?${p}` }} replace />
  }
  return (
    <SeccionConPestanas
      titulo="Alertas (contratos)"
      subtitulo="Contratos concretos que merecen revisión; cada uno se abre. Quién destaca en el conjunto está en Rankings, y los errores de registro, en Errores en SECOP. La plataforma señala, no acusa."
      // Dos deslindes, no uno. El de Errores ya estaba: separa "se ejecutó
      // mal" de "se registró mal". Faltaba el de Rankings, que es el que de
      // verdad confunde, porque las dos secciones usan la misma tabla y varios
      // temas —prórrogas, adiciones— aparecen en ambas. La diferencia no es de
      // tema sino de unidad: aquí cada fila es UN contrato; allá, un actor.
      items={ALERTAS}
    />
  )
}
