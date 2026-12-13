/**
 * How the frontend talks to the backend:
 * - "live": always call the backend; failures surface as errors in the UI.
 * - "auto": call the backend, but fall back to the bundled mock data when it
 *   can't be reached at all (not running, CORS, offline). Real HTTP errors
 *   (400/401/404/500 ...) are never masked by mocks.
 * - "mock": never touch the network — handy for UI work without a backend.
 *
 * Defaults to "auto" in dev and "live" in production builds, so a deployed
 * site never silently shows fake data or accepts fake orders.
 */
export type ApiMode = 'mock' | 'auto' | 'live';

function resolveMode(value: string | undefined): ApiMode {
  if (value === 'mock' || value === 'auto' || value === 'live') return value;
  return import.meta.env.DEV ? 'auto' : 'live';
}

export const API_MODE: ApiMode = resolveMode(import.meta.env.VITE_API_MODE);

// Storefront routes live under Backend-web's /api/public. The relative default goes through the
// Vite dev proxy (vite.config.ts) locally; a production build served from another origin sets an
// absolute VITE_API_BASE_URL and adds that origin to Backend-web's CORS_ORIGIN.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/public';

export const API_TIMEOUT_MS = 8000;
