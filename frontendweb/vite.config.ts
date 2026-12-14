import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Header the dev proxy adds when Backend-web isn't running, so src/api/apiError.ts can treat the
// reply as "backend unreachable" (mock fallback in auto mode) instead of a real server error.
const PROXY_UNREACHABLE_HEADER = 'x-dev-proxy-unreachable'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Same default as admin-web's proxy: Backend-web runs on :8080 (Backend-web/.env.example).
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080'

  return {
    plugins: [react()],
    optimizeDeps: {
      // three.js is only imported by the lazily loaded 3D build view. Pre-bundle it when the dev
      // server starts; otherwise Vite discovers it on the first "ดูเครื่องแบบ 3D" click and
      // reloads the whole page, which drops the customer's picks.
      include: [
        'three',
        'three/examples/jsm/loaders/GLTFLoader.js',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/environments/RoomEnvironment.js',
      ],
    },
    define: {
      // A new id every time `npm run dev` starts (empty in production builds). A login saved during
      // an earlier dev run is ignored, so each dev run starts signed out — see src/api/authSession.ts.
      __DEV_RUN_ID__: JSON.stringify(command === 'serve' ? String(Date.now()) : ''),
    },
    server: {
      // admin-web owns :5173; the storefront runs next to it on :5174 (listed in Backend-web CORS_ORIGIN).
      port: 5174,
      strictPort: true,
      // `/api/*` goes to Backend-web through the dev server — same origin, so the customer session
      // cookie works without any CORS setup.
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (_error, _req, res) => {
              // `res` is a socket for websocket upgrades; only answer real HTTP responses.
              if (!('writeHead' in res) || res.headersSent) return
              res.writeHead(502, { 'Content-Type': 'application/json', [PROXY_UNREACHABLE_HEADER]: '1' })
              res.end(JSON.stringify({ message: `Backend-web is not reachable at ${proxyTarget}` }))
            })
          },
        },
      },
    },
  }
})
