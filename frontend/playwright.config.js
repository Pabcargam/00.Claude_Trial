import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end smoke tests: a real browser against a running app (by default the production stack,
 * docker-compose.prod.yml on :8080). They hit the real backend and the real Open-Meteo, so they run in
 * CI only for PRs into qa/main. Files are named *.e2e.js so Vitest never picks them up.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  fullyParallel: false, // one stack, one database: keep the flows in order
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 }, // real network: Open-Meteo can take a few seconds
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
