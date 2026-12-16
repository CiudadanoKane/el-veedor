import { Methodology } from './Methodology'
import { Icon } from './Icon'
import { TONO } from '../../lib/tonos'
import { useVisto } from '../../hooks/useVisto'

// Sección de primer nivel: el escalón grande de la página.
//
// Existía ya seis veces en línea (Concentración, Mapa, Comparación de
// ciudades, Evolución, Retrato de lugar, Panorama) y cuatro más como helper
// local copiado en Contratista, Entidad, Transparencia y Aprender. Al medirlo
// se veía el costo: cinco paddings inferiores distintos (pb-2, pb-8, pb-8+mb-2,
// pb-9, pb-10) y tres separaciones entre el título y su contenido (mt-4, mt-5,
// mt-7). Una página larga con separaciones que dependen de quién escribió cada
// bloque no tiene ritmo, y sin ritmo el ojo no sabe dónde termina una idea y
// empieza la siguiente.
//
// Aquí ese espaciado se decide UNA vez. Quien escriba una sección nueva no
// elige números: elige qué es cada cosa.
//
// El segundo escalón es `Subseccion` (abajo): regla fina y titular más
// pequeño. La distinción importa porque el desglose que se abre bajo una cifra
// no es un hermano de "Qué conviene mirar" —es su hijo—, y con el mismo
// tratamiento visual de sección competía de igual a igual con ella.
export function Seccion({
  id,
  titulo,
  // Rótulo corto al lado del titular, en versalitas. Hoy lo usa el alcance de
  // fuente ("solo SECOP II"): viaja pegado al título, no en una nota al pie.
  etiqueta,
  intro,
  // Contenido del desplegable "¿Cómo se calcula esto?". Va entre la entrada y
  // el contenido porque es parte de la cabecera, no del cuerpo.
  metodologia,
  // Control alineado a la derecha del titular (un Segmented, normalmente).
  control,
  children,
  className = '',
  // Laboratorio (dic 2026): ver abajo.
  tono,
  icono,
}) {
  const c = tono ? TONO[tono] : null
  const [ref, visto] = useVisto()
  // Laboratorio: con `tono`, la misma anatomía que los módulos de arriba del
  // Panorama (ver Modulo en Dashboard.jsx): ícono pequeño, la pregunta en
  // negrita del tamaño del texto y una línea de entrada.
  if (c) {
    return (
      <section ref={ref} id={id} data-tono={tono} data-entrada="" data-visto={visto ? '' : undefined} className={`modulo ${c.fondo} rounded-xl p-5 sm:p-6 mb-4 ${id ? 'scroll-mt-8' : ''} ${className}`}>
        <div className="modulo-cab flex flex-wrap items-center gap-x-3 gap-y-2">
          {icono && (
            <span className={`h-8 w-8 rounded-full grid place-items-center shrink-0 ${c.icono}`} aria-hidden="true">
              <Icon name={icono} className="h-4 w-4" />
            </span>
          )}
          <h2 className="text-cuerpo font-bold text-textPrimary">{titulo}</h2>
          {etiqueta && <span className="text-nota text-textSecondary">{etiqueta}</span>}
        </div>
        {intro && <p className="text-nota text-textSecondary mt-2 max-w-2xl">{intro}</p>}
        {control && <div className="mt-3">{control}</div>}
        {metodologia && <Methodology>{metodologia}</Methodology>}
        <div className="mt-4">{children}</div>
      </section>
    )
  }
  return (
    <section
      id={id}
      className={`seccion border-t-2 border-textPrimary pt-6 pb-10 ${id ? 'scroll-mt-8' : ''} ${className}`}
    >
      <div className="flex items-start justify-between gap-6 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h2 className="font-display font-extrabold text-titulo-2 tracking-[-0.03em] leading-tight">
              {titulo}
            </h2>
            {etiqueta && (
              <span className="text-nota text-textSecondary/70 font-medium whitespace-nowrap">
                {etiqueta}
              </span>
            )}
          </div>
          {intro && (
            <p className="text-lectura text-textSecondary font-light mt-2 max-w-2xl leading-relaxed">
              {intro}
            </p>
          )}
        </div>
      </div>
      {/* Debajo del texto y a la izquierda, no al extremo derecho del título:
          ahí no se veía en una pantalla ancha (ver FilaControl). */}
      {control && <div className="mt-3">{control}</div>}
      {metodologia && <Methodology>{metodologia}</Methodology>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

// Segundo nivel: subordinado a una Seccion, no hermano de ella.
//
// Regla fina en vez de gruesa y titular un escalón más abajo (titulo-3, y un
// h3 real: también arregla el esquema del documento, que antes anidaba un h2
// dentro de otro h2). Lo usa el panel que se despliega bajo una cifra del
// Panorama.
export function Subseccion({ titulo, intro, metodologia, children }) {
  return (
    <section className="subseccion border-t border-border pt-5 pb-2">
      <h3 className="font-display font-extrabold text-titulo-3 tracking-[-0.02em] leading-tight">
        {titulo}
      </h3>
      {intro && (
        <p className="text-lectura text-textSecondary font-light mt-2 max-w-2xl leading-relaxed">
          {intro}
        </p>
      )}
      {metodologia && <Methodology>{metodologia}</Methodology>}
      <div className="mt-5">{children}</div>
    </section>
  )
}
