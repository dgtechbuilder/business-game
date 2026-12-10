/* The Sentry SDK, fetched on its own after the game starts (./sentry.ts). Errors only: no performance tracing, no
   session replay, no feedback widget, so the download stays small and the free plan's monthly quota lasts.

   What a report holds, and what it never holds (some players are children):
   - kept: the error and where in the code it happened, the game version, the screen, whether the phone is online, its
     connection type and memory (rough), the browser.
   - never: the player's or business owner's name, the save file, cookies, headers, request bodies, the IP address (Sentry
     works it out from the connection; the project's settings drop it, see the README), the page's query string or
     #address, console messages.
   - offline: reports wait on the phone (up to 30, in IndexedDB) and go when the signal comes back. The service worker
     (public/sw.js) only handles the game's own files, so these requests go straight to Sentry.
   - quiet: the same error is sent once in a row (the SDK's dedupe), and at most 25 reports per visit; failed downloads
     while the phone is offline are expected and are not sent. */

import {
  init,
  captureException,
  makeBrowserOfflineTransport,
  makeFetchTransport,
  withScope,
  type ErrorEvent,
  type Breadcrumb,
} from '@sentry/browser';
const online = () => navigator.onLine !== false;

declare const __BIZ_VERSION__: string;
const RELEASE = `biashara-town@${typeof __BIZ_VERSION__ === 'string' ? __BIZ_VERSION__ : 'dev'}`;

const MAX_PER_VISIT = 25;
let sent = 0;

/** Anything shaped like a UUID (an id that could point to a player). */
const UUID = /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/gi;
const scrub = (s: string | undefined) => (s ? s.replace(UUID, '[code]') : s);
/** An address without its query string and #address. */
const bare = (u: string | undefined) => (u ? u.split(/[?#]/)[0] : u);

/** A part of the game that could not download (a weak or missing signal), as browsers word it. */
const DOWNLOAD_FAILED = /dynamically imported module|Importing a module script failed|error loading dynamically imported|ChunkLoadError|Loading chunk|Failed to fetch/i;

/** The screen's first word from the #address (e.g. "settings"), never the rest of it. */
const screen = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home';

function tags(): Record<string, string> {
  const nav = navigator as Navigator & { connection?: { effectiveType?: string }; deviceMemory?: number };
  return {
    online: online() ? 'yes' : 'no',
    connection: nav.connection?.effectiveType ?? 'unknown',
    device_memory_gb: nav.deviceMemory ? String(nav.deviceMemory) : 'unknown',
    screen: screen(),
    service_worker: navigator.serviceWorker?.controller ? 'yes' : 'no',
  };
}

function beforeSend(event: ErrorEvent, testSink: boolean): ErrorEvent | null {
  const message = event.exception?.values?.map(v => `${v.type ?? ''} ${v.value ?? ''}`).join(' ') ?? event.message ?? '';
  if (!online() && DOWNLOAD_FAILED.test(message)) return null;
  if (sent >= MAX_PER_VISIT) return null;
  sent++;

  delete event.user;
  if (event.request) {
    event.request.url = bare(event.request.url);
    delete event.request.query_string;
    delete event.request.cookies;
    delete event.request.headers;
  }
  if (event.message) event.message = scrub(event.message);
  event.exception?.values?.forEach(v => {
    v.value = scrub(v.value);
  });
  event.breadcrumbs = event.breadcrumbs?.map(b => beforeBreadcrumb(b)).filter((b): b is Breadcrumb => !!b);
  // the phone's state when the error happened
  event.tags = { ...event.tags, ...tags() };

  if (testSink) {
    const w = window as unknown as { __bizSentry?: ErrorEvent[] };
    (w.__bizSentry ??= []).push(event);
    return null;
  }
  return event;
}

function beforeBreadcrumb(b: Breadcrumb): Breadcrumb | null {
  if (b.category === 'console') return null;
  if (b.message) b.message = scrub(b.message);
  if (b.data) {
    for (const k of ['url', 'from', 'to']) if (typeof b.data[k] === 'string') b.data[k] = bare(b.data[k] as string);
  }
  return b;
}

/** Start the SDK; returns the function that reports one error. */
export function startClient(dsn: string, testSink: boolean) {
  init({
    dsn,
    release: RELEASE,
    environment: testSink ? 'test' : 'production',
    transport: makeBrowserOfflineTransport(makeFetchTransport),
    // the offline queue keeps up to 30 reports (the SDK's default) and sends them when the game next opens online
    transportOptions: { flushAtStartup: true } as Record<string, unknown>,
    // nothing about the player: no user, cookies, headers, bodies or query strings
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    tracesSampleRate: 0,
    // no session tracking: one less request on every visit for players on a data bundle
    integrations: all => all.filter(i => i.name !== 'BrowserSession'),
    maxBreadcrumbs: 30,
    ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
    beforeSend: e => beforeSend(e, testSink),
    beforeBreadcrumb,
  });
  return ({ error, componentStack, handled }: { error: unknown; componentStack?: string; handled: boolean }) => {
    withScope(scope => {
      if (componentStack) scope.setContext('react', { componentStack });
      scope.setTag('handled', handled ? 'yes' : 'no');
      captureException(error, { mechanism: { handled, type: componentStack ? 'react' : 'generic' } });
    });
  };
}
