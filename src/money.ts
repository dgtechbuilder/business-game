/* Money on screen. The simulation counts whole Kenyan shillings (KSh); the town's country (sim/region.ts) decides
   the currency shown, converted at a rounded game rate. Small amounts in a currency worth more than a shilling
   (cedi, rand) keep two decimals. */

import { countryDef } from './sim/region';

const fmt0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const fmt2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** a KSh amount in the town's currency, without a sign: "1,250", "12.50" */
function amount(nKsh: number) {
  const { perKsh } = countryDef().money;
  const a = Math.abs(nKsh) * perKsh;
  return perKsh < 1 && a < 100 ? fmt2.format(a) : fmt0.format(Math.round(a));
}
const sign = () => countryDef().money.sign;
const sep = () => (sign().length > 1 ? ' ' : '');

/** "KSh 1,250", or "-KSh 300" for a loss (in the town's currency). */
export const ksh = (n: number) => `${n < 0 ? '-' : ''}${sign()}${sep()}${amount(n)}`;

/** "+KSh 1,250" / "-KSh 300": a change, always signed. */
export const kshSigned = (n: number) => `${n >= 0 ? '+' : '-'}${sign()}${sep()}${amount(n)}`;

/** A short amount for small labels: "KSh 950", "KSh 12.4k", "KSh 1.2M". */
export function kshShort(nKsh: number) {
  const n = nKsh * countryDef().money.perKsh;
  const a = Math.abs(n);
  const s = `${n < 0 ? '-' : ''}${sign()}${sep()}`;
  if (a >= 1_000_000_000) return `${s}${(a / 1_000_000_000).toFixed(1)}B`;
  if (a >= 1_000_000) return `${s}${(a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`;
  if (a >= 10_000) return `${s}${(a / 1000).toFixed(a >= 100_000 ? 0 : 1)}k`;
  return `${s}${amount(nKsh)}`;
}

export const num = (n: number) => fmt0.format(Math.round(n));
