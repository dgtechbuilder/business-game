import { expect, test } from '@playwright/test';
import { bizDef } from '../src/sim/catalog';
import { holidayOf } from '../src/sim/calendar';
import { COUNTRIES, COUNTRY_IDS, setCountry, type Country } from '../src/sim/region';
import { ksh, kshShort, kshSigned } from '../src/money';
import { TOWN_GOALS } from '../src/state';

/* Pan-African towns (sim/region.ts): the town can move to another country, which changes the money on screen, the
   public holidays and the local names. The simulation still counts Kenyan shillings, so nothing here changes what a
   business earns. The first tests need no browser; the last plays the move in the game. */

/** Runs f with the town in country c, then moves it back to Kenya (tests share one copy of the catalogue). */
function inCountry<T>(c: Country, f: () => T): T {
  setCountry(c);
  try {
    return f();
  } finally {
    setCountry('KE');
  }
}
const dayOf = (holiday: string) => {
  for (let d = 1; d <= 366; d++) if (holidayOf(d) === holiday) return d;
  return -1;
};

test('Kenya stays exactly as it was: shillings, Jamhuri Day, the Kenyan names', () => {
  expect(ksh(1250)).toBe('KSh 1,250');
  expect(ksh(-300)).toBe('-KSh 300');
  expect(kshSigned(1250)).toBe('+KSh 1,250');
  expect(kshShort(12_400)).toBe('KSh 12.4k');
  expect(dayOf('Jamhuri Day')).toBeGreaterThan(0);
  expect(bizDef('nyama').name).toBe('Nyama Choma Joint');
});

test('the money on screen follows the country, converted at a rounded rate', () => {
  inCountry('NG', () => {
    expect(ksh(1000)).toBe('₦12,000');
    expect(kshSigned(-500)).toBe('-₦6,000');
    expect(kshShort(1_000_000)).toBe('₦12M');
  });
  inCountry('TZ', () => expect(ksh(1000)).toBe('TSh 20,000'));
  inCountry('UG', () => expect(ksh(100)).toBe('USh 2,800'));
  // cedis and rand are worth more than a shilling: small amounts keep their cents
  inCountry('GH', () => {
    expect(ksh(25)).toBe('GH₵ 2.50');
    expect(ksh(20_000)).toBe('GH₵ 2,000');
  });
  inCountry('ZA', () => expect(ksh(50)).toBe('R7.00'));
  // the town's goals read in the local money too
  inCountry('NG', () => expect(TOWN_GOALS.find(g => g.id === 'million')!.line).toBe('Have ₦12,000,000 in the bank'));
});

test('each country keeps its own public holidays', () => {
  inCountry('TZ', () => {
    expect(dayOf('Saba Saba')).toBeGreaterThan(0);
    expect(dayOf('Jamhuri Day')).toBe(-1);
  });
  inCountry('NG', () => expect(dayOf('Democracy Day')).toBeGreaterThan(0));
  inCountry('GH', () => expect(dayOf('Founders’ Day')).toBeGreaterThan(0));
  inCountry('ZA', () => expect(dayOf('Heritage Day')).toBeGreaterThan(0));
  inCountry('UG', () => expect(dayOf('Martyrs’ Day')).toBeGreaterThan(0));
  for (const c of COUNTRY_IDS) inCountry(c, () => expect(dayOf('Christmas')).toBeGreaterThan(0));
});

test('local names for the businesses and the food, and a move back restores the Kenyan ones', () => {
  inCountry('NG', () => {
    expect(bizDef('nyama').name).toBe('Suya Spot');
    expect(bizDef('boda').short).toBe('Okada');
    expect(bizDef('mpesa').name).toBe('POS Agent');
    expect(bizDef('mboga').products.find(p => p.id === 'sukuma')!.name).toBe('Ugu leaves');
  });
  inCountry('ZA', () => {
    expect(bizDef('nyama').name).toBe('Shisanyama');
    expect(bizDef('kibanda').products.find(p => p.id === 'ugali')!.name).toBe('Pap & wors');
    // a name the country doesn't change stays Kenyan
    expect(bizDef('posho').name).toBe('Posho Mill');
  });
  expect(bizDef('nyama').name).toBe('Nyama Choma Joint');
  expect(bizDef('mboga').products.find(p => p.id === 'sukuma')!.name).toBe('Sukuma wiki');
  expect(bizDef('mboga').upgrades.find(u => u.id === 'mpesaTill')!.name).toBe('Lipa na M-Pesa till');
  // every local name points at a business, product or upgrade that exists
  for (const c of COUNTRY_IDS) {
    const def = COUNTRIES[c];
    for (const id of Object.keys(def.biz ?? {})) expect(() => bizDef(id as never)).not.toThrow();
  }
});

test('in the game: moving the town to Nigeria shows naira and the Suya Spot, and it stays after a reload', async ({ page }) => {
  await page.goto('/?dev');
  await page.evaluate(() => window.localStorage.clear());
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.skipIntro());
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'settings' } }));
  await page.getByRole('radio', { name: 'Nigeria' }).click();
  await expect(page.getByRole('radio', { name: 'Nigeria' })).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'plot', id: 'nyama' } }));
  await expect(page.getByText('Suya Spot').first()).toBeVisible();
  await expect(page.getByText(/₦[\d,]+/).first()).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'wallet', tab: 'cash' } }));
  await expect(page.getByText('Your bank app and the till')).toBeVisible();
});
