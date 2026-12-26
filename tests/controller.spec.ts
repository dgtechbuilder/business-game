import { expect, test, type Page } from '@playwright/test';

/* Game controllers (public/pad.js, public/pads.js). A pretend controller is given to the page through navigator.getGamepads. */

const PADS = {
  xbox: { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', ok: 0, back: 1 },
  playstation: { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', ok: 0, back: 1 },
  nintendo: { id: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', ok: 1, back: 0 },
};

type Live = { __pad: { buttons: { pressed: boolean; value: number }[]; axes: number[] } };

async function plugIn(page: Page, id: string) {
  await page.addInitScript(id => {
    const pad = { id, index: 0, mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  }, id);
}
const frames = (page: Page, n = 4) => page.evaluate(n => new Promise<void>(r => { const f = (k: number): void => { if (k) requestAnimationFrame(() => f(k - 1)); else r(); }; f(n); }), n);
async function press(page: Page, b: number) {
  for (const on of [true, false]) {
    await page.evaluate(([b, on]) => { (window as unknown as Live).__pad.buttons[b as number] = { pressed: !!on, value: on ? 1 : 0 }; }, [b, on] as const);
    await frames(page);
  }
}
async function push(page: Page, x: number, y: number) {
  for (const [a, b] of [[x, y], [0, 0]]) { await page.evaluate(([a, b]) => { (window as unknown as Live).__pad.axes.splice(0, 2, a, b); }, [a, b]); await frames(page); }
}

for (const [name, pad] of Object.entries(PADS)) {
  test(`a ${name} controller starts the game, opens the menu, moves through it and closes it`, async ({ page }) => {
    await plugIn(page, pad.id);
    await page.goto('./');
    await page.waitForTimeout(800);
    for (let i = 0; i < 30 && !(await page.locator('.town .blabel').count()); i++) {
      if (await page.locator('.pad-keys').count()) { await press(page, pad.ok); await press(page, 9); await push(page, 0, 1); await push(page, 0, 1); }
      else { await press(page, pad.ok); if (i % 2) await push(page, 0, 1); }
      await page.waitForTimeout(150);
    }
    await expect(page.locator('.town .blabel').first()).toBeVisible();
    await press(page, 9);
    const menu = page.locator('[aria-modal="true"]');
    await expect(menu).toBeVisible();
    const at = () => page.evaluate(() => document.querySelector('.pad-focus')?.textContent);
    const first = await at();
    await push(page, 0, 1);
    expect(await at()).not.toBe(first);
    await press(page, pad.back);
    await expect(menu).toHaveCount(0);
  });
}
