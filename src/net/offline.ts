/* The page's side of the service worker (public/sw.js): register it, and ask how much of the game is kept on the
   phone, so Settings can say whether the game is ready to play with no signal. The service worker keeps the whole
   game when it installs (the first visit); "Download again" in Settings asks it to fill any gaps a dropped signal
   left. */

import { useEffect, useState } from 'react';

export interface KeptStatus {
  build: string | null;
  kept?: number;
  total?: number;
}

const supported = () => import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator;

/** Register the service worker (the published game only, never in development). */
export function registerServiceWorker() {
  if (!supported()) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* not available (private mode, an old browser): the game works without it */
    });
  });
}

async function worker(): Promise<ServiceWorker | null> {
  if (!supported()) return null;
  try {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<null>(r => window.setTimeout(() => r(null), 4000))]);
    return reg?.active ?? null;
  } catch {
    return null;
  }
}

/** Ask the service worker; `type` 'status' answers at once, 'warm' answers once the missing files are kept. */
async function ask(type: 'status' | 'warm', wait: number): Promise<KeptStatus | null> {
  const w = await worker();
  if (!w) return null;
  return new Promise(resolve => {
    const on = (e: MessageEvent) => {
      if (e.data?.type !== 'biz-status') return;
      navigator.serviceWorker.removeEventListener('message', on);
      resolve(e.data as KeptStatus);
    };
    navigator.serviceWorker.addEventListener('message', on);
    w.postMessage({ type });
    window.setTimeout(() => resolve(null), wait);
  });
}

/** How much of the game is kept on the phone (null: no service worker here, e.g. in development). */
export const keptStatus = () => ask('status', 6000);
/** Keep whatever is missing; answers with the new status. */
export const warmGame = () => ask('warm', 120_000);

export type OfflineState = 'unsupported' | 'checking' | 'ready' | 'partial' | 'downloading';

/** Whether the game is ready to play offline, for Settings. */
export function useOffline() {
  const [st, setSt] = useState<{ state: OfflineState; kept?: number; total?: number }>({ state: supported() ? 'checking' : 'unsupported' });
  const read = (s: KeptStatus | null) => {
    if (!s || !s.build || s.total === undefined) return setSt({ state: 'unsupported' });
    setSt({ state: s.kept === s.total ? 'ready' : 'partial', kept: s.kept, total: s.total });
  };
  useEffect(() => {
    if (!supported()) return;
    let live = true;
    void keptStatus().then(s => live && read(s));
    return () => {
      live = false;
    };
  }, []);
  const download = () => {
    setSt(p => ({ ...p, state: 'downloading' }));
    void warmGame().then(read);
  };
  return { ...st, download };
}
