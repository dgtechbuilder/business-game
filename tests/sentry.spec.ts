import { expect, test, type Page } from '@playwright/test';

/* Sentry crash reports (src/monitoring): the play-tests never send to Sentry. The test sink ('biz-sentry-test') turns
   reporting on and keeps every report on the page instead, in window.__bizSentry, after the same clean-up as a real
   report. */

type Report = {
  release?: string;
  user?: unknown;
  request?: { url?: string; query_string?: unknown };
  tags?: Record<string, string>;
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: { category?: string }[];
};
const reports = (page: Page) => page.evaluate(() => ((window as unknown as { __bizSentry?: Report[] }).__bizSentry ?? []) as Report[]);

async function boot(page: Page, sink: boolean, query = '') {
  await page.goto('/?dev');
  await page.evaluate(on => {
    window.localStorage.clear();
    if (on) window.localStorage.setItem('biz-sentry-test', '1');
  }, sink);
  await page.goto(`/?dev${query}`);
  await page.waitForFunction(() => !!(window as unknown as { __biz?: unknown }).__biz);
}

test('an error is reported with the version and screen, and nothing about the player', async ({ page }) => {
  await boot(page, true, '&cohort=ABC123#/town');
  const code = '0b5f3c2e-1a2b-4c3d-8e9f-0123456789ab';
  await page.evaluate(c => {
    console.log('a console line that stays on the phone');
    setTimeout(() => {
      throw new Error(`farm broke for ${c}`);
    });
  }, code);

  await expect.poll(async () => (await reports(page)).length, { timeout: 15_000 }).toBeGreaterThan(0);
  const r = (await reports(page))[0];
  expect(r.release).toMatch(/^biashara-town@/);
  expect(r.user).toBeUndefined();
  expect(r.request?.url ?? '').not.toMatch(/[?#]/);
  expect(r.request?.query_string).toBeUndefined();
  expect(r.tags?.online).toBe('yes');
  // the screen's first word only (a new player may be sent to the intro instead)
  expect(r.tags?.screen).toMatch(/^[\w-]+$/);
  const text = JSON.stringify(r);
  expect(text).not.toContain(code);
  expect(text).not.toContain('ABC123');
  expect(r.exception?.values?.[0]?.value).toContain('[code]');
  expect((r.breadcrumbs ?? []).some(b => b.category === 'console')).toBe(false);
});

test('reporting is off in development', async ({ page }) => {
  await boot(page, false);
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error('not reported');
    }),
  );
  await page.waitForTimeout(3000);
  expect(await reports(page)).toEqual([]);
});
