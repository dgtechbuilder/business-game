import { expect, test } from '@playwright/test';
import { initialState, reducer, type Action, type GameState } from '../src/state';
import { eventsOf, screenOf } from '../src/analytics/useAnalytics';
import { clean } from '../src/analytics/mixpanel';

/* The analytics events, read from changes of state without a browser: what a player does on the guided first day
   makes the events that show where players stop, and a refused action sends nothing. */

function run(s: GameState, a: Action) {
  const next = reducer(s, a);
  return { next, events: eventsOf(s, next, [a]) };
}
const names = (evs: { name: string }[]) => evs.map(e => e.name);

test('the guided first day makes its events and steps, in order', () => {
  let s = initialState();
  const all: { name: string; props: Record<string, unknown> }[] = [];
  const go = (a: Action) => {
    const r = run(s, a);
    s = r.next;
    all.push(...r.events);
    return r.events;
  };
  expect(names(go({ type: 'create', name: 'Wanjiku', look: 0 }))).toEqual(['owner_created', 'first_day_step']);
  expect(names(go({ type: 'storyDone' }))).toEqual(['story_completed', 'first_day_step']);
  const stock = go({ type: 'buySuggested', id: 'mboga' });
  expect(names(stock)).toEqual(['stock_bought', 'first_day_step']);
  expect(stock[0].props).toMatchObject({ business_id: 'mboga', suggested: true });
  expect(stock[0].props.spent).toBeGreaterThan(0);
  const served = go({ type: 'serve', id: 'mboga', items: { sukuma: 1 }, right: true, tip: 10 });
  expect(served[0]).toMatchObject({ name: 'customer_served', props: { business_id: 'mboga', right_first_time: true, tip: 10 } });
  const closed = go({ type: 'closeDay' });
  const day = closed.find(e => e.name === 'day_closed')!;
  expect(day.props).toMatchObject({ day: 1, businesses_open: 1 });
  expect(typeof day.props.profit).toBe('number');
  go({ type: 'reportDone' });
  go({ type: 'newsDone' });
  const steps = all.filter(e => e.name === 'first_day_step').map(e => e.props.step_id);
  expect(steps).toEqual(['name_owner', 'read_story', 'first_stock', 'first_customer', 'first_day_closed', 'first_paper_read']);
  expect(names(all)).toContain('first_day_completed');
  // what is sent never has an empty property (mpTrack sends props through clean)
  for (const e of all) for (const v of Object.values(clean(e.props))) expect(v === undefined || v === null || v === '').toBe(false);
});

test('a refused action sends nothing; opening a business and the SACCO are tracked', () => {
  let s = reducer(reducer(initialState(), { type: 'create', name: 'Otieno', look: 1 }), { type: 'storyDone' });
  // not enough cash for the kibanda: refused, no event
  expect(names(run(s, { type: 'openBiz', id: 'kibanda' }).events)).toEqual([]);
  const loan = run(s, { type: 'takeLoan', amount: 30000 });
  expect(loan.events[0]).toMatchObject({ name: 'loan_taken', props: { amount: 30000 } });
  s = loan.next;
  const opened = run(s, { type: 'openBiz', id: 'kibanda' });
  expect(opened.events.map(e => e.name)).toContain('business_opened');
  expect(opened.events.find(e => e.name === 'business_opened')!.props).toMatchObject({ business_id: 'kibanda', with_loan: true, businesses_open: 2 });
  expect(names(run(opened.next, { type: 'reset' }).events)).toEqual(['game_restarted']);
});

test('screens are named without the business in them', () => {
  expect(screenOf('/town')).toEqual({ screen: 'town' });
  expect(screenOf('/business/kinyozi/team')).toEqual({ screen: 'business_team', business_id: 'kinyozi' });
  expect(screenOf('/business/petrol/open')).toEqual({ screen: 'plot_for_sale', business_id: 'petrol' });
  expect(screenOf('/business/mboga/counter')).toEqual({ screen: 'counter', business_id: 'mboga' });
  expect(screenOf('/wallet/loan')).toEqual({ screen: 'wallet_loan' });
});
