import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.VITE_API_PROXY_TARGET || `http://localhost:${process.env.PORT || 5000}`

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/course-covers': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
