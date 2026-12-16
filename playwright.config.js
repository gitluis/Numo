// @ts-check
import { defineConfig, devices } from '@playwright/test';

// Chromium covers Chrome and Edge; WebKit covers Safari.
export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
