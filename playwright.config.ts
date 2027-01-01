import { defineConfig, devices } from '@playwright/test'

// Os testes E2E correm contra a build de produção (`dist/`) servida em
// http://127.0.0.1:4173, ou contra E2E_BASE_URL (ex.: GitHub Pages).
// A build tem de ser feita com VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
// (npm run build). Os testes são seriais porque partilham o mesmo projeto.
const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 60_000,
      },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
})
