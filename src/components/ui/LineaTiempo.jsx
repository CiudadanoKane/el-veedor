// La vida de un contrato, dibujada en tres finales.
//
// Existe para volver visible una distinción que en texto cuesta: un contrato
// vencido no es un contrato incumplido. Puestas una encima de otra, las tres
// barras muestran que el tercer caso —el más común del país— no dice nada sobre
// la obra, solo sobre el registro: la barra se corta y no se sabe más.
//
// Sin fechas ni escala: no es un contrato concreto, es la forma de cada final.
// En HTML y no en SVG: el dibujo se encogía con la pantalla y en el teléfono sus
// letras quedaban en 5 px.
const TRAMO = {
  pactado: 'bg-primary',
  prorroga: 'bg-warning',
  silencio: 'border-2 border-dashed border-danger/60',
}

const CASOS = [
  {
    titulo: 'Se cumple y se cierra',
    resumen: 'Termina dentro del plazo, se registra el pago y el contrato queda cerrado. Se puede verificar que la plata se convirtió en algo.',
    tramos: [{ ancho: 60, tipo: 'pactado', texto: 'Plazo pactado' }],
    final: '✓ Cerrado',
  },
  {
    titulo: 'Se prorroga',
    resumen: 'El plazo se amplía por acuerdo. No es irregular: basta una licencia que se demora. Pero cuando se repite en todos los contratos de alguien, habla de cómo se planeó.',
    tramos: [
      { ancho: 45, tipo: 'pactado', texto: 'Plazo pactado' },
      { ancho: 28, tipo: 'prorroga', texto: 'Prórroga' },
    ],
    final: '✓ Cerrado',
  },
  {
    titulo: 'Vence y nadie lo cierra',
    resumen: 'El plazo pasa y sigue figurando «en ejecución». No se sabe si la obra se terminó, si quedó a medias o si solo nadie actualizó el registro.',
    tramos: [
      { ancho: 45, tipo: 'pactado', texto: 'Plazo pactado' },
      { ancho: 55, tipo: 'silencio', texto: 'Sin información hasta hoy' },
    ],
  },
]

export function LineaTiempo() {
  return (
    <div className="space-y-6">
      {CASOS.map((c) => (
        <div key={c.titulo}>
          <h3 className="text-cuerpo font-bold text-textPrimary">{c.titulo}</h3>
          <div className="mt-2 flex gap-0.5">
            {c.tramos.map((t) => (
              <div key={t.tipo} className="min-w-0" style={{ width: `${t.ancho}%` }}>
                <div className={`crecer h-3 rounded-full ${TRAMO[t.tipo]}`} aria-hidden="true" />
                <div className="mt-1 text-nota leading-snug text-textSecondary">{t.texto}</div>
              </div>
            ))}
            {c.final && <span className="pl-2 text-nota font-bold leading-3 text-success whitespace-nowrap">{c.final}</span>}
          </div>
          <p className="mt-1.5 max-w-3xl text-cuerpo leading-relaxed text-textSecondary">{c.resumen}</p>
        </div>
      ))}
    </div>
  )
}
