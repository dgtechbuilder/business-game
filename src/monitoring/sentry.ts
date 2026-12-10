/* Sentry: crash reports from players' phones, so a broken screen reaches the team before a tester has to report it.

   This file is tiny and loads with the first screen. The Sentry SDK itself (./sentryClient.ts) is fetched on its own
   after the game has started, so it never slows the first screen on a weak signal. Errors that happen before it
   arrives wait here and are sent once it is ready.

   - On only in the published game, and only when the build names a Sentry project (VITE_SENTRY_DSN, set by the deploy
     workflow from the repository variable SENTRY_DSN). Off in development and in the play-tests (a browser driven by
     Playwright).
   - Test sink, as for Mixpanel: localStorage 'biz-sentry-test' = '1' turns it on in any build, keeps every report on
     the page in window.__bizSentry and sends nothing (tests/sentry.spec.ts).
   - Reports carry no player: no name, no player code, no save file, no IP address (src/monitoring/sentryClient.ts). */

const online = () => navigator.onLine !== false;

const env = (import.meta as { env?: Record<string, string | boolean | undefined> }).env ?? {};
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** A made-up project for the test sink: reports never leave the page. */
const TEST_DSN = 'https://public@o0.ingest.sentry.io/0';

export const sentryTestSink = () => {
  try {
    return window.localStorage.getItem('biz-sentry-test') === '1';
  } catch {
    return false;
  }
};

/** The project to report to, or null when reporting is off for this page. */
function dsnFor(): string | null {
  if (typeof window === 'undefined') return null;
  if (sentryTestSink()) return TEST_DSN;
  if (!env.PROD || navigator.webdriver) return null;
  return str(env.VITE_SENTRY_DSN) ?? null;
}

interface Pending {
  error: unknown;
  componentStack?: string;
  handled: boolean;
}
type Reporter = (p: Pending) => void;

let reporter: Reporter | null = null;
let queue: Pending[] | null = null;
const MAX_QUEUED = 10;

/** Report an error: sent at once when the SDK is ready, kept until then (a few at most). */
export function reportError(error: unknown, componentStack?: string, handled = true) {
  if (reporter) reporter({ error, componentStack, handled });
  else if (queue && queue.length < MAX_QUEUED) queue.push({ error, componentStack, handled });
}

/** Start crash reporting (src/main.tsx, before anything else). */
export function startSentry() {
  const dsn = dsnFor();
  if (!dsn) return;
  queue = [];
  // until the SDK arrives, uncaught errors wait here (the SDK catches them itself once it is running)
  const onError = (e: ErrorEvent) => reportError(e.error ?? e.message, undefined, false);
  const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason, undefined, false);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  const load = () => {
    import('./sentryClient')
      .then(m => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
        reporter = m.startClient(dsn, dsn === TEST_DSN);
        const waiting = queue ?? [];
        queue = null;
        waiting.forEach(reporter);
      })
      .catch(() => {
        /* no signal yet: try again when it comes back (the waiting errors stay queued) */
        if (!online()) window.addEventListener('online', load, { once: true });
      });
  };
  // after the first screen has had the connection to itself
  if (document.readyState === 'complete') setTimeout(load, 1500);
  else window.addEventListener('load', () => setTimeout(load, 1500), { once: true });
}

/** React's own error hooks (createRoot options in src/main.tsx): every error a screen throws, caught or not. */
export const reactErrorHooks = {
  onUncaughtError(error: unknown, info: { componentStack?: string }) {
    reportError(error, info.componentStack, false);
    console.error(error);
  },
  onCaughtError(error: unknown, info: { componentStack?: string }) {
    // caught by an error boundary: the player saw a recovery card
    reportError(error, info.componentStack, true);
    console.error(error);
  },
  onRecoverableError(error: unknown, info: { componentStack?: string }) {
    reportError(error, info.componentStack, true);
  },
};
