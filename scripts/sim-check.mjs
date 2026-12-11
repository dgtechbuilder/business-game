/* Balance check for the simulation (src/sim): plays every business for 60 days three ways and prints what each
   earns a day, so the catalogue's numbers can be tuned. Run: npm run sim. Prints a table; changes nothing. */
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'biz-sim-'));
const out = join(dir, 'sim.mjs');
await build({ entryPoints: [new URL('../src/sim/index.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const sim = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const { BIZ, newBiz, dayCtx, runDay, suggestedStock, addStock, wholesale, demandOf } = sim;

function play(def, style, seed = 7, days = 60) {
  let b = newBiz(def, true, 1);
  let spent = 0;
  let profit = 0;
  const daily = [];
  for (let day = 1; day <= days; day++) {
    const ctx = dayCtx(seed, day);
    if (style === 'careless') {
      b = { ...b, prices: Object.fromEntries(def.products.map(p => [p.id, Math.round(p.price * 1.35)])) };
    }
    if (style !== 'idle') {
      // staff to match the expected crowd
      const d = demandOf(def, b, ctx);
      if (style === 'good') {
        const need = Math.ceil(d.customers / (d.capacity / Math.max(1, b.staff)));
        b = { ...b, staff: Math.max(1, Math.min(def.staffMax, need)) };
      }
      const want = suggestedStock(def, b, ctx);
      for (const p of def.products) {
        if (!p.goods) continue;
        const n = style === 'careless' ? Math.ceil((want[p.id] + 1) * 2) : want[p.id];
        if (n > 0) {
          const unit = wholesale(ctx, def.id, p, b);
          b = addStock(b, p.id, n, unit);
          spent += n * unit;
        }
      }
    }
    const r = runDay(def, b, ctx);
    b = r.biz;
    profit += r.record.profit;
    daily.push(r.record.profit);
  }
  const last30 = daily.slice(-30).reduce((a, x) => a + x, 0) / 30;
  const payback = (() => {
    let sum = 0;
    for (let i = 0; i < daily.length; i++) {
      sum += daily[i];
      if (sum >= def.open) return i + 1;
    }
    return '-';
  })();
  return { avg: Math.round(profit / days), last30: Math.round(last30), rep: b.rep.toFixed(1), payback, stars: b.goals.length, staff: b.staff };
}

const rows = [];
for (const def of BIZ) {
  const good = play(def, 'good');
  const plain = play(def, 'plain');
  const careless = play(def, 'careless');
  rows.push({ biz: def.short, open: def.open, 'good/day': good.avg, 'good last30': good.last30, 'good rep': good.rep, payback: good.payback, stars: good.stars, staff: good.staff, 'plain/day': plain.avg, 'plain rep': plain.rep, 'careless/day': careless.avg, 'careless rep': careless.rep });
}
console.table(rows);
