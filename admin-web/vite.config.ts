import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// The project's own files create elements through src/i18n/jsx-runtime.ts, which translates what they show.
function translateInterface(): Plugin {
  const src = path.resolve('src').replace(/\\/g, '/')
  return {
    name: 'translate-interface',
    enforce: 'pre',
    resolveId(source, importer) {
      const from = importer?.replace(/\\/g, '/') ?? ''
      if (/^react\/jsx-(dev-)?runtime$/.test(source) && from.startsWith(src) && !from.includes('/i18n/')) return `${src}/i18n/jsx-runtime.ts`
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [translateInterface(), react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
})

