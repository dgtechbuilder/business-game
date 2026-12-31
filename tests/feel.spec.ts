import { expect, test } from '@playwright/test';
import { BIZ, BIZ_IDS, bizDef } from '../src/sim/catalog';
import { NEIGHBOURS, NEIGHBOUR_LIFT, dayCtx, demandOf, newBiz, nextStar } from '../src/sim/model';

/* Good neighbours, the nearest star, and the counter's row of three. */

test('open neighbours bring a few more customers, and the reasons say so', () => {
  const def = bizDef('duka');
  const b = newBiz(def, true, 1);
  const alone = demandOf(def, b, dayCtx(42, 6, ['duka']));
  const town = demandOf(def, b, { ...dayCtx(42, 6, ['duka']), open: ['duka', 'mpesa', 'petrol'] });
  expect(town.footfall / alone.footfall).toBeCloseTo((1 + NEIGHBOUR_LIFT) ** 2, 5);
  expect(town.why.filter(w => w.label.includes('next door'))).toHaveLength(2);
  for (const id of BIZ_IDS) expect(NEIGHBOURS[id]).not.toContain(id);
  expect(new Set(Object.values(NEIGHBOURS).flat()).size).toBe(BIZ.length); // everyone helps someone
});

test('the nearest star uses the real numbers and never shows a full bar', () => {
  const def = bizDef('mboga');
  const b = newBiz(def, true, 1);
  expect(nextStar(def, { ...b, rep: 3.6 })).toMatchObject({ goal: 'loved', have: 3.6, need: 4 });
  expect(nextStar(def, { ...b, rep: 2, total: { ...b.total, profit: def.open * 0.999 } })).toMatchObject({ goal: 'payback', value: 0.99 });
  expect(nextStar(def, { ...b, goals: ['first', 'even', 'week', 'loved', 'payback'] })).toBeNull();
  expect(nextStar(def, { ...b, open: false })).toBeNull();
});

test('three right first time in a row is a sure tip, and the report shows the nearest star', async ({ page }) => {
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => {
    const g = window.__biz!;
    g.skipIntro();
    const mboga = g.state().biz.mboga;
    const stock = Object.fromEntries(Object.keys(mboga.stock).map(k => [k, 60]));
    g.dispatch({ type: 'devSet', patch: { guided: true, newsDay: 1, biz: { ...g.state().biz, mboga: { ...mboga, stock } }, modal: { kind: 'serve', id: 'mboga' } } });
  });
  const serve = async () => {
    const order = JSON.parse((await page.locator('.counter-bubble').getAttribute('data-order'))!) as Record<string, number>;
    const names = Object.fromEntries(bizDef('mboga').products.map((p, i) => [p.id, i]));
    for (const [pid, n] of Object.entries(order)) for (let i = 0; i < n; i++) await page.locator('.counter-item').nth(names[pid]).click();
    await page.getByRole('button', { name: /Hand over/ }).click();
  };
  for (let i = 1; i <= 3; i++) {
    await serve();
    await expect(page.locator('.streak i.on')).toHaveCount(i);
    if (i < 3) await expect(page.getByRole('button', { name: /Hand over/ })).toBeDisabled();
    if (i === 3) await expect(page.locator('.counter-bubble')).toContainText('Keep');
    if (i === 3) await page.screenshot({ path: 'test-results/streak.png' });
    await expect(page.locator('.counter-bubble.is-right')).toHaveCount(0, { timeout: 5000 });
  }
  await expect(page.locator('.streak i.on')).toHaveCount(0);
  await page.evaluate(() => window.__biz!.dispatch({ type: 'closeDay' }));
  await expect(page.locator('.next-star')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/next-star.png' });
  await page.evaluate(() => window.__biz!.dispatch({ type: 'home' }));
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'plot', id: 'kibanda' } }));
  await expect(page.getByText('Good neighbours:')).toBeVisible();
  await page.screenshot({ path: 'test-results/plot.png' });
});
