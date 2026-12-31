import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  server: {
    proxy: { '/api/reminder-device': { target: 'https://divanexus.vercel.app', changeOrigin: true } },
  },
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@firebase/')) {
            if (id.includes('/firestore/')) return 'firestore'
            if (id.includes('/auth/')) return 'firebase-auth'
          }
        },
      },
    },
  },
})
