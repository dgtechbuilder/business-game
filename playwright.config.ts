import { defineConfig, devices } from '@playwright/test';

/* Play-tests for the first day and the town, and checks of the business simulation. They run against the dev server,
   where ?dev exposes the game's state (src/dev/hook.ts). Run: npm test (run `npx playwright install chromium` once).
   BIZ_CHROMIUM: a Chromium already on the machine, instead of Playwright's own. */

const PORT = Number(process.env.BIZ_PORT ?? 5199);

export default defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.BIZ_URL ?? `http://localhost:${PORT}/`,
    viewport: { width: 874, height: 402 },
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 874, height: 402 },
        // the 3D town needs WebGL: software rendering on machines without a GPU
        launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(process.env.BIZ_CHROMIUM ? { executablePath: process.env.BIZ_CHROMIUM } : {}) },
      },
    },
  ],
  webServer: process.env.BIZ_URL
    ? undefined
    : {
        command: `npm run dev -- --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
