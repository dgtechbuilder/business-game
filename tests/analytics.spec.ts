import { expect, test, type Page } from '@playwright/test';

/* The analytics (src/analytics) as a player meets them. The play-tests never send to Mixpanel: the test sink
   ('biz-mp-test') keeps every event on the page instead, in window.__bizMixpanel. */

type Ev = { name: string; props: Record<string, unknown> };
const sent = (page: Page) => page.evaluate(() => (window.__bizMixpanel ?? []) as Ev[]);
const named = async (page: Page, name: string) => (await sent(page)).filter(e => e.name === name);

async function bootTracked(page: Page, query = '') {
  await page.goto('/?dev');
  await page.evaluate(() => {
    window.localStorage.clear();
    window.localStorage.setItem('biz-mp-test', '1');
  });
  await page.goto(`/?dev${query}`);
  await page.waitForFunction(() => !!window.__biz);
}

test('a new player: the visit, the first-day steps and every screen', async ({ page }) => {
  await bootTracked(page, '&utm_source=playtest&utm_campaign=december');

  // the first visit, once, with where the player came from; every event carries the session and the version
  await expect.poll(async () => (await named(page, 'first_visit')).length).toBe(1);
  const fv = (await named(page, 'first_visit'))[0].props;
  expect(fv).toMatchObject({ referrer: 'direct', utm_source: 'playtest', utm_campaign: 'december', device_type: 'desktop' });
  expect(fv.session_id).toBeTruthy();
  expect(fv.game_version).toBeTruthy();
  expect((await named(page, 'session_started')).length).toBeGreaterThan(0);

  // the intro: name the owner, read the story
  await page.getByRole('button', { name: 'Wanjiku' }).click();
  await page.getByRole('button', { name: 'Start ▸' }).click();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await page.getByRole('button', { name: 'Open my stall ▸' }).click();
  await expect(page).toHaveURL(/#\/town$/);
  await expect.poll(async () => (await named(page, 'first_day_step')).map(e => e.props.step_id)).toEqual(['name_owner', 'read_story']);

  // stock the stall: a step, and the screens on the way
  await page.locator('.biz-chip', { hasText: 'Mama Mboga' }).click();
  await page.locator('.page-tab', { hasText: 'Stock' }).click();
  await page.getByRole('button', { name: /Buy suggested/ }).click();
  await expect.poll(async () => (await named(page, 'stock_bought')).length).toBe(1);
  await expect.poll(async () => (await named(page, 'first_day_step')).map(e => e.props.step_id)).toContain('first_stock');
  const screens = (await named(page, 'screen_viewed')).map(e => e.props.screen);
  expect(screens).toEqual(expect.arrayContaining(['welcome', 'story', 'town', 'business_today', 'business_stock']));
  const stockScreen = (await named(page, 'screen_viewed')).find(e => e.props.screen === 'business_stock')!;
  expect(stockScreen.props.business_id).toBe('mboga');

  // close the day: day_closed with the day's numbers
  await page.evaluate(() => window.__biz!.dispatch({ type: 'closeDay' }));
  await expect.poll(async () => (await named(page, 'day_closed')).length).toBe(1);
  expect((await named(page, 'day_closed'))[0].props).toMatchObject({ day: 1, businesses_open: 1 });
});

test('the consent card: asked after a few screens; No thanks stops every event', async ({ page }) => {
  await bootTracked(page);
  await page.evaluate(() => window.__biz!.skipIntro());
  await expect(page).toHaveURL(/#\/town$/);
  const open = (modal: Record<string, unknown>) => page.evaluate(m => window.__biz!.dispatch({ type: 'open', modal: m as never }), modal);
  await expect(page.locator('.mp-consent')).toHaveCount(0);
  for (const m of [{ kind: 'help' }, { kind: 'settings' }, { kind: 'goals', tab: 'businesses' }, { kind: 'goals', tab: 'town' }, { kind: 'wallet', tab: 'cash' }, { kind: 'wallet', tab: 'loan' }, { kind: 'wallet', tab: 'books' }, { kind: 'news' }]) await open(m);
  await expect(page.locator('.mp-consent')).toBeVisible();
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.locator('.mp-consent')).toHaveCount(0);
  const before = (await sent(page)).length;
  expect((await sent(page)).some(e => e.name === '$opt_out')).toBe(true);
  await open({ kind: 'help' });
  await page.evaluate(() => window.__biz!.dispatch({ type: 'closeDay' }));
  await page.waitForTimeout(500);
  expect((await sent(page)).length).toBe(before);
});
