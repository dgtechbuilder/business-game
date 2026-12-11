import { expect, test } from '@playwright/test';
import { bizDef, type BizId } from '../src/sim/catalog';
import { newsOf, spellOf, weatherOf } from '../src/sim/calendar';
import { DROUGHT_PRODUCE, addStock, boostsOf, dayCtx, newBiz, runDay, suggestedStock, wholesale, type BizState, type DayCtx } from '../src/sim/model';
import { adviceFor } from '../src/sim/advice';
import { climateReady } from '../src/state';

/* The climate season (sim/calendar.ts spellOf, sim/model.ts): dry spells and floods, worked out from the seed, and the
   climate upgrades that pay back against them. No browser. */

const SEED = 7;
/** The first day of the first spell of a kind for a seed. */
function firstSpell(kind: 'drought' | 'flood', seed = SEED) {
  for (let d = 1; d <= 365; d++) {
    const s = spellOf(seed, d);
    if (s?.kind === kind) return s;
  }
  throw new Error(`no ${kind} in a year for seed ${seed}`);
}
const withUpgrade = (id: BizId, uid: string, b = newBiz(bizDef(id), true, 1)): BizState => ({ ...b, upgrades: [...b.upgrades, uid] });
const stocked = (id: BizId, b: BizState, ctx: DayCtx) => {
  const def = bizDef(id);
  const want = suggestedStock(def, b, ctx);
  for (const p of def.products) if (p.goods && want[p.id] > 0) b = addStock(b, p.id, want[p.id], wholesale(ctx, id, p, b));
  return b;
};

test('spells come from the seed and the day: the same whichever day asks, none in the first week, a few a year', () => {
  for (const seed of [1, 7, 42, 123456]) {
    let spells = 0;
    let last = -1;
    for (let d = 1; d <= 365; d++) {
      const s = spellOf(seed, d);
      if (d <= 7) expect(s).toBeNull();
      if (s && s.since !== last) {
        spells++;
        last = s.since;
        // every day of the spell names the same spell
        for (let k = s.since; k <= s.until; k++) expect(spellOf(seed, k)).toEqual(s);
        expect(s.until - s.since).toBeLessThanOrEqual(12);
      }
      if (s?.kind === 'flood') expect(weatherOf(seed, d)).toBe('rain');
      if (s?.kind === 'drought') expect(weatherOf(seed, d)).not.toBe('rain');
    }
    expect(spells).toBeGreaterThanOrEqual(3);
    expect(spells).toBeLessThanOrEqual(20);
  }
});

test('the morning paper names the spell, and warns of a flood the day before', () => {
  const dry = firstSpell('drought');
  expect(newsOf(SEED, dry.since).map(n => n.kind)).toContain('drought');
  const flood = firstSpell('flood');
  expect(newsOf(SEED, flood.since).map(n => n.kind)).toContain('flood');
  expect(newsOf(SEED, flood.since - 1).map(n => n.kind)).toContain('floodWarning');
});

test('a dry spell: produce costs more, unless the stall buys from the farm co-op', () => {
  const dry = firstSpell('drought');
  const ctx = dayCtx(SEED, dry.since);
  const calm = { ...ctx, spell: null };
  const sukuma = bizDef('mboga').products.find(p => p.id === 'sukuma')!;
  const plain = newBiz(bizDef('mboga'), true, 1);
  expect(wholesale(ctx, 'mboga', sukuma, plain)).toBeCloseTo(wholesale(calm, 'mboga', sukuma, plain) * DROUGHT_PRODUCE, 0);
  expect(wholesale(ctx, 'mboga', sukuma, withUpgrade('mboga', 'coop'))).toBe(wholesale(calm, 'mboga', sukuma, plain));
  // airtime and soap don't grow on farms
  const soap = bizDef('duka').products.find(p => p.id === 'soap')!;
  expect(wholesale(ctx, 'duka', soap)).toBe(wholesale(calm, 'duka', soap));
  expect(adviceFor('mboga', stocked('mboga', plain, ctx), ctx).some(a => a.text.includes('Dry spell') && a.tab === 'upgrades')).toBe(true);
});

test('a dry spell: water is rationed for the car wash, unless it has its own tank', () => {
  const dry = firstSpell('drought');
  const ctx = dayCtx(SEED, dry.since);
  const def = bizDef('carwash');
  const plain = newBiz(def, true, 1);
  const tank = withUpgrade('carwash', 'tank');
  const a = runDay(def, plain, ctx);
  const b = runDay(def, tank, ctx);
  expect(a.record.notes.join(' ')).toContain('rationed');
  expect(b.record.notes.join(' ')).not.toContain('rationed');
  expect(b.record.served).toBeGreaterThan(a.record.served);
  expect(b.record.profit).toBeGreaterThan(a.record.profit);
});

test('a flood: water spoils stock in a stall without drainage; the raised floor keeps it dry', () => {
  const flood = firstSpell('flood');
  const ctx = dayCtx(SEED, flood.since);
  const def = bizDef('mboga');
  // a full stall, more than the day will sell, so there is stock left overnight
  let plain = newBiz(def, true, 1);
  for (const p of def.products) plain = addStock(plain, p.id, 200, p.cost);
  const drained = { ...plain, upgrades: ['drainage'] };
  const a = runDay(def, plain, ctx);
  const b = runDay(def, drained, ctx);
  expect(a.record.notes.join(' ')).toContain('Floodwater got into the stall');
  expect(b.record.notes.join(' ')).toContain('raised floor');
  expect(a.record.spoiled).toBeGreaterThan(b.record.spoiled);
  // most of the town stays home, the bodas get through
  expect(runDay(bizDef('boda'), newBiz(bizDef('boda'), true, 1), ctx).record.footfall).toBeGreaterThan(runDay(bizDef('boda'), newBiz(bizDef('boda'), true, 1), { ...ctx, spell: null }).record.footfall);
  expect(a.record.footfall).toBeLessThan(runDay(def, plain, { ...ctx, spell: null }).record.footfall);
  // the day before, Neema says to keep stock low or build drainage
  const eve = dayCtx(SEED, flood.since - 1);
  expect(adviceFor('mboga', plain, eve).some(x => x.text.startsWith('Floods tomorrow'))).toBe(true);
});

test('the climate upgrades: on sale where they help, and they count toward Climate ready', () => {
  for (const [id, uid, flag] of [
    ['mboga', 'coop', 'steady'],
    ['mboga', 'drainage', 'flood'],
    ['kibanda', 'raintank', 'water'],
    ['carwash', 'tank', 'water'],
    ['posho', 'solar', 'solar'],
  ] as const) {
    const def = bizDef(id);
    expect(def.upgrades.map(u => u.id)).toContain(uid);
    const b = withUpgrade(id, uid);
    expect(boostsOf(def, b)[flag]).toBe(true);
    expect(climateReady(id, b)).toBe(true);
  }
  expect(climateReady('mboga', newBiz(bizDef('mboga'), true, 1))).toBe(false);
});

test('over a season with spells, a well-run stall with climate upgrades earns more than one without', () => {
  const def = bizDef('mboga');
  const run = (start: BizState) => {
    let b = start;
    let profit = 0;
    for (let day = 1; day <= 120; day++) {
      const ctx = dayCtx(1, day);
      b = stocked('mboga', b, ctx);
      const r = runDay(def, b, ctx);
      b = r.biz;
      profit += r.record.profit;
    }
    return profit;
  };
  const plain = run(newBiz(def, true, 1));
  const ready = run(withUpgrade('mboga', 'drainage', withUpgrade('mboga', 'coop')));
  // the two upgrades cost 7,000; over 120 days with dry spells and floods they pay that back
  expect(ready - plain).toBeGreaterThan(7000);
});

test('in the game: the paper and the town show a dry spell, and the stall offers the farm co-op', async ({ page }) => {
  const dry = firstSpell('drought');
  await page.goto('/?dev');
  await page.evaluate(() => window.localStorage.clear());
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.skipIntro());
  await page.evaluate(day => window.__biz!.dispatch({ type: 'devSet', patch: { seed: 7, day, newsDay: day - 1 } }), dry.since);
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'news' } }));
  await expect(page.locator('.spell-tag')).toHaveAttribute('data-spell', 'drought');
  await expect(page.getByText('The rains have failed: a dry spell')).toBeVisible();
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'biz', id: 'mboga', tab: 'upgrades' } }));
  await expect(page.locator('.upg', { hasText: 'Drip-irrigated farm co-op' })).toContainText('steady prices in a dry spell');
});
