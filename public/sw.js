/* Business Game's service worker: the game opens fast on a second visit and plays with a weak or missing signal.

   The build (vite.config.ts) writes the game's file list into MANIFEST below: `files` (every build file: code,
   styles, fonts, pictures) and `public` (the files in public/, with a short hash of each).

   - Installing: the page and every file of the game are kept on the phone, two at a time, so the whole game plays
     offline after the first visit. A dropped signal costs one file, not the lot: the rest are kept on the next visit.
   - The page itself: from the network if it answers within 3 seconds (so an update shows at once), else the copy kept
     here, while the network copy keeps loading in the background for next time. Offline: the copy kept here.
   - Build files with a hash in their name (they never change) and the files in public/ (by their hash in MANIFEST):
     served from the phone with no request at all.
   - A new version keeps the files of the version before it too, so a game still open on the old version can carry
     on; anything older is cleared.
   (The same design as TemoLima's service worker, without its photo packs.) */

const MANIFEST = /*__BIZ_MANIFEST__*/ null;

const FILES = 'biz-files'; // hashed build files: never change
const PUBLIC = 'biz-public'; // public/ files, kept under their content hash
const PAGES = 'biz-pages'; // the page itself
const META = 'biz-meta';
const KNOWN_KEY = 'known.json';
const NAV_TIMEOUT = 3000;

const scope = () => self.registration.scope;
const abs = p => new URL(p, scope()).href;
const publicPath = url => {
  if (!MANIFEST) return null;
  const rel = url.href.startsWith(scope()) ? url.href.slice(scope().length).split(/[?#]/)[0] : null;
  return rel && rel in MANIFEST.public ? rel : null;
};
const publicKey = rel => `${abs(rel)}?v=${MANIFEST.public[rel]}`;
const HASHED = /-[A-Za-z0-9_-]{8}\.(?:js|css|webp|png|jpe?g|svg|avif|woff2?|ttf)$/;
const everything = () => (MANIFEST ? [...MANIFEST.files, ...Object.keys(MANIFEST.public)] : []);

/** Keep one file (by its path in MANIFEST), unless it is already kept. Errors are swallowed: a flaky link skips it. */
async function keepFile(rel) {
  try {
    const pub = publicPath(new URL(abs(rel)));
    const cache = await caches.open(pub ? PUBLIC : FILES);
    const key = pub ? publicKey(pub) : abs(rel);
    if (await cache.match(key)) return true;
    const r = await fetch(abs(rel), { cache: pub ? 'no-cache' : 'default' });
    if (!r.ok) return false;
    await cache.put(key, r);
    return true;
  } catch {
    return false;
  }
}

/** Keep a list of files, `n` at a time. */
async function keepAll(list, n) {
  let i = 0;
  const worker = async () => {
    while (i < list.length) await keepFile(list[i++]);
  };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, worker));
}

async function keepPage() {
  try {
    const page = await fetch(abs('./'), { cache: 'no-cache' });
    if (page.ok) await (await caches.open(PAGES)).put(abs('./'), page);
  } catch {
    /* offline while installing: the page is kept on the next visit */
  }
}

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      if (MANIFEST) {
        await keepPage();
        await keepAll(everything(), 2);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (![FILES, PUBLIC, PAGES, META].includes(key)) await caches.delete(key);
      if (MANIFEST) {
        const meta = await caches.open(META);
        const prev = await meta.match(KNOWN_KEY).then(r => (r ? r.json() : null)).catch(() => null);
        const now = { build: MANIFEST.build, files: MANIFEST.files.map(abs), public: Object.keys(MANIFEST.public).map(publicKey) };
        if (!prev || prev.build !== MANIFEST.build) {
          // keep this version's files and the version before's; clear anything older
          const keepFiles = new Set([...now.files, ...(prev?.files ?? [])]);
          const keepPublic = new Set([...now.public, ...(prev?.public ?? [])]);
          const files = await caches.open(FILES);
          for (const req of await files.keys()) if (!keepFiles.has(req.url)) await files.delete(req);
          const pub = await caches.open(PUBLIC);
          for (const req of await pub.keys()) if (!keepPublic.has(req.url)) await pub.delete(req);
          await meta.put(KNOWN_KEY, new Response(JSON.stringify(now), { headers: { 'Content-Type': 'application/json' } }));
        }
      }
      await self.clients.claim();
    })(),
  );
});

/* ---------------- serving ---------------- */

async function page(request) {
  const cache = await caches.open(PAGES);
  const kept = (await cache.match(request, { ignoreSearch: true })) || (await cache.match(abs('./')));
  const network = fetch(request).then(async r => {
    if (r.ok) await cache.put(abs('./'), r.clone());
    return r;
  });
  if (!kept) return network.catch(() => Response.error());
  // a slow link: the kept copy after 3 seconds; the network copy keeps loading and is kept for next time
  const late = new Promise(resolve => setTimeout(() => resolve(kept), NAV_TIMEOUT));
  return Promise.race([network.then(r => (r.ok ? r : kept), () => kept), late]);
}

async function fromPhone(request, cacheName, key) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await fetch(request);
  if (r.ok) cache.put(key, r.clone()).catch(() => {});
  return r;
}

async function networkThenPhone(request) {
  const cache = await caches.open(PUBLIC);
  try {
    const r = await fetch(request);
    if (r.ok) cache.put(request, r.clone()).catch(() => {});
    return r;
  } catch {
    return (await cache.match(request)) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // play-test pages are never cached
  if (url.searchParams.has('dev') || url.searchParams.has('fresh')) return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request));
    return;
  }
  const pub = publicPath(url);
  if (pub) {
    event.respondWith(fromPhone(request, PUBLIC, publicKey(pub)));
    return;
  }
  if (HASHED.test(url.pathname)) {
    event.respondWith(fromPhone(request, FILES, url.href.split(/[?#]/)[0]));
    return;
  }
  event.respondWith(networkThenPhone(request));
});

/* ---------------- the page's questions: how much is kept, and keep the rest ---------------- */

async function status() {
  if (!MANIFEST) return { build: null };
  const files = await caches.open(FILES);
  const pub = await caches.open(PUBLIC);
  let kept = 0;
  const list = everything().filter(p => p !== 'sw.js');
  for (const rel of list) {
    const p = publicPath(new URL(abs(rel)));
    if (p ? await pub.match(publicKey(p)) : await files.match(abs(rel))) kept++;
  }
  return { build: MANIFEST.build, kept, total: list.length };
}

let warming = null;

self.addEventListener('message', event => {
  const data = event.data || {};
  const reply = msg => event.source && event.source.postMessage(msg);
  if (data.type === 'status') {
    event.waitUntil(status().then(s => reply({ type: 'biz-status', ...s })));
    return;
  }
  if (data.type === 'warm' && MANIFEST) {
    warming ??= Promise.all([keepPage(), keepAll(everything().filter(p => p !== 'sw.js'), 3)]).finally(() => {
      warming = null;
    });
    event.waitUntil(warming.then(() => status()).then(s => reply({ type: 'biz-status', ...s })));
  }
});
