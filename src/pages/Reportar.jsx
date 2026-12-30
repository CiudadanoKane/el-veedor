import { useState } from 'react'
import { PageHeader } from '../components/layout/Layout'
import { Seccion } from '../components/ui/Seccion'

// El envío pasa por Web3Forms, que reenvía el reporte al correo configurado.
// La clave es pública por diseño: solo identifica el formulario y no da acceso
// a nada. Así la dirección de correo no queda expuesta en la página.
const CLAVE_FORMULARIO = import.meta.env.VITE_WEB3FORMS_KEY
const CORREO_RESPALDO = import.meta.env.VITE_CORREO_REPORTES

const TIPOS = [
  'Una cifra parece equivocada',
  'No estoy de acuerdo con la metodología',
  'Un contrato aparece mal clasificado',
  'Algo no funciona en la página',
  'Sugerencia de mejora',
  'Una pregunta',
  'Otro',
]

// Debe reflejar el menú actual (Sidebar.jsx), con los mismos nombres: quien
// reporta busca la sección como la vio. Contratos vencidos y Adiciones son
// pestañas dentro de Alertas; "Qué se contrata", una pestaña de Rankings.
const SECCIONES = [
  'Panorama', 'Investigar', 'Alertas', 'Rankings',
  'Perfil de una entidad', 'Perfil de un contratista', 'Aprende',
  'Errores en SECOP', 'Metodología y límites', 'No aplica',
]

function Campo({ etiqueta, ayuda, children, requerido }) {
  return (
    <label className="block">
      <span className="block text-cuerpo font-semibold text-textPrimary mb-1.5">
        {etiqueta}
        {requerido && <span className="text-danger ml-1">*</span>}
      </span>
      {children}
      {ayuda && <span className="block text-nota text-textSecondary mt-1.5">{ayuda}</span>}
    </label>
  )
}

const estiloCampo =
  'w-full rounded-lg bg-bg px-3 py-2.5 text-cuerpo text-textPrimary ring-1 ring-border ' +
  'focus:ring-2 focus:ring-primary focus:outline-none'
const BOTON =
  'inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-cuerpo font-semibold text-bg ' +
  'hover:bg-primary/90 disabled:opacity-50 disabled:cursor-wait'

export function Reportar() {
  const [estado, setEstado] = useState('inicial') // inicial | enviando | enviado | error
  const [mensajeError, setMensajeError] = useState('')

  async function enviar(e) {
    e.preventDefault()
    setEstado('enviando')
    setMensajeError('')

    const datos = Object.fromEntries(new FormData(e.target).entries())

    // Trampa antispam: los bots rellenan campos ocultos; las personas no.
    if (datos.website) {
      setEstado('enviado')
      return
    }

    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: CLAVE_FORMULARIO,
          subject: `El Veedor — ${datos.tipo}`,
          from_name: 'El Veedor',
          ...datos,
        }),
      })
      const json = await res.json()
      if (json.success) {
        setEstado('enviado')
      } else {
        setEstado('error')
        setMensajeError(json.message || 'El servicio de envío rechazó el reporte.')
      }
    } catch {
      setEstado('error')
      setMensajeError('No se pudo conectar con el servicio de envío.')
    }
  }

  if (estado === 'enviado') {
    return (
      <div>
        <PageHeader
          title="Gracias"
          subtitle="Recibimos tu reporte y lo vamos a revisar."
        />
        <Seccion titulo="Reporte enviado" tono="success" icono="visto" className="mt-4 max-w-2xl sm:mt-0">
          <p className="text-cuerpo leading-relaxed">
            Cada corrección hace la plataforma más confiable. Si dejaste tu correo, te
            escribiremos cuando revisemos el caso.
          </p>
          <button
            onClick={() => setEstado('inicial')}
            className={`${BOTON} mt-5`}
          >
            Enviar otro reporte
          </button>
        </Seccion>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Escríbenos"
        subtitle="Correcciones, sugerencias, preguntas o desacuerdos con la metodología. Es probable que en algo estemos equivocados, y que puedas decírnoslo no es una debilidad de la plataforma: es lo que la hace confiable."
      />

      {!CLAVE_FORMULARIO ? (
        <Seccion titulo="Escríbenos por correo" tono="primary" icono="noticias" className="mt-4 max-w-2xl sm:mt-0">
          <p className="text-cuerpo leading-relaxed">
            El formulario todavía no está configurado.
            {CORREO_RESPALDO && (
              <>
                {' '}Mientras tanto, escríbenos a{' '}
                <a
                  href={`mailto:${CORREO_RESPALDO}`}
                  className="text-primary font-semibold enlace-sutil"
                >
                  {CORREO_RESPALDO}
                </a>
                .
              </>
            )}
          </p>
        </Seccion>
      ) : (
        <Seccion titulo="¿Qué quieres contarnos?" tono="primary" icono="noticias" className="mt-4 max-w-2xl sm:mt-0">
          <form onSubmit={enviar} className="space-y-5">
            {/* Trampa antispam, invisible para las personas */}
            <input
              type="checkbox"
              name="website"
              tabIndex="-1"
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <Campo etiqueta="¿Qué tipo de reporte es?" requerido>
              <select name="tipo" required className={`${estiloCampo} cursor-pointer`}>
                {TIPOS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Campo>

            <Campo etiqueta="¿En qué sección lo viste?">
              <select name="seccion" className={`${estiloCampo} cursor-pointer`}>
                {SECCIONES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Campo>

            <Campo
              etiqueta="Cuéntanos qué observaste"
              requerido
              ayuda="Entre más concreto, mejor: qué viste, qué esperabas ver y por qué crees que está mal."
            >
              <textarea
                name="descripcion"
                required
                rows={6}
                className={`${estiloCampo} resize-y leading-relaxed`}
                placeholder="Describe el problema…"
              />
            </Campo>

            <Campo
              etiqueta="Referencia del contrato"
              ayuda="Opcional. Si el reporte es sobre un contrato puntual, su número o referencia nos ayuda a ubicarlo."
            >
              <input type="text" name="contrato" className={estiloCampo} />
            </Campo>

            <Campo
              etiqueta="Tu correo"
              ayuda="Opcional. Solo si quieres que te respondamos. No lo usamos para nada más."
            >
              <input type="email" name="correo" className={estiloCampo} />
            </Campo>

            {estado === 'error' && (
              <div className="rounded-lg bg-danger/10 p-4 text-cuerpo text-danger">
                No pudimos enviar el reporte. {mensajeError}
                {CORREO_RESPALDO && (
                  <>
                    {' '}Puedes escribirnos directamente a{' '}
                    <a href={`mailto:${CORREO_RESPALDO}`} className="font-semibold underline">
                      {CORREO_RESPALDO}
                    </a>
                    .
                  </>
                )}
              </div>
            )}

            <p className="m-0 rounded-lg bg-warning/10 p-4 text-cuerpo leading-relaxed">
              <b className="font-semibold">El Veedor no recibe denuncias formales.</b> Para eso están la{' '}
              <a href="https://www.contraloria.gov.co" target="_blank" rel="noreferrer" className="font-semibold text-primary enlace-visible">Contraloría</a> y la{' '}
              <a href="https://www.procuraduria.gov.co" target="_blank" rel="noreferrer" className="font-semibold text-primary enlace-visible">Procuraduría</a>.
              No escribas datos que te pongan en riesgo ni datos privados de otras personas.
            </p>

            <div className="pt-1">
              <button
                type="submit"
                disabled={estado === 'enviando'}
                className={BOTON}
              >
                {estado === 'enviando' ? 'Enviando…' : 'Enviar reporte'}
              </button>
            </div>

            <p className="text-nota text-textSecondary leading-relaxed">
              El envío se procesa a través de Web3Forms, un servicio externo que nos
              reenvía el mensaje por correo. No pedimos ningún dato que no necesitemos, y
              el correo es opcional.
            </p>
          </form>
        </Seccion>
      )}
    </div>
  )
}
