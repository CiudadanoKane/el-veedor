import { Icon } from './Icon'
import { TONO } from '../../lib/tonos'
import { useEffect, useState } from 'react'
import { nombreCiudad } from '../../lib/nombreLugar'
import { useFilters } from '../../context/FiltersContext'
import { useDepartamentos, useCiudades } from '../../hooks/useGeoOptions'
import { SIN_GEOGRAFIA } from '../../lib/departamentos'
import { useEsMovil } from '../../hooks/useEsMovil'
import { Link } from 'react-router-dom'

const CLAVE_ULTIMO = 'veedor_ultimo_lugar_v1'
const CLAVE_OCULTO = 'veedor_elegir_lugar_oculto_v1'

// Elegir el lugar como PRIMER gesto, no como una instrucción.
//
// La plataforma abre en Colombia entera, y esa es la vista menos útil para un
// ciudadano: lo primero que ve en un teléfono es "$1.776,9 B contratado", una
// cifra nacional en billones con la que no puede hacer nada —ni verificarla, ni
// contársela a un vecino—. Lo que sirve es su municipio, y el sitio ya lo hace
// muy bien: desde la fusión de Panorama con Mi municipio, elegir un lugar
// convierte toda la página en el retrato de ese lugar.
//
// El problema era llegar ahí. La única señal de que se podía era una frase del
// subtítulo: "Elige un departamento o municipio arriba". Cuando la interfaz
// necesita una oración que indique dónde hacer clic, esa oración está haciendo
// el trabajo que debería hacer el control — y el control eran dos desplegables
// de 152 px compitiendo en la barra oscura con el buscador y el botón de
// compartir.
//
// Este bloque no reemplaza esa barra: la barra sigue siendo el sitio donde se
// cambia de ámbito a mitad de camino, desde cualquier sección. Esto es solo la
// puerta de entrada, y por eso desaparece en cuanto hay un lugar elegido.
export function ElegirLugar() {
  const { filters, setFilter, setAmbito } = useFilters()
  const [oculto, setOculto] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_OCULTO) === '1'
    } catch {
      return false
    }
  })
  const [ultimo, setUltimo] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(CLAVE_ULTIMO) || 'null')
    } catch {
      return null
    }
  })

  const hayLugar = !!(filters.department || filters.city)
  // El bloque no se retira al elegir el DEPARTAMENTO, solo al llegar al
  // municipio (o si la persona dice que así está bien). Con la primera versión
  // desaparecía en cuanto se tocaba el primer selector, y el segundo paso
  // —el municipio, que es el que de verdad le interesa a un vecino— quedaba
  // inalcanzable desde aquí: había que ir a buscarlo a la barra de arriba,
  // justo el recorrido que este bloque existe para evitar.
  const faltaMunicipio = !!filters.department && !filters.city

  // Se recuerda el último lugar mirado para poder ofrecerlo de vuelta. NO se
  // aplica solo al entrar: cambiarle el ámbito a alguien sin que lo pida
  // convierte una cifra nacional en municipal sin aviso, que es justo la
  // confusión que la barra de arriba existe para evitar. Se ofrece a un toque y
  // ya.
  useEffect(() => {
    if (!hayLugar) return
    const lugar = { departamento: filters.department, ciudad: filters.city }
    setUltimo(lugar)
    try {
      localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(lugar))
    } catch { /* sin almacenamiento se pierde al cerrar: no es grave */ }
  }, [hayLugar, filters.department, filters.city])

  const departamentos = useDepartamentos()
  const esMovil = useEsMovil()
  const ciudades = useCiudades(filters.department)

  if (oculto) return null
  if (hayLugar && !faltaMunicipio) return null

  const ocultar = () => {
    setOculto(true)
    try {
      localStorage.setItem(CLAVE_OCULTO, '1')
    } catch { /* idem */ }
  }

  const nombreUltimo = nombreCiudad(ultimo?.ciudad, ultimo?.departamento) || ultimo?.departamento

  // Una línea, no una tarjeta. La tarjeta con título, párrafo y dos
  // selectores medía media pantalla del teléfono, y el primer dato del
  // Panorama solo aparecía al bajar o al cerrarla: la invitación tapaba
  // justo lo que invitaba a ver (oct 2026). Ahora es una franja que dice de
  // qué son las cifras y ofrece el cambio a un toque.
  //
  // Nov 2026: la revisión del sitio encontró que en el teléfono la portada son
  // siete pantallas de cifras nacionales sin nada que invite a lo propio. La
  // franja pasa a ser una pregunta con los dos selectores ya a la vista (un
  // toque menos), sin volver a la tarjeta: dos renglones en el teléfono.
  const selectorDepartamento = (
    <select
      aria-label="Departamento"
      value={filters.department}
      onChange={(e) => setFilter('department', e.target.value)}
      disabled={departamentos.isLoading}
      className={CLASE_SELECT}
    >
      <option value="">{departamentos.isLoading ? 'Cargando…' : esMovil ? 'Depto.' : 'Departamento'}</option>
      {/* Fuera "No Definido": es el hueco de un registro sin diligenciar, no
          un departamento. La barra de arriba sí lo ofrece, para quien audita
          el dato en sí. */}
      {(departamentos.data || [])
        .filter((d) => !SIN_GEOGRAFIA.includes(d))
        .map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
    </select>
  )

  const selectorMunicipio = (
    <select
      aria-label="Municipio"
      value={filters.city}
      onChange={(e) => setFilter('city', e.target.value)}
      disabled={!filters.department || ciudades.isLoading}
      className={CLASE_SELECT}
    >
      <option value="">
        {!filters.department
          ? 'Municipio'
          : ciudades.isLoading
            ? 'Cargando…'
            : esMovil ? 'Todo el depto.' : 'Todo el departamento'}
      </option>
      {(ciudades.data || []).map((c) => (
        <option key={c} value={c}>{nombreCiudad(c, filters.department)}</option>
      ))}
    </select>
  )

  return (
    // Laboratorio: con la misma anatomía que los módulos del Panorama, y en UN
    // renglón en pantalla ancha —pregunta, los dos selectores y las salidas—:
    // en dos renglones ocupaba casi un cuarto de pantalla sin dar un dato.
    <section data-tono="primary" data-lugar="" className={`modulo ${TONO.primary.fondo} rounded-xl px-4 py-3 sm:px-5 mb-4`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="modulo-cab flex items-center gap-3 basis-full lg:basis-auto">
          <span className={`h-8 w-8 rounded-full grid place-items-center shrink-0 ${TONO.primary.icono}`} aria-hidden="true">
            <Icon name="lugar" className="h-4 w-4" />
          </span>
          <p className="text-cuerpo leading-snug min-w-0 flex-1">
            {faltaMunicipio
              ? <>Todo es de <strong>{filters.department}</strong>. ¿Bajar a un municipio?</>
              : <strong className="font-bold">¿Cómo contrata tu municipio?</strong>}
          </p>
          <button
            onClick={ocultar}
            aria-label={faltaMunicipio ? 'Así está bien' : 'Ocultar'}
            className="toque shrink-0 text-nota text-textSecondary hover:text-textPrimary lg:hidden"
          >
            {faltaMunicipio ? 'Así está bien' : '×'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex-1 lg:max-w-md">
          {faltaMunicipio ? <div className="col-span-2">{selectorMunicipio}</div> : (
            <>
              {selectorDepartamento}
              {selectorMunicipio}
            </>
          )}
        </div>

        {!faltaMunicipio && nombreUltimo && (
          <button
            onClick={() => setAmbito(ultimo.departamento, ultimo.ciudad)}
            className="toque text-nota font-semibold text-primary enlace-visible"
          >
            Volver a {nombreUltimo}
          </button>
        )}
        {/* El dato del día para quien no tiene un lugar en mente. En el
            teléfono Señales ya está en la barra inferior. */}
        {!faltaMunicipio && (
          <Link to="/senales" className="hidden sm:inline toque text-nota font-semibold text-primary enlace-visible">
            O mira las señales del día →
          </Link>
        )}
        <button
          onClick={ocultar}
          aria-label={faltaMunicipio ? 'Así está bien' : 'Ocultar'}
          className="toque ml-auto shrink-0 text-nota text-textSecondary hover:text-textPrimary hidden lg:inline"
        >
          {faltaMunicipio ? 'Así está bien' : '×'}
        </button>
      </div>
    </section>
  )
}

// py-2 y no el py-0.5 de la barra de arriba: aquí el control se toca con el
// pulgar.
const CLASE_SELECT = `w-full bg-bg border-0 rounded-full pl-3 pr-7 sm:pl-4 py-1.5
  text-cuerpo font-semibold text-textPrimary cursor-pointer
  ring-1 ring-border hover:ring-primary/50 focus:ring-2 focus:ring-primary focus:outline-none
  disabled:opacity-40 disabled:cursor-default`
