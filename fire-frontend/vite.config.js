import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/monitoreo': 'http://localhost:8000',
      '/auth': 'http://localhost:8000',
      '/sensores':  'http://localhost:8000',
      '/device_iot': 'http://localhost:8000',
      '/soporte': 'http://localhost:8000',
      '/alert':    'http://localhost:8000',
    }
  }
})