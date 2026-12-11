import { expect, test } from '@playwright/test';

/* "Share my day" (src/share/shareCard.ts): the day's report as a picture, sent through the phone's own share sheet,
   with a line of text and the game's link; where files can't be shared, the picture downloads instead. */

async function closeFirstDay(page: import('@playwright/test').Page) {
  await page.goto('/?dev');
  await page.evaluate(() => window.localStorage.clear());
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.skipIntro());
  await page.evaluate(() => window.__biz!.dispatch({ type: 'closeDay' }));
  await expect(page.getByRole('button', { name: 'Share my day' })).toBeVisible();
}

test('Share my day opens the share sheet with a square picture, the day in words and the game link', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared?: { name: string; type: string; size: number; w: number; h: number; text: string; url: string }[] };
    w.__shared = [];
    Object.defineProperty(navigator, 'canShare', { value: (d: ShareData) => !!d.files?.length, configurable: true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d: ShareData) => {
        const f = d.files![0];
        const bmp = await createImageBitmap(f);
        w.__shared!.push({ name: f.name, type: f.type, size: f.size, w: bmp.width, h: bmp.height, text: d.text ?? '', url: d.url ?? '' });
      },
    });
  });
  await closeFirstDay(page);
  await page.getByRole('button', { name: 'Share my day' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1);
  const [s] = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number; w: number; h: number; text: string; url: string }[] }).__shared);
  expect(s).toMatchObject({ name: 'biashara-town-day-1.png', type: 'image/png', w: 1080, h: 1080 });
  expect(s.size).toBeGreaterThan(10_000);
  expect(s.text).toMatch(/^Day 1 in .+'s town: /);
  expect(s.text).toContain('Play Biashara Town');
  // the link is the game's own address: no screen, no query, nothing about the player
  expect(s.url).not.toMatch(/[?#]/);
});

test('where files can’t be shared, the picture downloads instead', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }));
  await closeFirstDay(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share my day' }).click();
  expect((await download).suggestedFilename()).toBe('biashara-town-day-1.png');
  await expect(page.getByText('Saved the picture: send it from your photos.')).toBeVisible();
});
