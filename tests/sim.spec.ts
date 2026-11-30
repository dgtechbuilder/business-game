import { expect, test } from '@playwright/test';
import { BIZ, bizDef } from '../src/sim/catalog';
import { addStock, dayCtx, newBiz, runDay, suggestedStock, wholesale, type BizState } from '../src/sim/model';
import { adviceFor } from '../src/sim/advice';

/* The simulation's rules, checked without a browser: a business run well makes money, a careless one loses stars,
   empty shelves sell nothing, and the advice names the problem. */

function play(id: (typeof BIZ)[number]['id'], days: number, each: (b: BizState, day: number) => BizState) {
  const def = bizDef(id);
  let b = newBiz(def, true, 1);
  const profits: number[] = [];
  for (let day = 1; day <= days; day++) {
    b = each(b, day);
    const r = runDay(def, b, dayCtx(42, day));
    b = r.biz;
    profits.push(r.record.profit);
  }
  return { b, profits };
}

const stockUp = (id: (typeof BIZ)[number]['id']) => (b: BizState, day: number) => {
  const def = bizDef(id);
  const ctx = dayCtx(42, day);
  const want = suggestedStock(def, b, ctx);
  for (const p of def.products) if (p.goods && want[p.id] > 0) b = addStock(b, p.id, want[p.id], wholesale(ctx, id, p));
  return b;
};

test('every business makes money over two weeks when it is stocked and fairly priced', () => {
  for (const def of BIZ) {
    const { profits } = play(def.id, 14, stockUp(def.id));
    const total = profits.reduce((a, x) => a + x, 0);
    expect(total, def.name).toBeGreaterThan(0);
  }
});

test('a stall with empty shelves sells nothing and loses money', () => {
  const { b, profits } = play('mboga', 3, x => x);
  expect(profits.every(p => p < 0)).toBe(true);
  expect(b.history.every(r => r.revenue === 0)).toBe(true);
  expect(adviceFor('mboga', b, dayCtx(42, 4)).some(a => a.urgent && a.tab === 'stock')).toBe(true);
});

test('prices far above fair cost stars', () => {
  const dear = play('kibanda', 12, (b, day) => ({ ...stockUp('kibanda')(b, day), prices: Object.fromEntries(bizDef('kibanda').products.map(p => [p.id, Math.round(p.price * 1.5)])) }));
  const fair = play('kibanda', 12, stockUp('kibanda'));
  expect(dear.b.rep).toBeLessThan(fair.b.rep - 0.5);
  expect(adviceFor('kibanda', dear.b, dayCtx(42, 13)).some(a => a.tab === 'prices' && a.tone === 'bad')).toBe(true);
});

test('the five goals: first customers, a profitable day and week, paid back', () => {
  const { b } = play('mboga', 14, stockUp('mboga'));
  expect(b.goals).toEqual(expect.arrayContaining(['first', 'even', 'week', 'payback']));
});

test('the day is the same however often it is computed', () => {
  expect(dayCtx(7, 30)).toEqual(dayCtx(7, 30));
});
