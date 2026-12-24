import { defineConfig, devices } from '@playwright/test';

const PORT = 4319;

/** What every engine has to do: find, play, keep and speak. */
const ENGINES = /(app|library|modes|places|search|choices|security|app-install)\.spec\.ts/;
const own = { launchOptions: {} };

/** Runs against the production build: `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 3 : 8,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 30_000,
  // Several browsers loading the whole catalogue at once are slow on a small machine.
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    launchOptions: {
      // Points to an already installed Chromium when Playwright's own is missing.
      executablePath: process.env.CHROMIUM_PATH,
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    // The other two engines. The planet needs a graphics card that their test builds do not have.
    ...(process.env.ALL_BROWSERS
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'], ...own }, testMatch: ENGINES },
          { name: 'webkit', use: { ...devices['iPhone 15'], ...own }, testMatch: ENGINES },
        ]
      : []),
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    port: PORT,
    reuseExistingServer: false,
  },
});
