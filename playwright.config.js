// @ts-check
import { defineConfig, devices } from '@playwright/test';

// Chromium covers Chrome and Edge; WebKit covers Safari.
export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:8000' },
  // The app as `npm run serve` serves it locally, and staging as
  // `npm run serve:staging` serves it, with invented pull requests.
  webServer: [
    {
      command: 'node tools/serve.js',
      url: 'http://localhost:8000',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node tools/serve-staging.js',
      url: 'http://localhost:8001',
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
