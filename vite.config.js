import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Solo en local: con VITE_PANORAMA_REMOTO=1, /api/panorama se pide al sitio
  // publicado (ver usePanoramaRaw). No afecta la compilación.
  server: {
    proxy: {
      '/api/panorama': { target: 'https://elveedor.co', changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Separa las librerías pesadas: se cachean entre despliegues y la app
        // carga más rápido en conexiones lentas.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
})
