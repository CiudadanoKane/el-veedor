import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App from './App.jsx'
import { reintentar } from './lib/errores.js'
import { aplicarTema, seguirAlSistema } from './lib/tema.js'

// El tema ya lo fijó el script en línea de index.html; esto ajusta además el
// color de la barra del navegador y empieza a seguir los cambios del sistema.
aplicarTema()
seguirAlSistema()

// Tras publicar, los archivos de código cambian de nombre, y una pestaña ya
// abierta pide uno que no existe. Se recarga una vez para tomar la versión nueva.
window.addEventListener('vite:preloadError', (e) => {
  const ultima = Number(sessionStorage.getItem('recarga-version')) || 0
  if (Date.now() - ultima < 60_000) return
  sessionStorage.setItem('recarga-version', String(Date.now()))
  e.preventDefault()
  window.location.reload()
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
      retry: reintentar,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
    {/* Vercel Web Analytics: cuenta visitas y páginas, sin cookies. */}
    <Analytics />
  </StrictMode>,
)
