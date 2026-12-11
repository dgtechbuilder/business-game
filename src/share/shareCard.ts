/* "Share my day": the closed day as a square picture (1080 × 1080) the player can send on WhatsApp or post, with a
   line of text and the game's link. The phone's own share sheet sends it, so the player picks where it goes and
   nothing leaves the phone without their tap; where a browser can't share files, the picture downloads instead. */

import { bizDef } from '../sim/catalog';
import { countryDef } from '../sim/region';
import { ksh, kshSigned } from '../money';
import type { DayReport } from '../state';

/** The game's own address, without the screen or any query (no player data in it). */
export const gameLink = () => `${window.location.origin}${window.location.pathname}`;

/** The text that goes with the picture. */
export function shareText(r: DayReport, town: string) {
  const best = [...r.lines].sort((a, b) => b.record.profit - a.record.profit)[0];
  const day = r.profit >= 0 ? `made ${ksh(r.profit)} profit` : `had a hard day (${kshSigned(r.profit)})`;
  const star = best && best.record.profit > 0 ? ` ${bizDef(best.id).short} led the way.` : '';
  return `Day ${r.day} in ${town}: ${day}.${star} Can you run a better town? Play Biashara Town:`;
}

const NAVY = '#0a2557';
const YELLOW = '#ffc61a';
const FONT = 'Poppins, "Biashara Icons", system-ui, sans-serif';

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Draws the card. `owner` is the name the player chose; the town keeps its country's flag. */
export function drawCard(r: DayReport, owner: string, level: number): HTMLCanvasElement {
  const S = 1080;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#8fd0ff');
  sky.addColorStop(1, '#d8955c');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, S);
  // the street: a row of shop fronts along the bottom
  const fronts = ['#e8553f', '#ffc61a', '#2fae6a', '#3b7be0', '#9a5bd8', '#f08a24'];
  for (let i = 0; i < 6; i++) {
    g.fillStyle = fronts[i];
    g.fillRect(i * 180, S - 130 - (i % 2) * 30, 180, 130 + (i % 2) * 30);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(i * 180 + 40, S - 90, 100, 60);
  }
  // the card
  g.fillStyle = 'rgba(255,255,255,0.96)';
  rounded(g, 70, 70, S - 140, S - 260, 48);
  g.fill();
  g.textAlign = 'center';
  g.fillStyle = NAVY;
  g.font = `800 76px ${FONT}`;
  g.fillText('Biashara Town', S / 2, 175);
  g.font = `600 40px ${FONT}`;
  g.fillStyle = '#4a5677';
  g.fillText(`${countryDef().flag}  ${owner}'s town · Day ${r.day} · Level ${level}`, S / 2, 235);
  // the day's profit, big
  g.fillStyle = r.profit >= 0 ? '#1d8f54' : '#c8372d';
  g.font = `800 120px ${FONT}`;
  g.fillText(kshSigned(r.profit), S / 2, 385);
  g.fillStyle = '#4a5677';
  g.font = `600 36px ${FONT}`;
  const served = r.lines.reduce((a, l) => a + l.record.served, 0);
  g.fillText(`profit today · ${served} customers served · ${ksh(r.cashAfter)} in the bank`, S / 2, 440);
  // the best three businesses
  const top = [...r.lines].sort((a, b) => b.record.profit - a.record.profit).slice(0, 3);
  g.textAlign = 'left';
  top.forEach((l, i) => {
    const y = 520 + i * 92;
    g.fillStyle = i === 0 ? '#fff4cc' : '#f1f4fa';
    rounded(g, 130, y - 58, S - 260, 78, 22);
    g.fill();
    g.fillStyle = NAVY;
    g.font = `700 42px ${FONT}`;
    g.fillText(`${bizDef(l.id).emoji}  ${bizDef(l.id).short}`, 160, y);
    g.textAlign = 'right';
    g.fillStyle = l.record.profit >= 0 ? '#1d8f54' : '#c8372d';
    g.fillText(kshSigned(l.record.profit), S - 160, y);
    g.textAlign = 'left';
  });
  // the invitation
  g.textAlign = 'center';
  g.fillStyle = NAVY;
  rounded(g, 230, 800, S - 460, 80, 40);
  g.fill();
  g.fillStyle = YELLOW;
  g.font = `800 40px ${FONT}`;
  g.fillText('Can you run a better town?', S / 2, 854);
  return c;
}

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

/** Opens the phone's share sheet with the picture, or downloads it where files can't be shared. */
export async function shareDay(r: DayReport, owner: string, level: number): Promise<ShareOutcome> {
  try {
    const canvas = drawCard(r, owner, level);
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
    if (!blob) return 'failed';
    const file = new File([blob], `biashara-town-day-${r.day}.png`, { type: 'image/png' });
    const text = shareText(r, `${owner}'s town`);
    const url = gameLink();
    const data: ShareData = { files: [file], text, url };
    if (navigator.canShare?.(data) && navigator.share) {
      try {
        await navigator.share(data);
        return 'shared';
      } catch (e) {
        return (e as Error)?.name === 'AbortError' ? 'cancelled' : 'failed';
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
