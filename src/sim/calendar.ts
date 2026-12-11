/* The town's calendar, its weather and its news. Everything here is worked out from the game's seed and the day
   number, so a day's weather and events are the same however often the game is reopened, and the morning paper can
   tell the player what today brings before they decide anything. */

import { BIZ_IDS, type BizId } from './catalog';

/** Day 1 is Monday 6 January: the new year, schools opening. */
const START = Date.UTC(2025, 0, 6);
const DAY_MS = 86_400_000;
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dateOf = (day: number) => new Date(START + (day - 1) * DAY_MS);
/** 0 = Monday … 6 = Sunday */
export const weekdayOf = (day: number) => (day - 1) % 7;
export const monthOf = (day: number) => dateOf(day).getUTCMonth();
export const dateText = (day: number) => {
  const d = dateOf(day);
  return `${WEEKDAYS[weekdayOf(day)]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
/** Payday: the last days of the month and the first two of the next. */
export const isPayday = (day: number) => {
  const d = dateOf(day);
  const date = d.getUTCDate();
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return date >= last - 2 || date <= 2;
};

/* ---------------- a seeded random number for a day ---------------- */

function hash(a: number, b: number, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}
/** A number from 0 to 1, always the same for the same seed, day and salt. */
export const roll = (seed: number, day: number, salt: number) => hash(seed, day, salt) / 4294967296;

/* ---------------- weather ---------------- */

export type Weather = 'sunny' | 'cloudy' | 'rain';
export const WEATHER: Record<Weather, { emoji: string; name: string }> = {
  sunny: { emoji: '☀️', name: 'Sunny' },
  cloudy: { emoji: '⛅', name: 'Cloudy' },
  rain: { emoji: '🌧️', name: 'Rain' },
};
/** The long rains (March to May) and the short rains (October to December). */
const RAIN_CHANCE = [0.08, 0.08, 0.35, 0.55, 0.45, 0.12, 0.08, 0.08, 0.1, 0.3, 0.45, 0.3];

export function weatherOf(seed: number, day: number): Weather {
  const spell = spellOf(seed, day);
  if (spell?.kind === 'flood') return 'rain';
  const r = roll(seed, day, 1);
  if (spell?.kind === 'drought') return r < 0.2 ? 'cloudy' : 'sunny';
  const rain = RAIN_CHANCE[monthOf(day)];
  if (r < rain) return 'rain';
  return r < rain + 0.25 ? 'cloudy' : 'sunny';
}

/* ---------------- the climate: dry spells and floods ---------------- */

/* The climate season: in the dry months (January, February, June to September) the rains can fail for a week or two,
   and in the rainy months (March to May, October to December) a heavy storm can flood the roads for two or three days.
   Both are worked out from the seed and the day, so the morning paper can warn the player before they decide. None in
   the first week, so the first days stay a calm lesson. */

export type SpellKind = 'drought' | 'flood';
export const SPELLS: Record<SpellKind, { emoji: string; name: string }> = {
  drought: { emoji: '🌵', name: 'Dry spell' },
  flood: { emoji: '🌊', name: 'Floods' },
};
export interface Spell {
  kind: SpellKind;
  /** the first day of the spell */
  since: number;
  /** the last day of the spell */
  until: number;
}

const DRY_MONTHS = new Set([0, 1, 5, 6, 7, 8]);
const CALM_DAYS = 7;
const DROUGHT_CHANCE = 0.03;
const FLOOD_CHANCE = 0.035;

function spellStarting(seed: number, d: number): Spell | null {
  if (d <= CALM_DAYS) return null;
  const dry = DRY_MONTHS.has(monthOf(d));
  if (dry && roll(seed, d, 30) < DROUGHT_CHANCE) return { kind: 'drought', since: d, until: d + 7 + Math.floor(roll(seed, d, 31) * 6) };
  if (!dry && roll(seed, d, 32) < FLOOD_CHANCE) return { kind: 'flood', since: d, until: d + 1 + Math.floor(roll(seed, d, 33) * 2) };
  return null;
}

/** The dry spell or the flood on a day, if there is one (the earliest that started and has not ended). */
export function spellOf(seed: number, day: number): Spell | null {
  // a spell that starts while another is on does not count. Spells last at most 13 days; looking back 40 days means
  // the same chain of spells is found whichever day asks.
  let on: Spell | null = null;
  for (let d = Math.max(1, day - 40); d <= day; d++) {
    if (on && d <= on.until) continue;
    const s = spellStarting(seed, d);
    if (s) on = s;
  }
  return on && day <= on.until ? on : null;
}

/* ---------------- the town's news ---------------- */

export type NewsKind = 'drought' | 'flood' | 'floodWarning' | 'blackout' | 'fuel' | 'inspection' | 'thief' | 'rival' | 'order' | 'strike' | 'holiday' | 'school' | 'payday' | 'market';

export interface News {
  kind: NewsKind;
  emoji: string;
  title: string;
  line: string;
  /** the business it is about, if one */
  biz?: BizId;
  /** true: good for business */
  good: boolean;
}

/** Holidays the town keeps: busier for food, drink, fashion and bodas; quieter for the garage and the mill. */
const HOLIDAYS: Record<string, string> = { '0-1': 'New Year', '4-1': 'Labour Day', '5-1': 'Madaraka Day', '9-10': 'Huduma Day', '9-20': 'Mashujaa Day', '11-12': 'Jamhuri Day', '11-25': 'Christmas', '11-26': 'Boxing Day' };
export function holidayOf(day: number) {
  const d = dateOf(day);
  return HOLIDAYS[`${d.getUTCMonth()}-${d.getUTCDate()}`] ?? null;
}
/** The first week of a school term (January, May, September): uniforms, books and fees. */
export function schoolOpening(day: number) {
  const d = dateOf(day);
  return [0, 4, 8].includes(d.getUTCMonth()) && d.getUTCDate() <= 9;
}

const pick = <T,>(list: readonly T[], r: number) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

const ORDERS: Partial<Record<BizId, string>> = {
  kibanda: 'A harambee at the church hall: they want lunch for everyone.',
  kitenge: 'A big wedding on Saturday: the bridal party wants matching kitenge.',
  nyama: 'The football club won the county cup: the celebration is at yours.',
  carwash: 'A wedding convoy needs every car shining.',
  kinyozi: 'Graduation day at the polytechnic: everyone wants a fresh look.',
  boda: 'A funeral in the village: many people need rides out and back.',
  duka: 'A school ordered supplies for the term.',
  posho: 'The harvest is in: farmers are queuing with sacks of maize.',
  garage: 'The county’s vehicles are due for their service.',
  mpesa: 'Pensions were paid today: a queue to withdraw.',
  petrol: 'A lorry convoy is passing through on the highway.',
  mboga: 'A wedding committee needs vegetables for 200 guests.',
};

/** Today's news: what the morning paper says. Pure: the same seed and day always give the same news. */
export function newsOf(seed: number, day: number, open: readonly BizId[] = BIZ_IDS): News[] {
  const among = open.length ? open : BIZ_IDS;
  const out: News[] = [];
  const hol = holidayOf(day);
  if (hol) out.push({ kind: 'holiday', emoji: '🎉', title: `${hol}: a public holiday`, line: 'Food, drink, fashion and rides are busy; the garage and the mill are quiet.', good: true });
  if (schoolOpening(day)) out.push({ kind: 'school', emoji: '🎒', title: 'Schools are opening', line: 'Parents are buying uniforms, books and supplies.', good: true });
  if (isPayday(day)) out.push({ kind: 'payday', emoji: '💰', title: 'Payday week', line: 'Salaries are in: everybody spends a little more.', good: true });
  const wd = weekdayOf(day);
  if (wd === 1 || wd === 4) out.push({ kind: 'market', emoji: '🧺', title: 'Market day', line: 'Farmers and buyers fill the town: groceries and food are busy.', good: true });
  if (day <= 1) return out;

  // the climate: a dry spell or a flood today, or a storm on the way tomorrow
  const spell = spellOf(seed, day);
  if (spell?.kind === 'drought') {
    const left = spell.until - day + 1;
    out.push({
      kind: 'drought',
      emoji: '🌵',
      title: spell.since === day ? 'The rains have failed: a dry spell' : `Dry spell, day ${day - spell.since + 1}`,
      line: `Vegetables and maize cost more at the market, water is rationed and car washes are limited. About ${left} more day${left === 1 ? '' : 's'}.`,
      good: false,
    });
  }
  if (spell?.kind === 'flood') {
    out.push({
      kind: 'flood',
      emoji: '🌊',
      title: spell.since === day ? 'Floods: roads under water' : 'Still flooded',
      line: 'Few people can reach town, but bodas get through and stalled cars need the garage. Water gets into stalls without drainage at night.',
      good: false,
    });
  } else {
    const next = spellOf(seed, day + 1);
    if (next?.kind === 'flood' && next.since === day + 1) out.push({ kind: 'floodWarning', emoji: '⛈️', title: 'Heavy storms forecast for tomorrow', line: 'Floods are likely: keep stock off the floor, or build drainage.', good: false });
  }

  // a day's surprise events (none on the first day, so the first day is a calm lesson)
  if (roll(seed, day, 11) < 0.1) out.push({ kind: 'blackout', emoji: '🔌', title: 'Power cut until evening', line: 'Businesses that need power work slowly unless they have a generator or solar.', good: false });
  if (fuelUpOn(seed, day) && !fuelUpOn(seed, day - 1)) out.push({ kind: 'fuel', emoji: '⛽', title: 'Fuel prices up for a few days', line: 'Fuel costs more to buy at the depot, and bodas pay more to ride.', good: false });
  if (roll(seed, day, 13) < 0.06) out.push({ kind: 'strike', emoji: '🚐', title: 'Matatu strike', line: 'Fewer people come to town, but every one of them needs a boda.', good: false });
  if (roll(seed, day, 14) < 0.12) {
    const biz = pick(among, roll(seed, day, 15));
    out.push({ kind: 'order', emoji: '📋', title: 'A big order', line: ORDERS[biz] ?? 'A big order came in.', biz, good: true });
  }
  if (roll(seed, day, 16) < 0.08) {
    const biz = pick(among, roll(seed, day, 17));
    out.push({ kind: 'inspection', emoji: '🕵🏾', title: 'County inspector in town', line: 'Checking permits and hygiene today. Clean, well-run businesses pass; the rest pay a fine.', biz, good: false });
  }
  if (roll(seed, day, 18) < 0.06) {
    const biz = pick(among, roll(seed, day, 19));
    out.push({ kind: 'thief', emoji: '🦹🏾', title: 'Thieves reported last night', line: 'Shops without an askari or a safe may lose stock tonight.', biz, good: false });
  }
  const rival = rivalOn(seed, day, among);
  if (rival && rival.since === day) out.push({ kind: 'rival', emoji: '🏪', title: 'A rival has opened', line: 'A new competitor near your business: some customers will try them for a week.', biz: rival.biz, good: false });
  return out;
}

/** Fuel prices go up for four days at a time. */
export function fuelUpOn(seed: number, day: number) {
  for (let d = day; d > day - 4 && d > 1; d--) if (roll(seed, d, 12) < 0.05) return true;
  return false;
}

/** A rival that opened in the last seven days, and the business it competes with. */
export function rivalOn(seed: number, day: number, open: readonly BizId[] = BIZ_IDS): { biz: BizId; since: number } | null {
  for (let d = day; d > day - 7 && d > 1; d--) {
    if (roll(seed, d, 20) < 0.045) return { biz: pick(open.length ? open : BIZ_IDS, roll(seed, d, 21)), since: d };
  }
  return null;
}
