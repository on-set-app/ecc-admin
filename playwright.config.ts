import { defineConfig } from '@playwright/test';

// Smoke tests against a running dev stack: backend on :3000 (seeded, dev
// admin admin@onset.dev), this app on :3001. Uses the system Chrome so no
// browser download is needed on dev machines.
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.ADMIN_BASE_URL ?? 'http://localhost:3001',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'yarn dev',
    url: 'http://localhost:3001/login',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
