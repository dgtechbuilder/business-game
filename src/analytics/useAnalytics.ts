/* The game's analytics events, read from the game as it is played. App calls useAnalytics once and uses the dispatch
   it returns; nothing else in the UI changes. Each event is found by comparing the state before and after a change
   (and the actions that made it), so a refused action (not enough cash) sends nothing.

   The events answer "where do players stop?": screen_viewed for every screen, first_day_step for each step of the
   guided first day (in order, with the time it took), day_closed for every day played, and session_ended (with the
   last screen) when the game is closed or hidden. docs/analytics.md lists every event and property. */

import { useCallback, useEffect, useRef, type Dispatch } from 'react';
import { bizDef, BIZ_IDS, type BizId } from '../sim/catalog';
import { type Action, type GameState, climateReady, levelOf, openIds, pathOf, totalStars } from '../state';
import { spellOf } from '../sim/calendar';
import { standalone } from '../net/install';
import { countPage, mpOn, mpRegister, mpTrack } from './mixpanel';
import { browserOf, deviceOf, keep, kept, locale, randomId, referrerOf, secsSince, utmOf } from './context';

declare const __BIZ_VERSION__: string;
export const GAME_VERSION = typeof __BIZ_VERSION__ === 'string' ? __BIZ_VERSION__ : 'dev';

/** The guided first day, step by step: where a new player stops is the first step they never reach. */
export const FIRST_DAY_STEPS = ['name_owner', 'read_story', 'first_stock', 'first_customer', 'first_day_closed', 'first_paper_read'] as const;
export type FirstDayStep = (typeof FIRST_DAY_STEPS)[number];

/** A screen's name for analytics, without the business in it (that is its own property): business_stock, wallet_loan… */
export function screenOf(path: string): { screen: string; business_id?: string } {
  const parts = path.replace(/^\//, '').split('/');
  if (parts[0] === 'business') {
    const [, id, tab] = parts;
    return { screen: tab === 'open' ? 'plot_for_sale' : tab === 'counter' ? 'counter' : `business_${tab ?? 'today'}`, business_id: id };
  }
  return { screen: parts.filter(Boolean).join('_') || 'town' };
}

const sessionId = randomId();
const openedAt = Date.now();

/** Track the game as it is played; returns the dispatch for App to use (it notes each action, then passes it on). */
export function useAnalytics(s: GameState, dispatch: Dispatch<Action>): Dispatch<Action> {
  const prev = useRef(s);
  const acts = useRef<Action[]>([]);
  const screens = useRef(0);
  const lastScreen = useRef<string>('');
  const live = useRef(s);
  live.current = s;

  const tracked = useCallback<Dispatch<Action>>(
    a => {
      if (mpOn()) acts.current.push(a);
      dispatch(a);
    },
    [dispatch],
  );

  // the session: who arrives, and from where (once per phone), then the start of this visit
  useEffect(() => {
    if (!mpOn()) return;
    const k = kept();
    const first = !k.firstVisit;
    if (first) keep({ firstVisit: Date.now() });
    mpRegister({ session_id: sessionId, game_version: GAME_VERSION, installed: standalone(), device_type: deviceOf(), browser: browserOf(), country: s.settings.country });
    if (first) mpTrack('first_visit', { referrer: referrerOf(), ...utmOf(), locale: locale(), offline_capable: 'serviceWorker' in navigator });
    mpTrack('session_started', { returning: !first, days_since_first_visit: first ? 0 : Math.floor((secsSince(k.firstVisit) ?? 0) / 86400), day: s.day, phase: s.phase, ...utmOf() });
    // the end of the visit: sent at once, as the page goes
    const end = () =>
      mpTrack(
        'session_ended',
        { session_seconds: secsSince(openedAt), last_screen: lastScreen.current, screens_viewed: screens.current, day: live.current.day, businesses_open: openIds(live.current).length, phase: live.current.phase },
        true,
      );
    const hidden = () => document.visibilityState === 'hidden' && end();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', end);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', end);
    };
    // once, on opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // every screen
  const path = pathOf(s);
  useEffect(() => {
    if (!mpOn() || path === lastScreen.current) return;
    lastScreen.current = path;
    screens.current += 1;
    countPage();
    mpTrack('screen_viewed', { ...screenOf(path), path, day: live.current.day });
  }, [path]);

  // what changed
  useEffect(() => {
    const before = prev.current;
    prev.current = s;
    const done = acts.current.splice(0);
    if (!mpOn() || before === s) return;
    for (const e of eventsOf(before, s, done)) mpTrack(e.name, e.props);
    mpRegister({ day: s.day, town_level: levelOf(s), businesses_open: openIds(s).length, country: s.settings.country });
  }, [s]);

  return tracked;
}

/* ---------------- the events, from a change of state ---------------- */

type Ev = { name: string; props: Record<string, unknown> };

function step(id: FirstDayStep, out: Ev[]) {
  const k = kept();
  const sent = k.steps ?? [];
  if (sent.includes(id)) return;
  const start = id === 'name_owner' ? (k.onboardingStart ?? k.firstVisit) : k.onboardingStart;
  if (id === 'name_owner') keep({ onboardingStart: Date.now() });
  keep({ steps: [...sent, id] });
  out.push({ name: 'first_day_step', props: { step_id: id, step_number: FIRST_DAY_STEPS.indexOf(id) + 1, seconds_since_start: secsSince(start) } });
  if (id === FIRST_DAY_STEPS[FIRST_DAY_STEPS.length - 1] && !k.onboarded) {
    keep({ onboarded: true });
    out.push({ name: 'first_day_completed', props: { seconds_since_start: secsSince(k.onboardingStart) } });
  }
}

export function eventsOf(a: GameState, b: GameState, actions: Action[]): Ev[] {
  const out: Ev[] = [];
  const types = new Set(actions.map(x => x.type));

  if (a.settings.country !== b.settings.country) out.push({ name: 'country_changed', props: { from: a.settings.country, to: b.settings.country, day: b.day } });

  if (types.has('reset')) {
    out.push({ name: 'game_restarted', props: { day_reached: a.day, businesses_open: openIds(a).length, town_level: levelOf(a), cash: a.cash } });
    return out;
  }

  // the intro
  if (a.phase === 'create' && b.phase !== 'create') {
    out.push({ name: 'owner_created', props: { look: b.owner?.look } });
    step('name_owner', out);
  }
  if (a.phase === 'story' && b.phase === 'play') {
    out.push({ name: 'story_completed', props: {} });
    step('read_story', out);
  }

  for (const id of BIZ_IDS) {
    const x = a.biz[id];
    const y = b.biz[id];
    const base = { business_id: id, day: b.day };
    if (!x.open && y.open) out.push({ name: 'business_opened', props: { ...base, cost: bizDef(id).open, town_level: levelOf(a), businesses_open: openIds(b).length, with_loan: !!b.loan } });
    if (b.day !== a.day) continue; // a closed day changes every business at once: day_closed says it
    const units = (o: typeof x) => Object.values(o.stock).reduce((t, n) => t + n, 0);
    if ((types.has('buyStock') || types.has('buySuggested')) && units(y) > units(x) && b.cash < a.cash) {
      out.push({ name: 'stock_bought', props: { ...base, units: units(y) - units(x), spent: a.cash - b.cash, suggested: types.has('buySuggested') } });
      if (id === 'mboga') step('first_stock', out);
    }
    if (y.counter.served > x.counter.served) {
      out.push({ name: 'customer_served', props: { ...base, right_first_time: y.counter.right > x.counter.right, tip: y.counter.tips - x.counter.tips, served_today: y.counter.served } });
      step('first_customer', out);
    }
    for (const pid of Object.keys(y.prices)) if (y.prices[pid] !== x.prices[pid]) out.push({ name: 'price_changed', props: { ...base, product_id: pid, price: y.prices[pid], fair_price: bizDef(id).products.find(p => p.id === pid)?.price } });
    if (y.staff !== x.staff) out.push({ name: 'team_changed', props: { ...base, setting: 'workers', value: y.staff } });
    if (y.wage !== x.wage) out.push({ name: 'team_changed', props: { ...base, setting: 'wage', value: y.wage } });
    if (y.ads !== x.ads) out.push({ name: 'ads_changed', props: { ...base, level: y.ads } });
    for (const u of y.upgrades) if (!x.upgrades.includes(u)) out.push({ name: 'upgrade_bought', props: { ...base, upgrade_id: u, cost: bizDef(id).upgrades.find(g => g.id === u)?.cost } });
  }

  // a day closed
  if (b.day > a.day && b.report) {
    const r = b.report;
    out.push({
      name: 'day_closed',
      props: {
        day: r.day,
        profit: r.profit,
        cash_after: r.cashAfter,
        businesses_open: r.lines.length,
        losing_businesses: r.lines.filter(l => l.record.profit < 0).length,
        customers_served: r.lines.reduce((t, l) => t + l.record.served, 0),
        loan_owed: b.loan?.owed ?? 0,
        town_level: r.levelAfter,
        stars: totalStars(b),
        climate: spellOf(a.seed, a.day)?.kind ?? 'none',
        climate_ready: openIds(b).filter(id => climateReady(id, b.biz[id])).length,
      },
    });
    for (const l of r.lines) for (const g of l.newGoals) out.push({ name: 'business_star_earned', props: { business_id: l.id, goal_id: g, day: r.day, stars: b.biz[l.id as BizId].goals.length } });
    if (r.levelAfter > r.levelBefore) out.push({ name: 'town_level_reached', props: { town_level: r.levelAfter, day: r.day } });
    step('first_day_closed', out);
  }
  for (const g of b.townGoals) if (!a.townGoals.includes(g)) out.push({ name: 'town_goal_earned', props: { goal_id: g, day: b.day } });

  // the morning paper read (the first one ends the guided first day)
  if (b.newsDay > a.newsDay && b.newsDay > 1) step('first_paper_read', out);

  // the SACCO
  if (!a.loan && b.loan) out.push({ name: 'loan_taken', props: { amount: b.loan.principal, owed: b.loan.owed, day: b.day } });
  if (b.loansRepaid > a.loansRepaid) out.push({ name: 'loan_repaid', props: { day: b.day, early: types.has('repayLoan') } });

  // settings
  for (const k of Object.keys(b.settings) as (keyof GameState['settings'])[]) if (b.settings[k] !== a.settings[k]) out.push({ name: 'setting_changed', props: { setting: k, value: b.settings[k] } });
  return out;
}

/** The game was added to the home screen, or the game was kept for offline play (src/net). */
export const trackShared = (how: string, day: number) => mpTrack('day_shared', { how, day });
export const trackInstalled = (how: string) => mpTrack('app_installed', { how });
export const trackOffline = (kept: number, total: number) => mpTrack('offline_download', { kept, total, ready: kept === total });
