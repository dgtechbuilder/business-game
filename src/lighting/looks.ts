/* The town's lighting looks: four ways to light Biashara Town, chosen in Settings and kept on the phone. This file is
   the table and the saved choice only (no three.js, so the tests read it without a browser); src/lighting/apply.ts
   turns a look into lights, shadows, rim, glow and fog on the 3D town.

   The same four looks, with the same ids, labels and order, are in every Kunta Content web game:
     flat  Flat        even light, no shading, no shadows, no rim, no glow, no fog (the cheapest)
     key   Key light   one strong sun from one side with cast shadows: the town as it has always looked (the default)
     rim   Fill + rim  soft light from both sides, gentle shadows, and a warm rim of light round the edges
     glow  Glow + fog  signs, windows, lamps and grills glow, and a warm haze tints the far end of the street */

export type LightingId = 'flat' | 'key' | 'rim' | 'glow';

export interface LightingLook {
  id: LightingId;
  label: string;
  /** a short line for Settings */
  note: string;
  /** light from everywhere: a sky/ground hemisphere light, or a flat ambient light when ground is null */
  ambient: { color: string; ground: string | null; intensity: number };
  /** the main light (the sun); dir points from the town towards the light */
  key: { color: string; intensity: number; dir: [number, number, number]; shadows: boolean } | null;
  /** a soft light from the other side, with no shadows */
  fill: { color: string; intensity: number; dir: [number, number, number] } | null;
  /** the edge light: how strong, in what colour, and how far in from the edge it reaches (0 to 1) */
  rim: { color: string; intensity: number; width: number } | null;
  /** how brightly the glowing things glow (0: not at all) */
  glow: { strength: number };
  /** distance haze: tint is mixed into the sky colour by `mix`; near and far in metres; density for exponential fog */
  fog: { color: string; mix: number; near: number; far: number; density: number } | null;
}

/** The sun as the town has always had it (src/town/engine.ts before the looks): kept exactly for Key light. */
const SUN: [number, number, number] = [25, 50, 30];

export const LIGHTING_LOOKS: readonly LightingLook[] = [
  {
    id: 'flat',
    label: 'Flat',
    note: 'Even light, no shadows: the clearest and quickest',
    ambient: { color: '#ffffff', ground: null, intensity: 3.1 },
    key: null,
    fill: null,
    rim: null,
    glow: { strength: 0 },
    fog: null,
  },
  {
    id: 'key',
    label: 'Key light',
    note: 'A strong sun from one side, with shadows',
    ambient: { color: '#d8ecff', ground: '#c48a5a', intensity: 1.25 },
    key: { color: '#fff3dc', intensity: 2.1, dir: SUN, shadows: true },
    fill: null,
    rim: null,
    glow: { strength: 0 },
    fog: { color: '#8fd0ff', mix: 0, near: 70, far: 150, density: 0 },
  },
  {
    id: 'rim',
    label: 'Fill + rim',
    note: 'Soft light from both sides and a bright edge',
    ambient: { color: '#e4f1ff', ground: '#d6a27a', intensity: 1.7 },
    key: { color: '#fff3dc', intensity: 1.35, dir: SUN, shadows: true },
    fill: { color: '#cfe4ff', intensity: 0.75, dir: [-30, 22, 18] },
    rim: { color: '#ffe0a3', intensity: 0.6, width: 0.42 },
    glow: { strength: 0 },
    fog: { color: '#8fd0ff', mix: 0, near: 70, far: 150, density: 0 },
  },
  {
    id: 'glow',
    label: 'Glow + fog',
    note: 'Glowing signs and lamps, a warm haze far off',
    ambient: { color: '#d8e6ff', ground: '#c48a5a', intensity: 1.15 },
    key: { color: '#ffe9c7', intensity: 1.8, dir: SUN, shadows: true },
    fill: null,
    rim: null,
    glow: { strength: 1 },
    fog: { color: '#ffd7a6', mix: 0.4, near: 42, far: 128, density: 0 },
  },
];

export const LIGHTING_IDS = LIGHTING_LOOKS.map(l => l.id) as readonly LightingId[];
/** Key light: the town lit as it always was (one sun, shadows, the far haze), so nothing changes until a player picks. */
export const DEFAULT_LIGHTING: LightingId = 'key';
/** Kept on the phone next to the game's other small keys (biz-mp-consent, biz-sentry-test). */
export const LIGHTING_KEY = 'biz-lighting';

export const isLighting = (x: unknown): x is LightingId => typeof x === 'string' && (LIGHTING_IDS as readonly string[]).includes(x);
export const lightingLook = (id: LightingId): LightingLook => LIGHTING_LOOKS.find(l => l.id === id) ?? LIGHTING_LOOKS.find(l => l.id === DEFAULT_LIGHTING)!;
/** The look after this one, in the order of the table (for a button that cycles). */
export const nextLighting = (id: LightingId): LightingId => LIGHTING_IDS[(LIGHTING_IDS.indexOf(id) + 1) % LIGHTING_IDS.length];

function store(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

/** The look saved on this phone; the default when none is saved or the saved one is not a look. */
export function getLighting(): LightingId {
  try {
    const v = store()?.getItem(LIGHTING_KEY);
    return isLighting(v) ? v : DEFAULT_LIGHTING;
  } catch {
    return DEFAULT_LIGHTING;
  }
}

/** Saves a look on this phone and returns the look in use (the default for an id that is not a look). */
export function setLighting(id: LightingId): LightingId {
  const look = isLighting(id) ? id : DEFAULT_LIGHTING;
  try {
    store()?.setItem(LIGHTING_KEY, look);
  } catch {
    /* private mode or storage blocked: the look holds until the game is closed */
  }
  return look;
}

/** A phone with little memory or few cores: Glow + fog draws no halos and the shadow maps are smaller. */
export function isLowEnd(): boolean {
  const nav = (globalThis as { navigator?: Navigator & { deviceMemory?: number } }).navigator;
  if (!nav) return false;
  return (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 2);
}
