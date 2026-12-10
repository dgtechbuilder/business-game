import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

/* The service worker (public/sw.js) on the built game (npm run build first; skipped without dist/): the whole game is
   kept on the phone on the first visit, so the second visit opens and plays with no signal at all, and Settings says
   it is ready to play offline. */

const DIST = resolve(process.cwd(), 'dist');
const PORT = 4199;
const URL = `http://localhost:${PORT}/`;
let server: PreviewServer | null = null;

test.skip(!existsSync(resolve(DIST, 'sw.js')), 'needs a production build (npm run build)');
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
});
test.afterAll(async () => {
  await server?.close();
});

/** Open the game and wait until the service worker controls it and has kept every built file (the 3D town included). */
async function install(page: Page) {
  const built = existsSync(resolve(DIST, 'assets')) ? readdirSync(resolve(DIST, 'assets')).filter(f => !f.endsWith('.map')).length : 1;
  await page.goto(URL);
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30_000 });
  await page.waitForFunction(
    async n => {
      const files = await caches.open('biz-files');
      const urls = (await files.keys()).map(r => r.url);
      return urls.filter(u => u.includes('/assets/')).length >= n && urls.some(u => /\/assets\/Town-[\w-]+\.js$/.test(u));
    },
    built,
    { timeout: 60_000, polling: 250 },
  );
}

async function intro(page: Page) {
  await page.getByRole('button', { name: 'Wanjiku' }).click();
  await page.getByRole('button', { name: 'Start ▸' }).click();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Open my stall ▸' }).click();
  await expect(page).toHaveURL(/#\/town$/);
}

test('a second visit opens and plays with no signal at all', async ({ page, context }) => {
  await install(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Wanjiku' })).toBeVisible({ timeout: 15_000 });
  // the 3D town (loaded on its own after the intro) comes from the phone too
  await intro(page);
  await expect(page.locator('.biz-chip', { hasText: 'Mama Mboga' })).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
});

test('Settings says the game is ready to play offline', async ({ page }) => {
  await install(page);
  await intro(page);
  await page.goto(`${URL}#/settings`);
  await expect(page.locator('.offline-status')).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  await expect(page.getByText('Ready to play offline')).toBeVisible();
});

test('the manifest makes the game installable to the home screen', async ({ page }) => {
  await page.goto(URL);
  const m = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json());
  expect(m).toMatchObject({ display: 'fullscreen', orientation: 'landscape', start_url: './' });
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
});
