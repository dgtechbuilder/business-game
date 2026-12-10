import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/* The service worker's file list (public/sw.js). After each build it is told exactly which files make up the game:
   - files: every file the build wrote (code, styles, fonts, pictures), all kept on the phone when it installs;
   - public: the files in public/ (not renamed by the build) with a short hash of each, so the service worker serves
     them from the phone and fetches one again only when it really changed.
   The build id names this version, so a new deploy replaces the old files once it is installed. */
function serviceWorkerManifest(): Plugin {
  let outDir = 'dist';
  let files: string[] = [];
  return {
    name: 'biz-sw-manifest',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    generateBundle(_o, bundle) {
      files = Object.keys(bundle).filter(n => !n.endsWith('.map') && n !== 'index.html');
    },
    closeBundle() {
      const sw = join(outDir, 'sw.js');
      if (!existsSync(sw)) return;
      const pub: Record<string, string> = {};
      const list = (dir: string): string[] => readdirSync(dir).flatMap(n => (statSync(join(dir, n)).isDirectory() ? list(join(dir, n)) : [join(dir, n)]));
      const publicDir = resolve(outDir, '..', 'public');
      for (const file of existsSync(publicDir) ? list(publicDir) : []) {
        const rel = relative(publicDir, file).replace(/\\/g, '/');
        if (rel === 'sw.js') continue;
        pub[rel] = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10);
      }
      const html = readFileSync(join(outDir, 'index.html'));
      const build = createHash('sha1').update(html).update(JSON.stringify(pub)).digest('hex').slice(0, 10);
      const text = readFileSync(sw, 'utf8').replace('/*__BIZ_MANIFEST__*/ null', JSON.stringify({ build, files, public: pub }));
      writeFileSync(sw, text);
    },
  };
}

/** The game's version for analytics (src/analytics): the package version and the commit it was built from. */
function gameVersion(): string {
  const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
  let sha = process.env.GITHUB_SHA ?? '';
  if (!sha) {
    try {
      sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      sha = '';
    }
  }
  return sha ? `${pkg.version}+${sha.slice(0, 7)}` : pkg.version;
}

/* Sentry source maps (src/monitoring): only when the deploy workflow has the Sentry token. The build then makes source
   maps, sends them to Sentry under this version, and deletes them, so crash reports show the real code and players
   never download the maps. Without the token (local builds, pull requests) nothing changes. */
function sentrySourceMaps(version: string): Plugin[] {
  const { SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT } = process.env;
  if (!SENTRY_AUTH_TOKEN || !SENTRY_ORG || !SENTRY_PROJECT) return [];
  return sentryVitePlugin({
    authToken: SENTRY_AUTH_TOKEN,
    org: SENTRY_ORG,
    project: SENTRY_PROJECT,
    release: { name: `biashara-town@${version}` },
    sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] },
    telemetry: false,
  }) as Plugin[];
}

const VERSION = gameVersion();

// a relative base, so the same build works at https://<user>.github.io/business-game/ or any other path
export default defineConfig({
  // Sentry's plugin goes last, after the service worker's file list is written
  plugins: [react(), serviceWorkerManifest(), ...sentrySourceMaps(VERSION)],
  define: { __BIZ_VERSION__: JSON.stringify(VERSION) },
  build: { sourcemap: process.env.SENTRY_AUTH_TOKEN ? 'hidden' : false },
  base: './',
});
