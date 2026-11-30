/* Portraits drawn in SVG: the owner, Shangazi Neema and the customers at the counter. Flat shapes with an ink line,
   in the town's colours: headwraps (doek), braids, afros, fades, a kufi cap. Nothing to download. */

export interface Look {
  skin: string;
  hair: 'doek' | 'braids' | 'afro' | 'fade' | 'kufi' | 'bald' | 'bun';
  shirt: string;
  accent: string;
  beard?: boolean;
  glasses?: boolean;
  earrings?: boolean;
  grey?: boolean;
}

export const LOOKS: Look[] = [
  { skin: '#7a4a2a', hair: 'doek', shirt: '#1552b8', accent: '#ffc61a', earrings: true },
  { skin: '#5a3420', hair: 'fade', shirt: '#ffc61a', accent: '#1552b8' },
  { skin: '#8d5a36', hair: 'braids', shirt: '#e8562a', accent: '#ffc61a', earrings: true },
  { skin: '#3e2416', hair: 'kufi', shirt: '#f7f4ec', accent: '#1552b8', beard: true },
  { skin: '#a06a40', hair: 'afro', shirt: '#1a8a5a', accent: '#ffc61a' },
  { skin: '#6b3d22', hair: 'bald', shirt: '#0a2557', accent: '#ffc61a', glasses: true, beard: true },
];

/** Shangazi Neema: the aunt who gives you the stall, in her best doek. */
export const NEEMA: Look = { skin: '#6b3d22', hair: 'doek', shirt: '#ffc61a', accent: '#1552b8', glasses: true, earrings: true, grey: true };

const SHIRTS = ['#1552b8', '#ffc61a', '#e8562a', '#1a8a5a', '#c2185b', '#7b2fbf', '#f7f4ec', '#0a2557'];
const SKINS = ['#7a4a2a', '#5a3420', '#8d5a36', '#3e2416', '#a06a40', '#6b3d22'];
const HAIRS: Look['hair'][] = ['doek', 'braids', 'afro', 'fade', 'kufi', 'bald', 'bun'];

/** A customer's look from a number. */
export function customerLook(n: number): Look {
  const hair = HAIRS[n % HAIRS.length];
  return {
    skin: SKINS[(n * 7) % SKINS.length],
    hair,
    shirt: SHIRTS[(n * 3) % SHIRTS.length],
    accent: SHIRTS[(n * 5 + 1) % SHIRTS.length],
    beard: (hair === 'fade' || hair === 'bald' || hair === 'kufi') && n % 2 === 0,
    glasses: n % 5 === 0,
    earrings: hair === 'braids' || hair === 'doek' || hair === 'bun',
    grey: n % 9 === 0,
  };
}

const INK = '#1b1d2b';

export function Avatar({ look, size = 48, title }: { look: Look; size?: number; title?: string }) {
  const { skin, hair, shirt, accent } = look;
  const hairC = look.grey ? '#c9c9cf' : '#1b1d2b';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ display: 'block' }}>
      {/* shoulders */}
      <path d="M14 100 C16 78 30 70 50 70 C70 70 84 78 86 100 Z" fill={shirt} stroke={INK} strokeWidth="2.5" />
      <path d="M40 71 L50 84 L60 71" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
      {/* neck */}
      <rect x="43" y="58" width="14" height="14" rx="5" fill={skin} stroke={INK} strokeWidth="2.5" />
      {/* hair behind the head */}
      {hair === 'braids' && (
        <g fill={hairC} stroke={INK} strokeWidth="2">
          {[-16, -10, -4, 4, 10, 16].map(x => (
            <rect key={x} x={47 + x} y="30" width="6" height="40" rx="3" />
          ))}
        </g>
      )}
      {hair === 'afro' && <circle cx="50" cy="36" r="27" fill={hairC} stroke={INK} strokeWidth="2.5" />}
      {hair === 'bun' && <circle cx="50" cy="13" r="9" fill={hairC} stroke={INK} strokeWidth="2.5" />}
      {/* head and ears */}
      <circle cx="29" cy="44" r="5" fill={skin} stroke={INK} strokeWidth="2.5" />
      <circle cx="71" cy="44" r="5" fill={skin} stroke={INK} strokeWidth="2.5" />
      <ellipse cx="50" cy="42" rx="21" ry="23" fill={skin} stroke={INK} strokeWidth="2.5" />
      {look.earrings && (
        <g fill={accent === '#ffc61a' ? '#ffc61a' : '#ffd84d'} stroke={INK} strokeWidth="1.5">
          <circle cx="29" cy="52" r="3" />
          <circle cx="71" cy="52" r="3" />
        </g>
      )}
      {/* hair on top */}
      {hair === 'fade' && <path d="M29 38 C29 20 71 20 71 38 C66 30 34 30 29 38 Z" fill={hairC} stroke={INK} strokeWidth="2" />}
      {(hair === 'braids' || hair === 'bun') && <path d="M29 40 C27 18 73 18 71 40 C64 28 36 28 29 40 Z" fill={hairC} stroke={INK} strokeWidth="2" />}
      {hair === 'afro' && <path d="M30 36 C34 26 66 26 70 36" fill="none" stroke={INK} strokeWidth="2" />}
      {hair === 'kufi' && <path d="M30 32 C30 14 70 14 70 32 Z" fill={accent} stroke={INK} strokeWidth="2.5" />}
      {hair === 'kufi' && <path d="M33 26 H67" stroke={shirt === '#f7f4ec' ? '#1552b8' : '#f7f4ec'} strokeWidth="2" strokeDasharray="3 3" />}
      {hair === 'doek' && (
        <g stroke={INK} strokeWidth="2.5">
          <path d="M26 38 C22 12 78 12 74 38 C70 30 30 30 26 38 Z" fill={accent} />
          <path d="M60 14 C74 6 84 16 74 24 C70 18 64 16 60 14 Z" fill={accent} />
          <path d="M32 26 C44 22 58 22 70 27" fill="none" stroke={shirt} strokeWidth="3" />
        </g>
      )}
      {/* face */}
      <ellipse cx="42" cy="44" rx="2.8" ry="3.4" fill={INK} />
      <ellipse cx="58" cy="44" rx="2.8" ry="3.4" fill={INK} />
      <circle cx="43" cy="43" r="0.9" fill="#fff" />
      <circle cx="59" cy="43" r="0.9" fill="#fff" />
      <path d="M38 37 Q42 35 46 37 M54 37 Q58 35 62 37" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M43 54 Q50 60 57 54" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      {look.beard && <path d="M33 50 C36 66 64 66 67 50 C62 60 38 60 33 50 Z" fill={hairC} stroke={INK} strokeWidth="1.8" />}
      {look.beard && <path d="M43 54 Q50 59 57 54" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />}
      {look.glasses && (
        <g fill="rgba(255,255,255,0.25)" stroke={INK} strokeWidth="2">
          <circle cx="42" cy="44" r="6.5" />
          <circle cx="58" cy="44" r="6.5" />
          <path d="M48.5 44 H51.5" />
        </g>
      )}
    </svg>
  );
}
