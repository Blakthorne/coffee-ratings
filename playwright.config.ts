import { defineConfig, devices } from '@playwright/test';

// The built Worker against a throwaway database, in the two phones Dialed is used on:
// an iPhone (WebKit, as Safari) and an Android phone (Chromium, as Chrome).
// E2E_PORT lets the two phones run side by side, each with a server and data of its own.
const PORT = Number(process.env.E2E_PORT ?? 4320);

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 17'] } },
    { name: 'pixel', use: { ...devices['Pixel 9'] } },
  ],
  webServer: {
    command: `sh scripts/e2e-server.sh ${PORT}`,
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
