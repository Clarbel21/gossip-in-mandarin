import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy: the existing Express server (npm start at repo root) serves /api
// (LLM + TTS). When it is not running, the app still works fully on library
// content with browser speech synthesis — the player falls back on its own.
// STATIC=1 builds the server-less version for GitHub Pages (see .github/workflows/pages.yml).
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
})
