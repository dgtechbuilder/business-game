/* The game's state, its rules for every player action, and saving (useReducer + localStorage). The simulation of a
   business day lives in src/sim; this file decides what a tap does to the town. */

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { ADS, BIZ, BIZ_IDS, bizDef, productOf, upgradeOf, type BizId } from './sim/catalog';
import { dateText } from './sim/calendar';
import { addStock, boostsOf, dayCtx, emptyCounter, newBiz, priceOf, runDay, starsOf, suggestedStock, thriving, townLevel, wholesale, type BizState, type DayRecord, type GoalId } from './sim/model';
import { ksh } from './money';
import { detectCountry, isCountry, setCountry, type Country } from './sim/region';
import { getLighting, isLighting, setLighting, type LightingId } from './lighting/looks';
import type { SfxKind } from './sfx';

/* ---------------- screens ---------------- */

export type BizTab = 'today' | 'stock' | 'prices' | 'team' | 'upgrades' | 'books';
export type WalletTab = 'cash' | 'loan' | 'books';
export type GoalsTab = 'businesses' | 'town';

export type Modal =
  | { kind: 'biz'; id: BizId; tab: BizTab }
  | { kind: 'plot'; id: BizId }
  | { kind: 'serve'; id: BizId }
  | { kind: 'menu' }
  | { kind: 'wallet'; tab: WalletTab }
  | { kind: 'goals'; tab: GoalsTab }
  | { kind: 'settings' }
  | { kind: 'news' }
  | { kind: 'report' }
  | { kind: 'help' };

export type Phase = 'create' | 'story' | 'play';

export interface Owner {
  name: string;
  look: number;
}

export interface Loan {
  /** what is still owed, KSh */
  owed: number;
  /** the daily repayment */
  daily: number;
  /** what was borrowed */
  principal: number;
  day: number;
}

export interface Entry {
  day: number;
  text: string;
  amount: number;
  biz?: BizId;
}

export interface ReportLine {
  id: BizId;
  record: DayRecord;
  repBefore: number;
  newGoals: GoalId[];
}

export interface DayReport {
  day: number;
  lines: ReportLine[];
  profit: number;
  loanPaid: number;
  fee: number;
  cashBefore: number;
  cashAfter: number;
  levelBefore: number;
  levelAfter: number;
  newTownGoals: TownGoalId[];
  /** stock the managers bought for the new morning */
  managerBought: number;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  reduceMotion: boolean;
  /** where the town is: the money shown, the holidays and the local names (sim/region.ts) */
  country: Country;
  /** how the 3D town is lit (src/lighting/looks.ts); also kept on its own in localStorage 'biz-lighting' */
  lighting: LightingId;
}

export interface GameState {
  v: 1;
  seed: number;
  day: number;
  cash: number;
  owner: Owner | null;
  phase: Phase;
  biz: Record<BizId, BizState>;
  loan: Loan | null;
  /** loans repaid in full */
  loansRepaid: number;
  ledger: Entry[];
  report: DayReport | null;
  /** the morning paper was read for this day */
  newsDay: number;
  townGoals: TownGoalId[];
  bestDay: number;
  settings: Settings;
  /** the guided first day is finished */
  guided: boolean;
  modal: Modal | null;
  /** where Back from the menu goes */
  under: Modal | null;
  toast: { id: number; text: string } | null;
  sfx: { id: number; kind: SfxKind } | null;
}

export const START_CASH = 20000;
/** customers the player can serve at one business's counter in a day */
export const COUNTER_MAX = 6;
/** every third customer in a row served right first time leaves a tip for certain, and a bigger one */
export const TIP_STREAK = 3;

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, reduceMotion: typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, country: detectCountry(), lighting: getLighting() };

function freshTown(): Record<BizId, BizState> {
  return Object.fromEntries(BIZ.map(d => [d.id, newBiz(d, d.id === 'mboga', 1)])) as Record<BizId, BizState>;
}

export const initialState = (): GameState => ({
  v: 1,
  seed: Math.floor(Math.random() * 1_000_000) + 1,
  day: 1,
  cash: START_CASH,
  owner: null,
  phase: 'create',
  biz: freshTown(),
  loan: null,
  loansRepaid: 0,
  ledger: [{ day: 1, text: 'Shangazi Neema’s gift to start you off', amount: START_CASH }],
  report: null,
  newsDay: 0,
  townGoals: [],
  bestDay: 0,
  settings: DEFAULT_SETTINGS,
  guided: false,
  modal: null,
  under: null,
  toast: null,
  sfx: null,
});

/* ---------------- the town's own goals ---------------- */

export type TownGoalId = 'two' | 'five' | 'loan' | 'lakh' | 'bigday' | 'loved3' | 'climate' | 'thriving' | 'all' | 'million' | 'tycoon';
export const TOWN_GOALS: { id: TownGoalId; emoji: string; name: string; line: string }[] = [
  { id: 'two', emoji: '🏪', name: 'Second business', line: 'Open a second business' },
  { id: 'loan', emoji: '🤝', name: 'Debt free', line: 'Repay a SACCO loan in full' },
  { id: 'five', emoji: '🏘️', name: 'Five on the street', line: 'Have five businesses open' },
  { id: 'lakh', emoji: '💰', get name() { return ksh(100_000); }, get line() { return `Have ${ksh(100_000)} in the bank`; } },
  { id: 'bigday', emoji: '📈', name: 'A big day', get line() { return `Make ${ksh(20_000)} profit in one day`; } },
  { id: 'loved3', emoji: '❤️', name: 'Town favourite', line: 'Three businesses with a 4-star reputation' },
  { id: 'climate', emoji: '🌍', name: 'Climate ready', line: 'Three businesses ready for dry spells or floods: solar, their own water, drainage or a farm co-op' },
  { id: 'thriving', emoji: '🌟', name: 'All thriving', line: 'Four or more businesses open, every one with 3 stars or more' },
  { id: 'all', emoji: '🏙️', name: 'The whole street', line: 'Open all twelve businesses' },
  { id: 'million', emoji: '🏦', name: 'Millionaire', get line() { return `Have ${ksh(1_000_000)} in the bank`; } },
  { id: 'tycoon', emoji: '👑', name: 'Biashara tycoon', line: 'Every business a success: all five stars' },
];

export const openIds = (s: GameState) => BIZ_IDS.filter(id => s.biz[id].open);
/** Today's conditions for this town (weather, news about its businesses, …). */
export const ctxOf = (s: GameState) => dayCtx(s.seed, s.day, openIds(s));
export const totalStars = (s: GameState) => BIZ_IDS.reduce((a, id) => a + starsOf(s.biz[id]), 0);
export const levelOf = (s: GameState) => townLevel(totalStars(s));

/** A business ready for the climate season: solar, its own water, drainage or a farm co-op. */
export const climateReady = (id: BizId, b: BizState) => {
  const x = boostsOf(bizDef(id), b);
  return x.solar || x.water || x.flood || x.steady;
};

function townGoalsOf(s: GameState): TownGoalId[] {
  const got = new Set(s.townGoals);
  const open = openIds(s);
  if (open.length >= 2) got.add('two');
  if (open.length >= 5) got.add('five');
  if (open.length >= BIZ.length) got.add('all');
  if (s.loansRepaid > 0) got.add('loan');
  if (s.cash >= 100_000) got.add('lakh');
  if (s.cash >= 1_000_000) got.add('million');
  if (s.bestDay >= 20_000) got.add('bigday');
  if (open.filter(id => s.biz[id].rep >= 4).length >= 3) got.add('loved3');
  if (open.filter(id => climateReady(id, s.biz[id])).length >= 3) got.add('climate');
  if (open.length >= 4 && open.every(id => thriving(s.biz[id]))) got.add('thriving');
  if (open.length >= BIZ.length && open.every(id => s.biz[id].goals.length >= 5)) got.add('tycoon');
  return TOWN_GOALS.map(g => g.id).filter(id => got.has(id));
}

/* ---------------- money ---------------- */

/** The SACCO lends up to this: a base, plus a share of what the open businesses cost. */
export function loanLimit(s: GameState) {
  const assets = openIds(s).reduce((a, id) => a + bizDef(id).open, 0);
  return Math.round((50_000 + assets * 0.4) / 1000) * 1000;
}
export const LOAN_RATE = 0.1;
export const LOAN_DAYS = 20;
/** a negative balance (an overdraft) costs this much a day */
export const OVERDRAFT_FEE = 0.02;

const entry = (s: GameState, text: string, amount: number, biz?: BizId): Entry[] => [...s.ledger, { day: s.day, text, amount, biz }].slice(-160);

/* ---------------- actions ---------------- */

export type Action =
  | { type: 'create'; name: string; look: number }
  | { type: 'storyDone' }
  | { type: 'open'; modal: Modal }
  | { type: 'close' }
  | { type: 'menu' }
  | { type: 'home' }
  | { type: 'route'; path: string }
  | { type: 'openBiz'; id: BizId }
  | { type: 'buyStock'; id: BizId; pid: string; n: number }
  | { type: 'buySuggested'; id: BizId }
  | { type: 'setPrice'; id: BizId; pid: string; price: number }
  | { type: 'fairPrices'; id: BizId }
  | { type: 'setStaff'; id: BizId; staff: number }
  | { type: 'setWage'; id: BizId; wage: 0 | 1 | 2 }
  | { type: 'setAds'; id: BizId; ads: 0 | 1 | 2 | 3 }
  | { type: 'buyUpgrade'; id: BizId; uid: string }
  | { type: 'serve'; id: BizId; items: Record<string, number>; right: boolean; tip: number }
  | { type: 'closeDay' }
  | { type: 'reportDone' }
  | { type: 'newsDone' }
  | { type: 'takeLoan'; amount: number }
  | { type: 'repayLoan' }
  | { type: 'setting'; key: Exclude<keyof Settings, 'country' | 'lighting'>; value: boolean }
  | { type: 'lighting'; look: LightingId }
  | { type: 'country'; country: Country }
  | { type: 'rename'; name: string; look: number }
  | { type: 'toast'; text: string }
  | { type: 'reset' }
  /** play-tests only (src/dev/hook.ts): jump to a state */
  | { type: 'devSet'; patch: Partial<GameState> };

let seq = 0;
const toast = (text: string) => ({ id: ++seq, text });
const sfx = (kind: SfxKind) => ({ id: ++seq, kind });

const setBiz = (s: GameState, id: BizId, b: BizState): GameState => ({ ...s, biz: { ...s.biz, [id]: b } });

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'create':
      return { ...s, owner: { name: a.name.trim() || 'Amani', look: a.look }, phase: 'story' };
    case 'storyDone':
      return { ...s, phase: 'play', modal: null, newsDay: 0 };
    case 'rename':
      return { ...s, owner: { name: a.name.trim() || s.owner?.name || 'Amani', look: a.look } };
    case 'open':
      return { ...s, modal: a.modal, under: a.modal.kind === 'menu' ? s.modal : null };
    case 'menu':
      return { ...s, modal: { kind: 'menu' }, under: s.modal?.kind === 'menu' ? s.under : s.modal };
    case 'close':
      if (s.modal?.kind === 'menu') return { ...s, modal: s.under, under: null };
      if (s.modal?.kind === 'serve') return { ...s, modal: { kind: 'biz', id: s.modal.id, tab: 'today' } };
      if (s.modal?.kind === 'report') return reducer(s, { type: 'reportDone' });
      if (s.modal?.kind === 'news') return reducer(s, { type: 'newsDone' });
      return { ...s, modal: null, under: null };
    case 'home':
      if (s.modal?.kind === 'report') return reducer(reducer(s, { type: 'reportDone' }), { type: 'newsDone' });
      return { ...s, modal: null, under: null };
    case 'route':
      return routeTo(s, a.path);
    case 'toast':
      return { ...s, toast: toast(a.text) };
    case 'setting':
      return { ...s, settings: { ...s.settings, [a.key]: a.value } };
    case 'country':
      if (!isCountry(a.country)) return s;
      setCountry(a.country);
      return { ...s, settings: { ...s.settings, country: a.country } };
    case 'lighting':
      if (!isLighting(a.look)) return s;
      return { ...s, settings: { ...s.settings, lighting: setLighting(a.look) } };
    case 'reset':
      return { ...initialState(), settings: s.settings };
    case 'devSet':
      return import.meta.env.DEV ? { ...s, ...a.patch } : s;
    default:
      return play(s, a);
  }
}

function play(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'openBiz': {
      const def = bizDef(a.id);
      if (s.biz[a.id].open) return s;
      if (levelOf(s) < def.level) return { ...s, toast: toast(`Reach town level ${def.level} to open the ${def.short.toLowerCase()}.`) };
      if (s.cash < def.open) return { ...s, toast: toast(`You need ${ksh(def.open)} to open it. A SACCO loan can help: Menu › Wallet.`) };
      const next: GameState = {
        ...setBiz(s, a.id, newBiz(def, true, s.day)),
        cash: s.cash - def.open,
        ledger: entry(s, `Opened ${def.name}`, -def.open, a.id),
        modal: { kind: 'biz', id: a.id, tab: 'today' },
        toast: toast(`${def.name} is open! Stock it, price it and serve your first customers.`),
        sfx: sfx('flow'),
      };
      return { ...next, townGoals: townGoalsOf(next) };
    }
    case 'buyStock': {
      const def = bizDef(a.id);
      const p = productOf(a.id, a.pid);
      const b = s.biz[a.id];
      if (!p.goods || a.n <= 0) return s;
      const unit = wholesale(ctxOf(s), a.id, p, b);
      const n = Math.min(a.n, Math.floor(s.cash / unit));
      if (n <= 0) return { ...s, toast: toast('Not enough cash to buy stock.') };
      const cost = Math.round(n * unit);
      return { ...setBiz(s, a.id, addStock(b, p.id, n, unit)), cash: s.cash - cost, ledger: entry(s, `${def.short}: ${n} ${p.name.toLowerCase()}`, -cost, a.id), sfx: sfx('coin') };
    }
    case 'buySuggested': {
      const def = bizDef(a.id);
      const ctx = ctxOf(s);
      const want = suggestedStock(def, s.biz[a.id], ctx);
      let b = s.biz[a.id];
      let cash = s.cash;
      let spent = 0;
      let short = false;
      for (const p of def.products) {
        const n0 = want[p.id] ?? 0;
        if (!p.goods || n0 <= 0) continue;
        const unit = wholesale(ctx, a.id, p, b);
        const n = Math.min(n0, Math.floor(cash / unit));
        if (n < n0) short = true;
        if (n <= 0) continue;
        b = addStock(b, p.id, n, unit);
        cash -= Math.round(n * unit);
        spent += Math.round(n * unit);
      }
      if (!spent) return { ...s, toast: toast(short ? 'Not enough cash to buy stock.' : 'You already have enough stock for today.') };
      return { ...setBiz(s, a.id, b), cash, ledger: entry(s, `${def.short}: stock for today`, -spent, a.id), sfx: sfx('coin'), toast: toast(short ? `Bought what ${ksh(spent)} could buy: cash ran short.` : `Stocked up for today: ${ksh(spent)}.`) };
    }
    case 'setPrice': {
      const p = productOf(a.id, a.pid);
      if (p.fixed) return s;
      let price = Math.max(1, Math.round(a.price));
      if (p.max) price = Math.min(price, Math.floor(p.price * p.max));
      const b = s.biz[a.id];
      return setBiz(s, a.id, { ...b, prices: { ...b.prices, [a.pid]: price } });
    }
    case 'fairPrices': {
      const b = s.biz[a.id];
      return setBiz(s, a.id, { ...b, prices: Object.fromEntries(bizDef(a.id).products.map(p => [p.id, p.price])) });
    }
    case 'setStaff': {
      const def = bizDef(a.id);
      const b = s.biz[a.id];
      const staff = Math.max(0, Math.min(def.staffMax, a.staff));
      // letting someone go hurts the rest of the team's morale a little
      const morale = staff < b.staff ? Math.max(0, b.morale - 0.05) : b.morale;
      return setBiz(s, a.id, { ...b, staff, morale });
    }
    case 'setWage':
      return setBiz(s, a.id, { ...s.biz[a.id], wage: a.wage });
    case 'setAds':
      return setBiz(s, a.id, { ...s.biz[a.id], ads: a.ads });
    case 'buyUpgrade': {
      const u = upgradeOf(a.id, a.uid);
      const b = s.biz[a.id];
      if (!u || b.upgrades.includes(u.id)) return s;
      if (s.cash < u.cost) return { ...s, toast: toast(`You need ${ksh(u.cost)} for the ${u.name.toLowerCase()}.`) };
      return { ...setBiz(s, a.id, { ...b, upgrades: [...b.upgrades, u.id] }), cash: s.cash - u.cost, ledger: entry(s, `${bizDef(a.id).short}: ${u.name}`, -u.cost, a.id), sfx: sfx('flow'), toast: toast(`${u.emoji} ${u.name}: ${u.does.toLowerCase()}.`) };
    }
    case 'serve': {
      const def = bizDef(a.id);
      let b = s.biz[a.id];
      if (b.counter.served >= COUNTER_MAX) return s;
      let revenue = 0;
      let cost = 0;
      const stock = { ...b.stock };
      for (const [pid, n] of Object.entries(a.items)) {
        const p = productOf(a.id, pid);
        if (p.goods) {
          const give = Math.min(n, stock[pid] ?? 0);
          stock[pid] = (stock[pid] ?? 0) - give;
          revenue += give * priceOf(p, b);
          cost += give * (b.stockCost[pid] ?? p.cost);
        } else {
          revenue += n * priceOf(p, b);
          cost += n * p.cost;
        }
      }
      b = { ...b, stock, counter: { served: b.counter.served + 1, right: b.counter.right + (a.right ? 1 : 0), revenue: b.counter.revenue + revenue, tips: b.counter.tips + a.tip, cost: b.counter.cost + cost, streak: a.right ? (b.counter.streak ?? 0) + 1 : 0 } };
      return { ...setBiz(s, a.id, b), cash: s.cash + revenue + a.tip, ledger: entry(s, `${def.short}: served a customer${a.tip ? ' (with a tip)' : ''}`, revenue + a.tip, a.id), sfx: sfx('coin') };
    }
    case 'closeDay':
      return closeDay(s);
    case 'reportDone':
      return { ...s, report: s.report, modal: { kind: 'news' } };
    case 'newsDone':
      return { ...s, newsDay: s.day, modal: null };
    case 'takeLoan': {
      if (s.loan) return { ...s, toast: toast('Repay the SACCO loan you have before taking another.') };
      const amount = Math.max(0, Math.min(loanLimit(s), Math.round(a.amount / 1000) * 1000));
      if (!amount) return s;
      const owed = Math.round(amount * (1 + LOAN_RATE));
      return { ...s, cash: s.cash + amount, loan: { owed, daily: Math.ceil(owed / LOAN_DAYS), principal: amount, day: s.day }, ledger: entry(s, 'SACCO loan', amount), sfx: sfx('coin'), toast: toast(`Borrowed ${ksh(amount)}. You repay ${ksh(Math.ceil(owed / LOAN_DAYS))} a day for ${LOAN_DAYS} days.`) };
    }
    case 'repayLoan': {
      if (!s.loan) return s;
      if (s.cash < s.loan.owed) return { ...s, toast: toast(`You need ${ksh(s.loan.owed)} to repay it all.`) };
      const next = { ...s, cash: s.cash - s.loan.owed, loan: null, loansRepaid: s.loansRepaid + 1, ledger: entry(s, 'SACCO loan repaid', -s.loan.owed), sfx: sfx('flow'), toast: toast('Loan repaid. The SACCO will lend to you again any time.') };
      return { ...next, townGoals: townGoalsOf(next) };
    }
    default:
      return s;
  }
}

/** Closes the day for every open business, pays the loan and moves to tomorrow. */
function closeDay(s: GameState): GameState {
  const ctx = ctxOf(s);
  const levelBefore = levelOf(s);
  let cash = s.cash;
  let ledger = s.ledger;
  const biz = { ...s.biz };
  const lines: ReportLine[] = [];
  let profit = 0;
  for (const id of BIZ_IDS) {
    const b = s.biz[id];
    if (!b.open) continue;
    const r = runDay(bizDef(id), b, ctx);
    biz[id] = r.biz;
    cash += r.cash;
    profit += r.record.profit;
    lines.push({ id, record: r.record, repBefore: b.rep, newGoals: r.biz.goals.filter(g => !b.goals.includes(g)) });
    ledger = [...ledger, { day: s.day, text: `${bizDef(id).short}: the day’s takings less costs`, amount: r.cash, biz: id }];
  }
  let loan = s.loan;
  let loanPaid = 0;
  let loansRepaid = s.loansRepaid;
  if (loan) {
    loanPaid = Math.min(loan.owed, loan.daily);
    cash -= loanPaid;
    ledger = [...ledger, { day: s.day, text: 'SACCO loan repayment', amount: -loanPaid }];
    loan = loan.owed - loanPaid > 0 ? { ...loan, owed: loan.owed - loanPaid } : null;
    if (!loan) loansRepaid += 1;
  }
  let fee = 0;
  if (cash < 0) {
    fee = Math.ceil(-cash * OVERDRAFT_FEE);
    cash -= fee;
    ledger = [...ledger, { day: s.day, text: 'Overdraft fee', amount: -fee }];
  }
  const day = s.day + 1;
  let next: GameState = { ...s, day, cash, biz, loan, loansRepaid, ledger: ledger.slice(-160), bestDay: Math.max(s.bestDay, profit) };

  // managers stock up for the new morning
  let managerBought = 0;
  for (const id of BIZ_IDS) {
    const b = next.biz[id];
    if (!b.open || !b.upgrades.includes('manager')) continue;
    const before = next.cash;
    next = play(next, { type: 'buySuggested', id });
    managerBought += before - next.cash;
  }
  next.biz = Object.fromEntries(BIZ_IDS.map(id => [id, { ...next.biz[id], counter: emptyCounter() }])) as Record<BizId, BizState>;
  const townGoals = townGoalsOf(next);
  const report: DayReport = {
    day: s.day,
    lines,
    profit,
    loanPaid,
    fee,
    cashBefore: s.cash,
    cashAfter: next.cash,
    levelBefore,
    levelAfter: levelOf(next),
    newTownGoals: townGoals.filter(g => !s.townGoals.includes(g)),
    managerBought,
  };
  return { ...next, townGoals, report, guided: true, modal: { kind: 'report' }, under: null, toast: null, sfx: sfx('flow') };
}

/* ---------------- page addresses ---------------- */

const TABS: BizTab[] = ['today', 'stock', 'prices', 'team', 'upgrades', 'books'];
const WALLET_TABS: WalletTab[] = ['cash', 'loan', 'books'];
const GOALS_TABS: GoalsTab[] = ['businesses', 'town'];

/** The address of the screen on show, e.g. /business/kinyozi/team. */
export function pathOf(s: GameState): string {
  if (s.phase === 'create') return '/welcome';
  if (s.phase === 'story') return '/story';
  const m = s.modal;
  if (!m) return '/town';
  switch (m.kind) {
    case 'biz':
      return `/business/${m.id}/${m.tab}`;
    case 'plot':
      return `/business/${m.id}/open`;
    case 'serve':
      return `/business/${m.id}/counter`;
    case 'wallet':
      return `/wallet/${m.tab}`;
    case 'goals':
      return `/goals/${m.tab}`;
    default:
      return `/${m.kind}`;
  }
}

/** The screen at an address, if the player may go there now. */
export function routeTo(s: GameState, path: string): GameState {
  const parts = path.replace(/^#?\/?/, '').split('/').filter(Boolean);
  if (s.phase !== 'play') return s;
  const [a, b, c] = parts;
  const go = (modal: Modal | null) => ({ ...s, modal, under: null });
  if (!a || a === 'town') return go(null);
  if (a === 'business' && b && (BIZ_IDS as string[]).includes(b)) {
    const id = b as BizId;
    if (!s.biz[id].open) return go({ kind: 'plot', id });
    if (c === 'counter') return go({ kind: 'serve', id });
    return go({ kind: 'biz', id, tab: (TABS as string[]).includes(c) ? (c as BizTab) : 'today' });
  }
  if (a === 'wallet') return go({ kind: 'wallet', tab: (WALLET_TABS as string[]).includes(b) ? (b as WalletTab) : 'cash' });
  if (a === 'goals') return go({ kind: 'goals', tab: (GOALS_TABS as string[]).includes(b) ? (b as GoalsTab) : 'businesses' });
  if (a === 'menu' || a === 'settings' || a === 'help') return go({ kind: a });
  if (a === 'news') return go({ kind: 'news' });
  if (a === 'report' && s.report) return go({ kind: 'report' });
  return s;
}

/* ---------------- saving ---------------- */

const SAVE_KEY = 'business-game:v1';
const TRANSIENT: (keyof GameState)[] = ['toast', 'sfx', 'under'];

function load(): GameState {
  const saved = loadSaved();
  setCountry(saved.settings.country);
  const s = window.location.hash ? routeTo(saved, window.location.hash) : saved;
  return s;
}

function loadSaved(): GameState {
  const fresh = initialState();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw) as Partial<GameState>;
    if (saved.v !== 1) return fresh;
    const biz = { ...fresh.biz };
    for (const id of BIZ_IDS) if (saved.biz?.[id]) biz[id] = { ...newBiz(bizDef(id)), ...saved.biz[id] };
    const settings = { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) };
    if (!isCountry(settings.country)) settings.country = DEFAULT_SETTINGS.country;
    // the look kept on its own key wins (it is saved at once, the game a moment after each change)
    settings.lighting = getLighting();
    return { ...fresh, ...saved, biz, settings, toast: null, sfx: null, under: null } as GameState;
  } catch {
    return fresh;
  }
}

function save(state: GameState) {
  try {
    const copy: Partial<GameState> = { ...state };
    TRANSIENT.forEach(k => delete copy[k]);
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(copy));
  } catch {
    /* private mode or storage blocked: play continues without saving */
  }
}

/** The game's state, saved on the phone a moment after each change, and at once when the game is hidden. */
export function useGame() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const latest = useRef(state);
  latest.current = state;
  const timer = useRef<number | undefined>(undefined);
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    save(latest.current);
  }, []);
  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 400);
  }, [state, flush]);
  useEffect(() => {
    const hidden = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);
  return [state, dispatch] as const;
}

/** A line for the HUD: "Mon 6 Jan · Day 1". */
export const dayLine = (day: number) => `${dateText(day)} · Day ${day}`;

/** What the advertising costs every open business a day, in total. */
export const adsTotal = (s: GameState) => openIds(s).reduce((a, id) => a + ADS[s.biz[id].ads].cost, 0);
