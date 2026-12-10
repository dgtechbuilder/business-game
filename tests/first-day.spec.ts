import { expect, test, type Page } from '@playwright/test';

/* The first session, as a player plays it: name the owner, read the story, stock the Mama Mboga stall, serve a
   customer at the counter, close the day and read the report and the morning paper. */

const state = (page: Page) => page.evaluate(() => window.__biz!.state());

test('the guided first day', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?dev');
  await page.getByRole('button', { name: 'Wanjiku' }).click();
  await page.getByRole('button', { name: 'Start ▸' }).click();
  await expect(page.getByText('Karibu, Wanjiku!')).toBeVisible();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Open my stall ▸' }).click();
  await expect(page).toHaveURL(/#\/town$/);

  // the town and Shangazi Neema's first hint
  await expect(page.locator('.coach')).toContainText('Mama Mboga');
  await page.locator('.biz-chip', { hasText: 'Mama Mboga' }).click();
  await expect(page).toHaveURL(/#\/business\/mboga\/today$/);
  await page.locator('.page-tab', { hasText: 'Stock' }).click();
  await page.getByRole('button', { name: /Buy suggested/ }).click();
  expect(Object.values((await state(page)).biz.mboga.stock).some(n => n > 0)).toBe(true);

  // serve one customer at the counter
  await page.locator('.page-tab', { hasText: 'Today' }).click();
  await page.getByRole('button', { name: /Serve at the counter/ }).click();
  const order = JSON.parse((await page.locator('.counter-bubble').getAttribute('data-order'))!) as Record<string, number>;
  const names: Record<string, string> = { sukuma: 'Sukuma wiki', tomato: 'Tomatoes', onion: 'Onions', banana: 'Ripe bananas', avocado: 'Avocados' };
  for (const [id, n] of Object.entries(order)) for (let i = 0; i < n; i++) await page.locator('.counter-item', { hasText: names[id] }).click();
  await page.getByRole('button', { name: 'Hand over ✓' }).click();
  await expect.poll(async () => (await state(page)).biz.mboga.counter.right).toBe(1);

  // back to town and close the day
  await page.getByRole('button', { name: 'Back to town' }).first().click();
  await page.getByRole('button', { name: 'Close the day' }).click();
  await expect(page.getByText('Day 1 closed')).toBeVisible();
  const s = await state(page);
  expect(s.day).toBe(2);
  expect(s.report!.lines[0].record.revenue).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Next morning/ }).click();
  await expect(page.getByText('Biashara Daily')).toBeVisible();
  await page.getByRole('button', { name: 'Start the day' }).click();
  await expect(page.locator('.coach')).toContainText('second business');
  expect(errors).toEqual([]);
});

test('borrow from the SACCO and open a second business', async ({ page }) => {
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.skipIntro());
  await expect(page).toHaveURL(/#\/town$/);
  await page.goto('/?dev#/business/kibanda/open');
  await expect(page.getByText('Mama Ntilie Kitchen')).toBeVisible();
  await page.getByRole('button', { name: /Borrow from the SACCO/ }).click();
  await expect(page).toHaveURL(/#\/wallet\/loan$/);
  await page.getByRole('button', { name: /^🏦 Borrow/ }).click();
  await expect.poll(async () => (await state(page)).loan?.principal).toBe(30000);
  await page.goto('/?dev#/business/kibanda/open');
  await page.getByRole('button', { name: /Open for KSh 35,000/ }).click();
  await expect(page).toHaveURL(/#\/business\/kibanda\/today$/);
  expect((await state(page)).biz.kibanda.open).toBe(true);
});
