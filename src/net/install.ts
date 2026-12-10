/* Add the game to the phone's home screen, so it opens full screen like an app.
   - Android (Chrome, Edge, Samsung Internet): the browser offers an install prompt; it is held here (beforeinstallprompt)
     and shown when the player taps "Add to home screen" in Settings.
   - iPhone and iPad (Safari): there is no prompt; Settings shows the two taps that do it (Share, Add to Home Screen).
   - Already opened from the home screen: Settings says so. */

import { useSyncExternalStore } from 'react';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let held: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(f => f());

/** Opened from the home screen (or as an installed app). */
export function standalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: fullscreen)').matches || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && (navigator.maxTouchPoints ?? 0) > 1);

/** Start listening for the browser's install prompt: call once on boot. */
export function listenForInstall(onInstalled?: (how: 'prompt' | 'browser') => void) {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    held = e as InstallPrompt;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    held = null;
    changed();
    onInstalled?.('browser');
  });
}

export type InstallWay = 'installed' | 'prompt' | 'ios' | 'none';

function wayNow(): InstallWay {
  if (installed || standalone()) return 'installed';
  if (held) return 'prompt';
  if (isIos()) return 'ios';
  return 'none';
}

/** How this phone can add the game to its home screen right now. */
export const useInstallWay = () =>
  useSyncExternalStore(
    f => (listeners.add(f), () => void listeners.delete(f)),
    wayNow,
    () => 'none' as InstallWay,
  );

/** Show the browser's install prompt; answers whether the player accepted. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const p = held;
  if (!p) return 'unavailable';
  held = null;
  await p.prompt();
  const { outcome } = await p.userChoice;
  if (outcome === 'accepted') installed = true;
  changed();
  return outcome;
}
