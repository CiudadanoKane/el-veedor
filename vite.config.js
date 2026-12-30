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
        // Los trozos de menos de 20 KB se juntan con otros: el Panorama pedía 14
        // archivos de 1 a 5 KB, cada uno con su viaje al servidor.
        experimentalMinChunkSize: 20_000,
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
