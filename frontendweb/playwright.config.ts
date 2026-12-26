import { defineConfig, devices } from '@playwright/test'

// Full browser E2E for frontendweb, modelled on admin-web's playwright.config.ts.
// The backend is not connected yet, so the app is started in mock mode
// (VITE_API_MODE=mock) on its own port — the suite needs nothing but this dev server.
// PW_PORT lets a second run go at the same time as another one.
const PORT = Number(process.env.PW_PORT ?? 5199)

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // Uses the Chrome already installed on the machine, so no browser download is needed.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { VITE_API_MODE: 'mock' },
  },
})
