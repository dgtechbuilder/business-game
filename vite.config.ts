import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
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

// a relative base, so the same build works at https://<user>.github.io/business-game/ or any other path
export default defineConfig({
  plugins: [react(), serviceWorkerManifest()],
  define: { __BIZ_VERSION__: JSON.stringify(gameVersion()) },
  base: './',
});
