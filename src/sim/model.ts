/* The day of a business: who comes, what they buy, what it costs and how the town feels about it afterwards.
   One rule set for every business in the catalogue (sim/catalog.ts); the numbers that make each one different
   live there. Pure functions only: the reducer (src/state.ts), the screens and scripts/sim-check.mjs all use them. */

import { ADS, BIZ, WAGES, bizDef, type BizDef, type BizId, type Product } from './catalog';
import { fuelUpOn, holidayOf, isPayday, newsOf, rivalOn, roll, schoolOpening, spellOf, weatherOf, weekdayOf, type News, type Spell, type Weather } from './calendar';

/* ---------------- the state of one business ---------------- */

export interface Counter {
  /** customers served at the counter by the player today */
  served: number;
  /** of them, served exactly right */
  right: number;
  revenue: number;
  tips: number;
  /** what the goods handed over had cost, or the supplies the services used */
  cost: number;
  /** customers served right first time in a row, up to now (saves made before this had none) */
  streak?: number;
}

export interface DayRecord {
  day: number;
  weather: Weather;
  /** people who came to look */
  footfall: number;
  /** customers who wanted to buy */
  wanted: number;
  /** customers served */
  served: number;
  /** customers who left because the queue was too long */
  queueLost: number;
  revenue: number;
  /** what the goods sold had cost, and the supplies the services used */
  cogs: number;
  /** stock lost overnight (went off, or stolen) */
  spoiled: number;
  wages: number;
  /** rent, power, water and running costs */
  overheads: number;
  ads: number;
  fine: number;
  profit: number;
  satisfaction: number;
  rep: number;
  /** units each product sold, and units wanted but not in stock */
  sold: Record<string, number>;
  short: Record<string, number>;
  /** what happened, in short lines */
  notes: string[];
}

export interface BizState {
  open: boolean;
  openedDay: number;
  /** reputation, 0 to 5 stars */
  rep: number;
  /** the team's morale, 0 to 1 */
  morale: number;
  staff: number;
  wage: 0 | 1 | 2;
  ads: 0 | 1 | 2 | 3;
  prices: Record<string, number>;
  stock: Record<string, number>;
  /** what the stock on hand cost, on average, a unit */
  stockCost: Record<string, number>;
  upgrades: string[];
  counter: Counter;
  history: DayRecord[];
  total: { revenue: number; profit: number; customers: number; days: number };
  goals: GoalId[];
}

export const emptyCounter = (): Counter => ({ served: 0, right: 0, revenue: 0, tips: 0, cost: 0, streak: 0 });

export function newBiz(def: BizDef, open = false, day = 1): BizState {
  return {
    open,
    openedDay: open ? day : 0,
    rep: 2.5,
    morale: 0.7,
    staff: def.staffStart,
    wage: 1,
    ads: 0,
    prices: Object.fromEntries(def.products.map(p => [p.id, p.price])),
    stock: Object.fromEntries(def.products.filter(p => p.goods).map(p => [p.id, 0])),
    stockCost: Object.fromEntries(def.products.filter(p => p.goods).map(p => [p.id, p.cost])),
    upgrades: [],
    counter: emptyCounter(),
    history: [],
    total: { revenue: 0, profit: 0, customers: 0, days: 0 },
    goals: [],
  };
}

/* ---------------- the day's conditions ---------------- */

export interface DayCtx {
  seed: number;
  day: number;
  weather: Weather;
  news: News[];
  payday: boolean;
  holiday: boolean;
  school: boolean;
  fuelUp: boolean;
  rival: { biz: BizId; since: number } | null;
  /** a dry spell or a flood today (the climate season) */
  spell: Spell | null;
  /** the player's businesses open today: neighbours send each other customers */
  open: readonly BizId[];
}

/** The day's conditions. `open`: the businesses open today (the news is about them). */
export function dayCtx(seed: number, day: number, open?: readonly BizId[]): DayCtx {
  return {
    seed,
    day,
    weather: weatherOf(seed, day),
    news: newsOf(seed, day, open),
    payday: isPayday(day),
    holiday: !!holidayOf(day),
    school: schoolOpening(day),
    fuelUp: fuelUpOn(seed, day),
    rival: rivalOn(seed, day, open),
    spell: spellOf(seed, day),
    open: open ?? [],
  };
}

const HOLIDAY: Record<BizId, number> = { mboga: 1.1, kibanda: 0.8, kinyozi: 1.2, carwash: 1.2, kitenge: 1.3, mpesa: 0.9, boda: 1.2, nyama: 1.55, posho: 0.6, duka: 1.2, garage: 0.5, petrol: 1.1 };
const SCHOOL: Partial<Record<BizId, number>> = { kitenge: 1.6, duka: 1.2, mpesa: 1.2, kinyozi: 1.15 };

/* ---------------- good neighbours ---------------- */

/** Who sends customers to whom: a business gets a little more of a crowd for each of these the player has open. */
export const NEIGHBOURS: Record<BizId, BizId[]> = {
  mboga: ['kibanda', 'posho'],
  kibanda: ['boda', 'garage'],
  kinyozi: ['kitenge', 'nyama'],
  carwash: ['petrol', 'nyama'],
  kitenge: ['kinyozi', 'mpesa'],
  mpesa: ['duka', 'boda'],
  boda: ['duka', 'mboga'],
  nyama: ['carwash', 'kinyozi'],
  posho: ['mboga', 'duka'],
  duka: ['mpesa', 'petrol'],
  garage: ['boda', 'petrol'],
  petrol: ['garage', 'carwash'],
};
/** How much more of a crowd each open neighbour brings. */
export const NEIGHBOUR_LIFT = 0.05;
/** The neighbours open today that send customers to this business. */
export const neighboursOf = (id: BizId, open: readonly BizId[]) => NEIGHBOURS[id].filter(n => open.includes(n));

const FUEL_GOODS = new Set(['petrol', 'diesel', 'paraffin']);

/* ---------------- the climate season ---------------- */

/** Produce that comes off the farm: dearer at the market in a dry spell. */
export const FARM_GOODS = new Set(['sukuma', 'tomato', 'banana', 'avocado', 'unga', 'bran']);
/** How much dearer farm produce is in a dry spell (a co-op contract keeps the old price). */
export const DROUGHT_PRODUCE = 1.35;
/** Businesses that use a lot of water: rationed water in a dry spell costs more, unless they have their own. */
export const WATER_USERS = new Set<BizId>(['carwash', 'kibanda', 'kinyozi', 'nyama']);
/** How much more water costs a day in a dry spell, bought by the jerrycan. */
export const DROUGHT_WATER = 1.6;
/** Share of the stock that floodwater spoils overnight in a stall without drainage. */
export const FLOOD_LOSS = 0.25;
/** Who still comes to town in a flood: most people stay home; bodas get through and stalled cars need the garage. */
const FLOOD_CROWD: Partial<Record<BizId, number>> = { boda: 1.25, garage: 1.3, mpesa: 0.85 };
const FLOOD_DEFAULT = 0.6;
/** In the heat of a dry spell: cold drinks sell, and nobody washes a dusty car twice. */
const DROUGHT_CROWD: Partial<Record<BizId, number>> = { duka: 1.08, nyama: 1.05 };
/** How much of a car wash's crowd it can still wash under water rationing, without its own water. */
const CARWASH_RATIONED = 0.6;

const isDrought = (ctx: Pick<DayCtx, 'spell'>) => ctx.spell?.kind === 'drought';
const isFlood = (ctx: Pick<DayCtx, 'spell'>) => ctx.spell?.kind === 'flood';

/** Today's wholesale price of a product: the market moves a little every day (and fuel jumps when prices rise). */
export function wholesale(ctx: DayCtx, id: BizId, p: Product, b?: Pick<BizState, 'upgrades'>) {
  const salt = 200 + BIZ.findIndex(x => x.id === id) * 10 + bizDef(id).products.indexOf(p);
  const move = 0.92 + 0.16 * roll(ctx.seed, ctx.day, salt);
  const fuel = ctx.fuelUp && FUEL_GOODS.has(p.id) ? 1.08 : 1;
  const steady = !!b && boostsOf(bizDef(id), b).steady;
  const dry = isDrought(ctx) && FARM_GOODS.has(p.id) && !steady ? DROUGHT_PRODUCE : 1;
  const v = p.cost * move * fuel * dry;
  return p.cost < 20 ? Math.max(0.5, Math.round(v * 2) / 2) : Math.round(v);
}

/* ---------------- what upgrades add up to ---------------- */

export interface Boosts {
  cap: number;
  quality: number;
  footfall: number;
  keep: number;
  power: boolean;
  security: boolean;
  manager: boolean;
  daily: number;
  solar: boolean;
  water: boolean;
  flood: boolean;
  steady: boolean;
}

export function boostsOf(def: BizDef, b: Pick<BizState, 'upgrades'>): Boosts {
  const out: Boosts = { cap: 0, quality: 0, footfall: 0, keep: 0, power: false, security: false, manager: false, daily: 0, solar: false, water: false, flood: false, steady: false };
  let fresh = 1;
  for (const id of b.upgrades) {
    const u = def.upgrades.find(x => x.id === id);
    if (!u) continue;
    out.cap += u.cap ?? 0;
    out.quality += u.quality ?? 0;
    out.footfall += u.footfall ?? 0;
    if (u.keep) fresh *= 1 - u.keep;
    out.power ||= !!u.power;
    out.security ||= !!u.security;
    out.manager ||= !!u.manager;
    out.solar ||= u.id === 'solar';
    out.water ||= !!u.water;
    out.flood ||= !!u.flood;
    out.steady ||= !!u.steady;
    out.daily += u.daily ?? 0;
  }
  out.keep = 1 - fresh;
  out.quality = Math.min(1.6, out.quality);
  return out;
}

/* ---------------- demand ---------------- */

/** The price a product really sells at: fixed prices and the regulator's cap win over what was typed. */
export function priceOf(p: Product, b: Pick<BizState, 'prices'>) {
  if (p.fixed) return p.price;
  const v = b.prices[p.id] ?? p.price;
  return p.max ? Math.min(v, Math.floor(p.price * p.max)) : v;
}

/** How much a price keeps customers: 1 at the fair price, less above it, a little more below it. */
export const priceFactor = (p: Product, price: number) => Math.max(0.08, Math.min(1.6, Math.pow(p.price / Math.max(1, price), p.elastic)));

export interface Demand {
  footfall: number;
  /** customers who want to buy, at today's prices */
  customers: number;
  /** customers the team can serve today */
  capacity: number;
  /** units of each product wanted (before the queue and the stock) */
  want: Record<string, number>;
  /** what moved today's footfall, for the advisor: label and factor */
  why: { label: string; f: number }[];
  blackout: boolean;
}

/** The day's demand for a business. `noise` is the day's luck (1 for a forecast). */
export function demandOf(def: BizDef, b: BizState, ctx: DayCtx, noise = 1): Demand {
  const boosts = boostsOf(def, b);
  const why: { label: string; f: number }[] = [];
  const f = (label: string, x: number) => {
    if (Math.abs(x - 1) > 0.01) why.push({ label, f: x });
    return x;
  };
  const wd = weekdayOf(ctx.day);
  let foot = def.footfall;
  foot *= f(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][wd], def.week[wd]);
  foot *= f(ctx.weather === 'rain' ? 'Rain' : ctx.weather === 'sunny' ? 'Sunshine' : 'Clouds', ctx.weather === 'rain' ? def.rain : ctx.weather === 'sunny' ? 1.03 : 1);
  if (ctx.payday) foot *= f('Payday', def.id === 'posho' ? 1 : 1.15);
  if (ctx.holiday) foot *= f('Holiday', HOLIDAY[def.id]);
  if (ctx.school && SCHOOL[def.id]) foot *= f('Schools opening', SCHOOL[def.id]!);
  const news = ctx.news;
  if (news.some(n => n.kind === 'strike')) foot *= f('Matatu strike', def.id === 'boda' ? 1.5 : 0.78);
  if (news.some(n => n.kind === 'order' && n.biz === def.id)) foot *= f('Big order', 1.7);
  if (ctx.rival?.biz === def.id) foot *= f('A rival nearby', b.rep >= 4 ? 0.9 : 0.78);
  if (isFlood(ctx)) foot *= f('Floods', FLOOD_CROWD[def.id] ?? FLOOD_DEFAULT);
  if (isDrought(ctx) && DROUGHT_CROWD[def.id]) foot *= f('Dry spell', DROUGHT_CROWD[def.id]!);
  // water rationing: the county limits car washes that buy their water (a tank of its own keeps washing)
  if (isDrought(ctx) && def.id === 'carwash' && !boosts.water) foot *= f('Water rationing', CARWASH_RATIONED);
  foot *= f('Reputation', 0.25 + 0.3 * b.rep);
  foot *= f('Advertising', 1 + ADS[b.ads].lift);
  foot *= f('Upgrades', 1 + boosts.footfall);
  for (const n of neighboursOf(def.id, ctx.open)) foot *= f(`${bizDef(n).short} next door`, 1 + NEIGHBOUR_LIFT);
  foot *= noise;

  const want: Record<string, number> = {};
  let shares = 0;
  let wanting = 0;
  for (const p of def.products) {
    const pf = priceFactor(p, priceOf(p, b));
    want[p.id] = foot * p.share * pf * p.per;
    shares += p.share;
    wanting += p.share * Math.min(1, pf);
  }
  const customers = foot * (wanting / shares);
  const blackout = news.some(n => n.kind === 'blackout');
  const powerCut = blackout ? (def.needsPower && !boosts.power ? 0.45 : 0.95) : 1;
  const moraleF = 0.75 + 0.35 * b.morale;
  const capacity = b.staff * def.perStaff * (1 + boosts.cap) * moraleF * powerCut;
  return { footfall: foot, customers, capacity, want, why, blackout };
}

/** Units of each product the business should have in stock this morning: what today should sell, and a little more. */
export function suggestedStock(def: BizDef, b: BizState, ctx: DayCtx): Record<string, number> {
  const d = demandOf(def, b, ctx);
  const servedShare = Math.min(1, d.capacity / Math.max(1, d.customers));
  const out: Record<string, number> = {};
  for (const p of def.products) {
    if (!p.goods) continue;
    const need = d.want[p.id] * servedShare * 1.1;
    out[p.id] = Math.max(0, Math.ceil(need - (b.stock[p.id] ?? 0)));
  }
  return out;
}

/* ---------------- the day itself ---------------- */

export interface DayResult {
  biz: BizState;
  record: DayRecord;
  /** cash that moves at the close: sales (not those at the counter, already paid) less the day's costs */
  cash: number;
}

const rnd = (n: number) => Math.round(n);

/** Runs one business's day and closes it. */
export function runDay(def: BizDef, b: BizState, ctx: DayCtx): DayResult {
  const boosts = boostsOf(def, b);
  const notes: string[] = [];
  const noise = 0.88 + 0.24 * roll(ctx.seed, ctx.day, 300 + BIZ.indexOf(def));
  const d = demandOf(def, b, ctx, noise);
  // the counter's customers (served by the player or the manager) were part of today's crowd
  const left = Math.max(0, d.customers - b.counter.served);
  const scale = d.customers > 0 ? left / d.customers : 0;
  const servedShare = left > 0 ? Math.min(1, d.capacity / left) : 1;
  const stock = { ...b.stock };
  const sold: Record<string, number> = {};
  const short: Record<string, number> = {};
  let revenue = 0;
  let cogs = 0;
  let wantValue = 0;
  let lostValue = 0;
  for (const p of def.products) {
    const price = priceOf(p, b);
    const want = d.want[p.id] * scale * servedShare;
    let n = Math.floor(want + roll(ctx.seed, ctx.day, 400 + def.products.indexOf(p)));
    if (p.goods) {
      const have = stock[p.id] ?? 0;
      if (n > have) {
        short[p.id] = n - have;
        lostValue += (n - have) * price;
        n = have;
      }
      wantValue += want * price;
      stock[p.id] = have - n;
      cogs += n * (b.stockCost[p.id] ?? p.cost);
    } else {
      const fuel = ctx.fuelUp && def.id === 'boda' ? 1.3 : 1;
      cogs += n * p.cost * fuel;
    }
    sold[p.id] = n;
    revenue += n * price;
  }
  if (b.staff === 0) notes.push('No workers: the doors stayed shut.');

  // a customer who found nothing they wanted on the shelves was not really served
  const fulfil = revenue + lostValue > 0 ? revenue / (revenue + lostValue) : 1;
  const served = rnd(left * servedShare * fulfil);
  const queueLost = rnd(left - left * servedShare);
  const stockShort = wantValue > 0 ? lostValue / wantValue : 0;

  // overnight: what goes off, and what thieves take
  let spoiled = 0;
  const thief = ctx.news.some(n => n.kind === 'thief' && n.biz === def.id);
  for (const p of def.products) {
    if (!p.goods) continue;
    let have = stock[p.id] ?? 0;
    const lost = Math.floor(have * (p.spoil ?? 0) * (1 - boosts.keep));
    have -= lost;
    let stolen = 0;
    if (thief && !boosts.security) stolen = Math.floor(have * 0.3);
    have -= stolen;
    spoiled += (lost + stolen) * (b.stockCost[p.id] ?? p.cost);
    stock[p.id] = have;
  }
  if (thief) notes.push(boosts.security ? 'Thieves came at night, but the askari kept them out.' : 'Thieves broke in at night and took stock.');
  // floodwater in the stall overnight
  if (isFlood(ctx) && def.products.some(p => p.goods && (stock[p.id] ?? 0) > 0)) {
    if (boosts.flood) notes.push('Floodwater ran past: the raised floor kept the stock dry.');
    else {
      let wet = 0;
      for (const p of def.products) {
        if (!p.goods || (p.spoil ?? 0) === 0) continue;
        const n = Math.floor((stock[p.id] ?? 0) * FLOOD_LOSS);
        stock[p.id] = (stock[p.id] ?? 0) - n;
        wet += n * (b.stockCost[p.id] ?? p.cost);
      }
      if (wet > 0) {
        spoiled += wet;
        notes.push('Floodwater got into the stall at night and spoiled stock.');
      }
    }
  }

  // the day's costs
  const wages = rnd(b.staff * def.wage * WAGES[b.wage].mult);
  const thirsty = isDrought(ctx) && WATER_USERS.has(def.id) && !boosts.water;
  const utilities = def.utilities * (boosts.solar ? 0.5 : 1) * (d.blackout && boosts.power && !boosts.solar ? 1.4 : 1) * (thirsty ? DROUGHT_WATER : 1);
  if (thirsty) notes.push('Water was rationed: you bought it by the jerrycan.');
  if (isDrought(ctx) && def.id === 'carwash' && !boosts.water) notes.push('Rationing limited how many cars you could wash.');
  const overheads = rnd(def.rent + utilities + boosts.daily);
  const ads = ADS[b.ads].cost;
  let fine = 0;
  let repShift = 0;
  if (ctx.news.some(n => n.kind === 'inspection' && n.biz === def.id)) {
    if (boosts.quality >= 0.3) {
      notes.push('The county inspector passed you: a clean, well-run business.');
      repShift += 0.15;
    } else {
      fine = Math.max(1500, Math.round(def.open * 0.02 / 100) * 100);
      notes.push(`The county inspector fined you ${fine.toLocaleString('en-US')} for hygiene and permits.`);
      repShift -= 0.2;
    }
  }
  if (d.blackout && def.needsPower) notes.push(boosts.power ? 'Power cut, but your backup kept you working.' : 'Power cut: the team could only work slowly.');

  // how customers felt
  let shareSum = 0;
  let dear = 0;
  let cheap = 0;
  for (const p of def.products) {
    const r = priceOf(p, b) / p.price;
    shareSum += p.share;
    dear += p.share * Math.max(0, r - 1);
    cheap += p.share * Math.max(0, 1 - r);
  }
  const counterBonus = Math.min(0.6, b.counter.right * 0.12 + (boosts.manager ? 0.12 : 0));
  let satisfaction = 2.6 + boosts.quality + counterBonus - (1 - servedShare) * 3 - stockShort * 2.5 - (dear / shareSum) * 3.2 + Math.min(0.4, (cheap / shareSum) * 1.5) + (b.morale - 0.6);
  if (b.staff === 0 || d.customers < 1) satisfaction = b.rep - 0.4;
  satisfaction = Math.max(0, Math.min(5, satisfaction));
  const rep = Math.max(0, Math.min(5, b.rep + (satisfaction - b.rep) * 0.2 + repShift));

  // the team
  const target = [0.3, 0.7, 0.95][b.wage] - (servedShare < 0.8 ? 0.15 : 0) + (b.upgrades.includes('training') ? 0.05 : 0);
  let morale = Math.max(0, Math.min(1, b.morale + (target - b.morale) * 0.3));
  let staff = b.staff;
  if (morale < 0.35 && staff > 1 && roll(ctx.seed, ctx.day, 500 + BIZ.indexOf(def)) < 0.4) {
    staff -= 1;
    morale = Math.min(1, morale + 0.1);
    notes.push('A worker quit over low pay and long hours.');
  }

  const allRevenue = revenue + b.counter.revenue;
  const profit = rnd(allRevenue + b.counter.tips - cogs - b.counter.cost - spoiled - wages - overheads - ads - fine);
  const record: DayRecord = {
    day: ctx.day,
    weather: ctx.weather,
    footfall: rnd(d.footfall),
    wanted: rnd(d.customers),
    served: served + b.counter.served,
    queueLost,
    revenue: rnd(allRevenue),
    cogs: rnd(cogs + b.counter.cost),
    spoiled: rnd(spoiled),
    wages,
    overheads,
    ads,
    fine,
    profit,
    satisfaction: Math.round(satisfaction * 10) / 10,
    rep: Math.round(rep * 100) / 100,
    sold,
    short,
    notes,
  };
  const next: BizState = {
    ...b,
    rep,
    morale,
    staff,
    stock,
    counter: emptyCounter(),
    history: [...b.history, record].slice(-60),
    total: { revenue: b.total.revenue + record.revenue, profit: b.total.profit + profit, customers: b.total.customers + record.served, days: b.total.days + 1 },
  };
  next.goals = goalsOf(def, next);
  return { biz: next, record, cash: rnd(revenue - wages - overheads - ads - fine - (cogs - goodsCogs(def, b, sold))) };
}

/** What the goods sold had cost (already paid when the stock was bought, so not paid again at the close). */
function goodsCogs(def: BizDef, b: BizState, sold: Record<string, number>) {
  let c = 0;
  for (const p of def.products) if (p.goods) c += (sold[p.id] ?? 0) * (b.stockCost[p.id] ?? p.cost);
  return c;
}

/* ---------------- buying stock ---------------- */

/** Adds `n` units bought at `unit` KSh each; the average cost of the stock on hand follows. */
export function addStock(b: BizState, pid: string, n: number, unit: number): BizState {
  const have = b.stock[pid] ?? 0;
  const avg = have + n > 0 ? (have * (b.stockCost[pid] ?? unit) + n * unit) / (have + n) : unit;
  return { ...b, stock: { ...b.stock, [pid]: have + n }, stockCost: { ...b.stockCost, [pid]: Math.round(avg * 10) / 10 } };
}

/* ---------------- goals: five stars a business ---------------- */

export type GoalId = 'first' | 'even' | 'week' | 'loved' | 'payback';
export const GOALS: { id: GoalId; name: string; line: (def: BizDef) => string }[] = [
  { id: 'first', name: 'Open for business', line: () => 'Serve your first customers' },
  { id: 'even', name: 'A profitable day', line: () => 'Close a day with a profit' },
  { id: 'week', name: 'A profitable week', line: () => 'Make a profit over 7 days in a row' },
  { id: 'loved', name: 'Loved by the town', line: () => 'Reach a 4-star reputation' },
  { id: 'payback', name: 'Paid back', line: d => `Earn back what it cost to open (${d.open.toLocaleString('en-US')})` },
];

export function goalsOf(def: BizDef, b: BizState): GoalId[] {
  const got = new Set(b.goals);
  const h = b.history;
  if (b.total.customers > 0) got.add('first');
  if (h.some(r => r.profit > 0)) got.add('even');
  if (h.length >= 7 && h.slice(-7).reduce((a, r) => a + r.profit, 0) > 0) got.add('week');
  if (b.rep >= 4) got.add('loved');
  if (b.total.profit >= def.open) got.add('payback');
  return GOALS.map(g => g.id).filter(id => got.has(id));
}

/** How far a business is to its nearest star, from the real numbers: 0 to 1 and the numbers in words. Goals that are
    simply yes or no (the first customers, a day with a profit) have no distance. */
export interface NextStar {
  goal: GoalId;
  /** 0 to 1, never quite 1: a goal reached is a star */
  value: number;
  /** what the numbers are, for the screen to format */
  have: number;
  need: number;
}
export function nextStar(def: BizDef, b: BizState): NextStar | null {
  if (!b.open) return null;
  const got = new Set(b.goals);
  const out: NextStar[] = [];
  const add = (goal: GoalId, have: number, need: number) => have > 0 && !got.has(goal) && out.push({ goal, have, need, value: Math.min(0.99, have / need) });
  add('loved', b.rep, 4);
  add('payback', b.total.profit, def.open);
  const h = b.history;
  if (h.length < 7 && h.length > 0 && h.reduce((a, r) => a + r.profit, 0) > 0) add('week', h.length, 7);
  return out.sort((a, z) => z.value - a.value)[0] ?? null;
}

/** Stars a business has earned: one a goal. */
export const starsOf = (b: BizState) => (b.open ? b.goals.length : 0);
/** A business is thriving with 3 stars, and a success with all 5. */
export const thriving = (b: BizState) => b.open && b.goals.length >= 3;

/* ---------------- the town ---------------- */

export const STARS_A_LEVEL = 3;
export const townLevel = (stars: number) => 1 + Math.floor(stars / STARS_A_LEVEL);
export const starsForLevel = (level: number) => (level - 1) * STARS_A_LEVEL;

/** The last `n` days of a business's profit, summed. */
export const profitOver = (b: BizState, n: number) => b.history.slice(-n).reduce((a, r) => a + r.profit, 0);
