import { defineConfig } from '@playwright/test'

// Runs against the real API, which must already be up ("make dev" in the API project).
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 15_000,
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome', // the installed Chrome, so there is no browser to download
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
})
