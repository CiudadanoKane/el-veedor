import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Modulo, Cifra } from './Tarjetas'

// Una señal del día, con el estilo de las tarjetas del Panorama: tarjeta blanca
// con sombra, la categoría arriba con su ícono, una cifra grande que dice la
// magnitud y la frase con el hecho. Los otros casos van en una lista corta, y
// la aclaración de cómo leerla queda plegada: es importante, pero no es lo
// primero que se lee.
const TONO_MODULO = { danger: 'danger', warning: 'warning', neutral: 'primary' }

export function NotaCard({ categoria, icon, tono = 'neutral', cargando, cifra, objeto, secundarios, contexto, enlace, children }) {
  const [verContexto, setVerContexto] = useState(false)
  const t = TONO_MODULO[tono] || 'primary'

  return (
    <Modulo
      pregunta={categoria}
      icono={icon}
      tono={t}
      pie={!cargando && enlace && (
        <Link to={enlace.to} className="toque inline-block text-cuerpo font-semibold text-primary enlace-sutil">
          {enlace.texto} →
        </Link>
      )}
    >
      {cargando ? (
        <p className="text-textSecondary text-cuerpo animate-pulse">Cargando datos de SECOP…</p>
      ) : (
        <>
          {cifra && <Cifra tono={t}>{cifra}</Cifra>}
          <p className={`text-lectura font-semibold leading-snug text-textPrimary [&_strong]:font-extrabold ${cifra ? 'mt-2' : ''}`}>
            {children}
          </p>
          {/* Qué se contrató: sin esto, la nota de un caso no dice de qué
              contrato habla hasta abrirlo. */}
          {objeto && <p className="text-nota text-textSecondary mt-1.5 italic">«{objeto}»</p>}

          {/* Segundo y tercer caso: si el primero es un error de registro, ver
              los siguientes deja calibrar la magnitud real. */}
          {secundarios && secundarios.length > 0 && (
            <div className="mt-4 pt-3 border-t border-border">
              <span className="text-nota text-textSecondary font-semibold">También</span>
              <ul className="mt-1 space-y-1">
                {secundarios.map((s, i) => (
                  <li key={s.key ?? i} className="text-nota text-textSecondary leading-snug">{s.node}</li>
                ))}
              </ul>
            </div>
          )}

          {contexto && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setVerContexto((v) => !v)}
                aria-expanded={verContexto}
                className="toque text-nota font-semibold text-textSecondary hover:text-primary"
              >
                {verContexto ? 'Ocultar' : 'Cómo leer esta señal'} {verContexto ? '▴' : '▾'}
              </button>
              {verContexto && <p className="text-nota text-textSecondary leading-relaxed mt-1">{contexto}</p>}
            </div>
          )}
        </>
      )}
    </Modulo>
  )
}

