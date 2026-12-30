import { Link } from 'react-router-dom'
import { PageHeader } from '../components/layout/Layout'

// Cualquier dirección que no es una página: un enlace mal copiado, casi
// siempre. Antes no había ruta para esto y la pantalla quedaba en blanco.
export function NoExiste() {
  return (
    <div className="max-w-xl space-y-5">
      <PageHeader title="Esta página no existe" />
      <p className="text-lectura text-textPrimary leading-relaxed">
        Puede que el enlace esté incompleto o que la página haya cambiado de lugar.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/" className="rounded-full bg-primary px-5 py-2.5 text-cuerpo font-bold text-bg">Ir al Panorama</Link>
        <Link to="/investigar" className="rounded-full border border-primary px-5 py-2.5 text-cuerpo font-bold text-primary">Buscar un contrato</Link>
      </div>
    </div>
  )
}
