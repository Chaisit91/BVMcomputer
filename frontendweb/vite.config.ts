import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    define: {
      // A new id every time `npm run dev` starts (empty in production builds). A login saved during
      // an earlier dev run is ignored, so each dev run starts signed out — see src/api/authSession.ts.
      __DEV_RUN_ID__: JSON.stringify(command === 'serve' ? String(Date.now()) : ''),
    },
    server: {
      // Optional: set VITE_API_BASE_URL=/api and VITE_API_PROXY_TARGET=http://localhost:4000
      // to call the backend through the dev server — same origin, so no CORS setup needed.
      proxy: env.VITE_API_PROXY_TARGET
        ? { '/api': { target: env.VITE_API_PROXY_TARGET, changeOrigin: true } }
        : undefined,
    },
  }
})
