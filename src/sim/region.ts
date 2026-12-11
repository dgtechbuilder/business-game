/* Where the town is. Biashara Town started in Kenya; a player can move it to another country, which changes the
   money on screen, the public holidays the town keeps and what people call the businesses and the food. The
   simulation itself still runs on the Kenyan price list (KSh); amounts are converted only when they are shown. */

import { BIZ, type BizId } from './catalog';

export type Country = 'KE' | 'TZ' | 'UG' | 'NG' | 'GH' | 'ZA';

export interface CountryDef {
  id: Country;
  name: string;
  flag: string;
  /** the currency on screen: its sign and how many of it one Kenyan shilling buys (a rounded game rate) */
  money: { code: string; sign: string; perKsh: number; coin: string };
  /** what people call paying by phone */
  wallet: string;
  /** fixed-date public holidays, keyed "month-day" with January as 0 */
  holidays: Record<string, string>;
  /** local names for businesses, products and upgrades, by id */
  biz?: Partial<Record<BizId, { name?: string; short?: string; kind?: string }>>;
  products?: Record<string, string>;
  upgrades?: Record<string, string>;
}

const XMAS = { '0-1': 'New Year', '11-25': 'Christmas', '11-26': 'Boxing Day' };

export const COUNTRIES: Record<Country, CountryDef> = {
  KE: {
    id: 'KE',
    name: 'Kenya',
    flag: '🇰🇪',
    money: { code: 'KES', sign: 'KSh', perKsh: 1, coin: 'shilling' },
    wallet: 'M-Pesa',
    holidays: { ...XMAS, '4-1': 'Labour Day', '5-1': 'Madaraka Day', '9-10': 'Huduma Day', '9-20': 'Mashujaa Day', '11-12': 'Jamhuri Day' },
  },
  TZ: {
    id: 'TZ',
    name: 'Tanzania',
    flag: '🇹🇿',
    money: { code: 'TZS', sign: 'TSh', perKsh: 20, coin: 'shilingi' },
    wallet: 'M-Pesa',
    holidays: { ...XMAS, '0-12': 'Zanzibar Revolution Day', '3-7': 'Karume Day', '3-26': 'Union Day', '4-1': 'Workers’ Day', '6-7': 'Saba Saba', '7-8': 'Nane Nane', '9-14': 'Nyerere Day', '11-9': 'Uhuru Day' },
    biz: { mpesa: { name: 'M-Pesa Wakala', short: 'Wakala' }, boda: { name: 'Bodaboda Stage', short: 'Bodaboda' } },
    products: { ugali: 'Ugali na mchicha', chai: 'Chai ya tangawizi' },
    upgrades: { mpesaTill: 'Lipa kwa simu till' },
  },
  UG: {
    id: 'UG',
    name: 'Uganda',
    flag: '🇺🇬',
    money: { code: 'UGX', sign: 'USh', perKsh: 28, coin: 'shilling' },
    wallet: 'MoMo',
    holidays: { ...XMAS, '0-26': 'Liberation Day', '1-16': 'Janani Luwum Day', '2-8': 'Women’s Day', '4-1': 'Labour Day', '5-3': 'Martyrs’ Day', '5-9': 'Heroes’ Day', '9-9': 'Independence Day' },
    biz: {
      kibanda: { name: 'Rolex Kiosk & Kitchen', short: 'Rolex kiosk' },
      mpesa: { name: 'Mobile Money Agent', short: 'MoMo agent' },
      nyama: { name: 'Muchomo Joint', short: 'Muchomo' },
    },
    products: { chapati: 'Rolex (chapati & egg)', ugali: 'Posho & beans', sukuma: 'Dodo greens' },
    upgrades: { mpesaTill: 'MoMo Pay till' },
  },
  NG: {
    id: 'NG',
    name: 'Nigeria',
    flag: '🇳🇬',
    money: { code: 'NGN', sign: '₦', perKsh: 12, coin: 'naira' },
    wallet: 'bank app',
    holidays: { ...XMAS, '4-1': 'Workers’ Day', '5-12': 'Democracy Day', '9-1': 'Independence Day' },
    biz: {
      mboga: { name: 'Market Mama Stall', short: 'Market Mama' },
      kibanda: { name: 'Mama Put Kitchen', short: 'Mama Put' },
      kinyozi: { name: 'Barbing Salon', short: 'Barbing salon' },
      mpesa: { name: 'POS Agent', short: 'POS agent', kind: 'Cash-out & airtime' },
      boda: { name: 'Okada Park', short: 'Okada' },
      nyama: { name: 'Suya Spot', short: 'Suya spot' },
      posho: { name: 'Grinding Mill', short: 'Grinding mill' },
      duka: { name: 'Big Provisions Supermarket' },
      garage: { name: 'Mechanic Village Garage', short: 'Mechanic' },
    },
    products: { sukuma: 'Ugu leaves', ugali: 'Eba & egusi', githeri: 'Beans & dodo', mandazi: 'Puff-puff', chai: 'Tea & bread' },
    upgrades: { mpesaTill: 'POS terminal' },
  },
  GH: {
    id: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    money: { code: 'GHS', sign: 'GH₵', perKsh: 0.1, coin: 'pesewa' },
    wallet: 'MoMo',
    holidays: { ...XMAS, '0-7': 'Constitution Day', '2-6': 'Independence Day', '4-1': 'May Day', '6-1': 'Republic Day', '7-4': 'Founders’ Day', '8-21': 'Kwame Nkrumah Memorial Day' },
    biz: {
      mboga: { name: 'Market Queen Stall', short: 'Market queen' },
      kibanda: { name: 'Chop Bar', short: 'Chop bar' },
      kinyozi: { name: 'Barbering Salon', short: 'Barber' },
      mpesa: { name: 'MoMo Agent', short: 'MoMo agent' },
      boda: { name: 'Okada Station', short: 'Okada' },
      nyama: { name: 'Chichinga Spot', short: 'Chichinga' },
    },
    products: { sukuma: 'Kontomire', ugali: 'Banku & okro stew', githeri: 'Waakye', mandazi: 'Bofrot', chai: 'Tea & bread' },
    upgrades: { mpesaTill: 'MoMo Pay till' },
  },
  ZA: {
    id: 'ZA',
    name: 'South Africa',
    flag: '🇿🇦',
    money: { code: 'ZAR', sign: 'R', perKsh: 0.14, coin: 'cent' },
    wallet: 'banking app',
    holidays: { ...XMAS, '11-26': 'Day of Goodwill', '2-21': 'Human Rights Day', '3-27': 'Freedom Day', '4-1': 'Workers’ Day', '5-16': 'Youth Day', '7-9': 'Women’s Day', '8-24': 'Heritage Day', '11-16': 'Day of Reconciliation' },
    biz: {
      mboga: { name: 'Spaza & Veg Stall', short: 'Spaza' },
      kibanda: { name: 'Kota Kitchen', short: 'Kota kitchen' },
      kinyozi: { name: 'Barbershop & Salon', short: 'Barbershop' },
      mpesa: { name: 'eWallet & Airtime Agent', short: 'eWallet agent' },
      boda: { name: 'Scooter Taxi Rank', short: 'Scooter taxis' },
      nyama: { name: 'Shisanyama', short: 'Shisanyama' },
      garage: { name: 'Backyard Mechanic', short: 'Mechanic' },
    },
    products: { sukuma: 'Morogo', ugali: 'Pap & wors', chapati: 'Vetkoek', mandazi: 'Magwinya', chai: 'Rooibos tea' },
    upgrades: { mpesaTill: 'Card & QR till' },
  },
};

export const COUNTRY_IDS = Object.keys(COUNTRIES) as Country[];
export const isCountry = (c: unknown): c is Country => typeof c === 'string' && c in COUNTRIES;

/** A first guess from the device's time zone: the five big cities other than Nairobi, else Kenya. */
export function detectCountry(): Country {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    const byZone: Record<string, Country> = {
      'Africa/Dar_es_Salaam': 'TZ',
      'Africa/Kampala': 'UG',
      'Africa/Lagos': 'NG',
      'Africa/Accra': 'GH',
      'Africa/Johannesburg': 'ZA',
    };
    return byZone[tz] ?? 'KE';
  } catch {
    return 'KE';
  }
}

/* The catalogue keeps the Kenyan names; a move swaps the display names in place and a move back restores them. */
type Names = { name: string; short: string; kind: string; products: Record<string, string>; upgrades: Record<string, string> };
const ORIGINAL = new Map<BizId, Names>();
for (const d of BIZ)
  ORIGINAL.set(d.id, {
    name: d.name,
    short: d.short,
    kind: d.kind,
    products: Object.fromEntries(d.products.map(p => [p.id, p.name])),
    upgrades: Object.fromEntries(d.upgrades.map(u => [u.id, u.name])),
  });

let current: Country = 'KE';
export const country = () => current;
export const countryDef = () => COUNTRIES[current];

/** Moves the town: money, holidays and names follow. Safe to call on every render. */
export function setCountry(c: Country) {
  if (!isCountry(c) || c === current) return;
  current = c;
  const def = COUNTRIES[c];
  for (const d of BIZ) {
    const o = ORIGINAL.get(d.id)!;
    const local = def.biz?.[d.id] ?? {};
    d.name = local.name ?? o.name;
    d.short = local.short ?? o.short;
    d.kind = local.kind ?? o.kind;
    for (const p of d.products) p.name = def.products?.[p.id] ?? o.products[p.id];
    for (const u of d.upgrades) u.name = def.upgrades?.[u.id] ?? o.upgrades[u.id];
  }
}
