/* Shangazi Neema's advice: what went wrong or right yesterday and what today brings, for one business, with the
   page that fixes it. This is how the game teaches: every number that cost the player money gets a plain sentence. */

import { ADS, bizDef, type BizId } from './catalog';
import { FARM_GOODS, WATER_USERS, boostsOf, demandOf, priceOf, type BizState, type DayCtx } from './model';
import { ksh } from '../money';

export type AdviceTab = 'today' | 'stock' | 'prices' | 'team' | 'upgrades' | 'books';

export interface Advice {
  tone: 'good' | 'bad' | 'info';
  text: string;
  /** the tab that helps */
  tab?: AdviceTab;
  /** needs doing before the day is closed */
  urgent?: boolean;
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function adviceFor(id: BizId, b: BizState, ctx: DayCtx): Advice[] {
  const def = bizDef(id);
  const out: Advice[] = [];
  if (!b.open) return out;
  const boosts = boostsOf(def, b);
  const d = demandOf(def, b, ctx);

  // today first: what needs doing before the day is closed
  const goods = def.products.filter(p => p.goods);
  const empty = goods.filter(p => (b.stock[p.id] ?? 0) <= 0);
  if (goods.length && !boosts.manager && empty.length === goods.length) out.push({ tone: 'bad', text: 'The shelves are empty! Buy stock before you close the day, or nobody can buy anything.', tab: 'stock', urgent: true });
  else if (goods.length && !boosts.manager && empty.length) out.push({ tone: 'bad', text: `Out of ${list(empty.map(p => p.name.toLowerCase()))}. Customers who want them will leave.`, tab: 'stock', urgent: true });
  if (b.staff === 0) out.push({ tone: 'bad', text: 'No workers: the business cannot open. Hire someone.', tab: 'team', urgent: true });
  else if (d.customers > d.capacity * 1.15) out.push({ tone: 'bad', text: `Busy day ahead: about ${Math.round(d.customers)} customers, but your team can serve about ${Math.round(d.capacity)}. Hire a worker for today.`, tab: 'team' });
  else if (b.staff > 1 && d.capacity > d.customers * 2.2) out.push({ tone: 'info', text: `Quiet day: about ${Math.round(d.customers)} customers. ${b.staff} workers is more than you need; wages are paid either way.`, tab: 'team' });

  for (const n of ctx.news) {
    if (n.kind === 'order' && n.biz === id) out.push({ tone: 'good', text: 'A big order today: stock up and have enough hands.', tab: 'stock' });
    if (n.kind === 'inspection' && n.biz === id && boosts.quality < 0.3) out.push({ tone: 'bad', text: 'The county inspector visits today. Without training or a hygiene upgrade you will be fined.', tab: 'upgrades', urgent: true });
    if (n.kind === 'thief' && n.biz === id && goods.length && !boosts.security) out.push({ tone: 'bad', text: 'Thieves are about tonight. Keep less stock overnight, or get an askari.', tab: 'upgrades' });
    if (n.kind === 'blackout' && def.needsPower && !boosts.power) out.push({ tone: 'bad', text: 'Power cut today: the team works at half speed. A generator or solar keeps you going.', tab: 'upgrades' });
  }
  // the climate season: a dry spell or a flood, and what pays back against it
  const drought = ctx.spell?.kind === 'drought';
  const floodSoon = ctx.spell?.kind === 'flood' || ctx.news.some(n => n.kind === 'floodWarning');
  const farm = goods.filter(p => FARM_GOODS.has(p.id));
  if (drought && farm.length) {
    const coop = def.upgrades.find(u => u.steady);
    if (boosts.steady) out.push({ tone: 'good', text: 'Dry spell: your farm co-op keeps produce at the usual price while the market is dear.' });
    else out.push({ tone: 'bad', text: `Dry spell: ${list(farm.map(p => p.name.toLowerCase()))} cost more at the market. Buy only what sells${coop ? `, or sign up with the ${coop.name.toLowerCase()}` : ''}.`, tab: coop ? 'upgrades' : 'stock' });
  }
  if (drought && WATER_USERS.has(id) && !boosts.water) {
    const tank = def.upgrades.find(u => u.water);
    out.push({ tone: 'bad', text: `Dry spell: water is rationed and bought by the jerrycan${id === 'carwash' ? ', so you can wash fewer cars' : ''}.${tank ? ` The ${tank.name.toLowerCase()} pays for itself.` : ''}`, tab: tank ? 'upgrades' : undefined });
  }
  if (floodSoon && goods.some(p => (p.spoil ?? 0) > 0) && !boosts.flood) {
    const drain = def.upgrades.find(u => u.flood);
    out.push({ tone: 'bad', text: `Floods ${ctx.spell?.kind === 'flood' ? 'tonight' : 'tomorrow'}: water gets into the stall and spoils stock left overnight. Keep stock low${drain ? `, or build the ${drain.name.toLowerCase()}` : ''}.`, tab: drain ? 'upgrades' : 'stock' });
  }
  if (ctx.weather === 'rain' && ctx.spell?.kind !== 'flood' && def.rain <= 0.85) out.push({ tone: 'info', text: 'Rain today: fewer customers. Keep stock and the team lean.' });
  if (ctx.weather === 'rain' && ctx.spell?.kind !== 'flood' && def.rain >= 1.1) out.push({ tone: 'good', text: 'Rain today: good for you! Expect more customers.' });
  if (ctx.rival?.biz === id) out.push({ tone: 'bad', text: 'A rival opened nearby this week. Good service and fair prices keep your regulars.', tab: 'prices' });

  // yesterday
  const r = b.history[b.history.length - 1];
  if (r) {
    const shortNames = Object.entries(r.short).filter(([, n]) => n > 0).map(([pid]) => def.products.find(p => p.id === pid)!.name.toLowerCase());
    if (shortNames.length) out.push({ tone: 'bad', text: `Yesterday you ran out of ${list(shortNames)}: those sales went to other shops.`, tab: 'stock' });
    if (r.queueLost >= Math.max(2, r.wanted * 0.1)) {
      const cap = def.upgrades.find(u => u.cap && u.cap >= 0.25 && !b.upgrades.includes(u.id));
      out.push({ tone: 'bad', text: `${r.queueLost} customers gave up on the queue yesterday. Hire another worker${cap ? ` or buy the ${cap.name.toLowerCase()}` : ''}.`, tab: cap ? 'upgrades' : 'team' });
    }
    if (r.spoiled > 0 && r.spoiled >= Math.max(200, r.cogs * 0.12)) {
      const keep = def.upgrades.find(u => u.keep && !b.upgrades.includes(u.id));
      out.push({ tone: 'bad', text: `${ksh(r.spoiled)} of stock was lost overnight. Buy closer to what sells${keep ? `, or get the ${keep.name.toLowerCase()}` : ''}.`, tab: keep ? 'upgrades' : 'stock' });
    }
    if (r.profit < 0) {
      const costs = [
        { k: 'wages', v: r.wages, t: 'Wages were the biggest cost: match the team to the crowd.', tab: 'team' as const },
        { k: 'stock', v: r.cogs + r.spoiled, t: 'Stock cost more than it earned: check your prices and what goes off.', tab: 'prices' as const },
        { k: 'overheads', v: r.overheads, t: 'Rent and power are paid every day: you need more customers to cover them.', tab: 'upgrades' as const },
        { k: 'ads', v: r.ads, t: 'Advertising cost more than it brought in.', tab: 'prices' as const },
        { k: 'fine', v: r.fine, t: 'The inspector’s fine took the profit.', tab: 'upgrades' as const },
      ].sort((a, c) => c.v - a.v)[0];
      out.push({ tone: 'bad', text: `Yesterday lost ${ksh(-r.profit)}. ${costs.t}`, tab: costs.tab });
    } else if (r.profit > 0 && out.every(a => a.tone !== 'bad')) out.push({ tone: 'good', text: `Yesterday made ${ksh(r.profit)} profit. Keep it up!`, tab: 'books' });
  }
  for (const p of def.products) {
    if (p.fixed) continue;
    const ratio = priceOf(p, b) / p.price;
    if (ratio >= 1.15) out.push({ tone: 'bad', text: `Customers grumble that ${p.name.toLowerCase()} is ${Math.round((ratio - 1) * 100)}% dearer than the town expects.`, tab: 'prices' });
    else if (ratio <= 0.85) out.push({ tone: 'info', text: `${p.name} is ${Math.round((1 - ratio) * 100)}% cheaper than the town expects: popular, but each sale earns little.`, tab: 'prices' });
  }
  if (b.morale < 0.4) out.push({ tone: 'bad', text: 'The team is unhappy and may quit. Pay a fair wage.', tab: 'team' });
  if (b.rep >= 4) out.push({ tone: 'good', text: 'The town loves this business: word of mouth brings new customers every day.' });
  else if (b.history.length >= 3 && b.rep < 2) out.push({ tone: 'bad', text: 'Your reputation is low: fix the complaints above and customers will come back slowly.', tab: 'today' });
  if (b.ads > 0 && r && r.profit < ADS[b.ads].cost) out.push({ tone: 'info', text: `Advertising costs ${ksh(ADS[b.ads].cost)} a day. Is it paying for itself?`, tab: 'prices' });
  return out;
}

/** Does the business need the player before the day is closed? (the town shows a "!" over it) */
export const needsAttention = (id: BizId, b: BizState, ctx: DayCtx) => adviceFor(id, b, ctx).some(a => a.urgent);
