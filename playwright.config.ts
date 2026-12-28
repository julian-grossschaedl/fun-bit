import { defineConfig } from '@playwright/test';

// Uses the Chrome that is already installed, and the dev server if one is running.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: true },
});
