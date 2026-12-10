import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests drive the real system in a browser.
 *
 *   pnpm test:e2e
 *
 * They need the demo data (SEED_DEMO) and the passwords of the demo accounts:
 *   E2E_ADMIN_PASSWORD  password of the síndico (SUPER_ADMIN_PASSWORD)
 *   E2E_DEMO_PASSWORD   password shared by the demo porter and resident (DEMO_PASSWORD)
 * See e2e/README.md. Tests create their own records with unique names, so they can
 * run many times against the same database. Run them on a development database.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.e2e\.ts/,
  // One worker: the tests share one database and the login throttle is per IP.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /mobile\.e2e\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      testMatch: /mobile\.e2e\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm dev:all',
        url: 'http://localhost:3000/login',
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
