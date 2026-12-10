/* Mixpanel: the game's play analytics (who arrives, how far the first day gets, where players stop, how long they
   play). The same small wrapper as TemoLima's, so no screen calls the SDK itself:
   - initMixpanel() runs once on boot (src/main.tsx). The SDK is fetched on its own after the first screen, so the game
     opens no slower on a weak signal; events tracked before it arrives wait in a queue. The SDK keeps unsent events
     on the phone and retries them, so a dropped signal loses nothing.
   - mpTrack / mpRegister are all the game uses. Names are snake_case, numbers are numbers, and a property with no
     value is left out (never null or '').
   - Off until the build is given a Mixpanel project token (VITE_MIXPANEL_TOKEN; the deploy workflow passes the
     repository variable MIXPANEL_TOKEN), off with VITE_MIXPANEL=off, and off in the play-tests (a browser driven by
     Playwright), so tests never send to the real project. A test can turn on the test sink instead: localStorage
     'biz-mp-test' = '1' keeps every event in window.__bizMixpanel and sends nothing (tests/analytics.spec.ts). */

import type { Mixpanel } from 'mixpanel-browser';

type Props = Record<string, unknown>;
export interface MpEvent {
  name: string;
  props: Props;
}
declare global {
  interface Window {
    __bizMixpanel?: MpEvent[];
  }
}

const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env ?? {};
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const TOKEN = str(env.VITE_MIXPANEL_TOKEN);

/** The play-tests' sink: events are kept on the page, nothing is sent. */
export const testSink = () => {
  try {
    return window.localStorage.getItem('biz-mp-test') === '1';
  } catch {
    return false;
  }
};

type Mode = 'off' | 'live' | 'test';
let mode: Mode | null = null;
function modeOf(): Mode {
  if (mode) return mode;
  if (typeof window === 'undefined') return (mode = 'off');
  if (testSink()) return (mode = 'test');
  if (!TOKEN || str(env.VITE_MIXPANEL) === 'off' || navigator.webdriver) return (mode = 'off');
  if (consent() === 'denied') return (mode = 'off');
  return (mode = 'live');
}

/* ---------------- consent ---------------- */

/* The player is asked once, after CONSENT_AFTER screens of the game (src/analytics/Consent.tsx). Until they answer,
   analytics runs; "No thanks" opts this phone out at once (the SDK's own opt-out, kept on the phone) and nothing more
   is sent; "Allow" keeps it on. The answer is kept in localStorage 'biz-mp-consent'. */
export const CONSENT_AFTER = 7;
const CONSENT_KEY = 'biz-mp-consent';
export type Consent = 'granted' | 'denied' | null;

export function consent(): Consent {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

const consentListeners = new Set<() => void>();
export const onConsentChange = (f: () => void) => (consentListeners.add(f), () => void consentListeners.delete(f));
const consentChanged = () => consentListeners.forEach(f => f());

export function setConsent(c: 'granted' | 'denied') {
  try {
    window.localStorage.setItem(CONSENT_KEY, c);
  } catch {
    /* storage blocked: the answer holds for this visit */
  }
  const m = modeOf();
  if (c === 'denied') {
    if (m === 'test') window.__bizMixpanel?.push({ name: '$opt_out', props: {} });
    if (m === 'live') withSdk(mp => mp.opt_out_tracking());
    mode = 'off';
    queue.length = 0;
  } else if (m === 'live') withSdk(mp => mp.opt_in_tracking());
  consentChanged();
}

/** Screens of the game seen on this phone, counted until the player has answered. */
const PAGES_KEY = 'biz-mp-pages';
export function pagesSeen(): number {
  try {
    return Number(window.localStorage.getItem(PAGES_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}
export function countPage() {
  if (consent() || modeOf() === 'off') return;
  const n = pagesSeen() + 1;
  try {
    window.localStorage.setItem(PAGES_KEY, String(n));
  } catch {
    /* storage blocked: counted for this visit only */
  }
  if (n === CONSENT_AFTER) consentChanged();
}
/** Whether to ask now: enough screens seen, analytics on, and no answer yet. */
export const askConsent = () => modeOf() !== 'off' && !consent() && pagesSeen() >= CONSENT_AFTER;

/** Whether events are being recorded at all (sent, or kept for a test). */
export const mpOn = () => modeOf() !== 'off';

/* ---------------- the SDK, fetched once ---------------- */

let sdk: Mixpanel | null = null;
let loading = false;
const queue: ((m: Mixpanel) => void)[] = [];

function withSdk(fn: (m: Mixpanel) => void) {
  if (sdk) return fn(sdk);
  queue.push(fn);
}

/** Start Mixpanel: call once on boot. Later calls do nothing. */
export function initMixpanel() {
  const m = modeOf();
  if (m === 'test') {
    window.__bizMixpanel ??= [];
    return;
  }
  if (m !== 'live' || loading || !TOKEN) return;
  loading = true;
  import('mixpanel-browser/dist/mixpanel-core.cjs.js')
    .then(mod => {
      const mp = mod.default;
      mp.init(TOKEN, {
        debug: !!env.DEV,
        persistence: 'localStorage',
        // the game is one page with its own addresses (#/town…): its own screen_viewed events say where the player is
        track_pageview: false,
        // over a weak signal: send in batches, keep what failed on the phone, try again later
        batch_requests: true,
        ignore_dnt: false,
      });
      sdk = mp;
      queue.splice(0).forEach(fn => fn(mp));
    })
    .catch(() => {
      // no signal on the first visit: the SDK is fetched again on the next one; this visit's events are dropped
      loading = false;
      queue.length = 0;
    });
}

/* ---------------- what the game calls ---------------- */

/** Drop empty values: Mixpanel reads null and '' as values, so a property with nothing to say is left out. */
export function clean(props: Props): Props {
  const out: Props = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) continue;
    out[k] = v;
  }
  return out;
}

const supers: Props = {};

/** Track one event. `beacon` sends it at once by sendBeacon (for the page closing). */
export function mpTrack(name: string, props: Props = {}, beacon = false) {
  const m = modeOf();
  if (m === 'off') return;
  const p = clean(props);
  if (m === 'test') {
    window.__bizMixpanel?.push({ name, props: { ...supers, ...p } });
    return;
  }
  withSdk(mp => mp.track(name, p, beacon ? { transport: 'sendBeacon', send_immediately: true } : undefined));
}

/** Properties sent with every event from now on (super properties). */
export function mpRegister(props: Props) {
  const m = modeOf();
  if (m === 'off') return;
  const p = clean(props);
  Object.assign(supers, p);
  if (m === 'live') withSdk(mp => mp.register(p));
}
