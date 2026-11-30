/* Money on screen. Every amount in the game is whole Kenyan shillings (KSh), the town's currency. */

const fmt0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** "KSh 1,250", or "-KSh 300" for a loss. */
export const ksh = (n: number) => `${n < 0 ? '-' : ''}KSh ${fmt0.format(Math.abs(Math.round(n)))}`;

/** "+KSh 1,250" / "-KSh 300": a change, always signed. */
export const kshSigned = (n: number) => `${n >= 0 ? '+' : '-'}KSh ${fmt0.format(Math.abs(Math.round(n)))}`;

/** A short amount for small labels: "KSh 950", "KSh 12.4k", "KSh 1.2M". */
export function kshShort(n: number) {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1_000_000) return `${sign}KSh ${(a / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`;
  if (a >= 10_000) return `${sign}KSh ${(a / 1000).toFixed(a >= 100_000 ? 0 : 1)}k`;
  return `${sign}KSh ${fmt0.format(Math.round(a))}`;
}

export const num = (n: number) => fmt0.format(Math.round(n));
