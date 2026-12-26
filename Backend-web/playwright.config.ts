import { defineConfig } from '@playwright/test'

// API-only tests — no browser needed, Playwright's `request` fixture hits
// the real Express app directly. `reuseExistingServer` picks up the dev
// server already running during normal work instead of double-starting it.
export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/support/clean.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8080',
    // Tests write straight to the database, so they must not read cached storefront lists.
    extraHTTPHeaders: { 'Cache-Control': 'no-cache' },
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8080/health',
    reuseExistingServer: true,
    timeout: 30_000,
  },
})
