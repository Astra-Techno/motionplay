import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { cp, readFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';
import process from 'node:process';
import type { Plugin } from 'vite';
import { checkAssets, readManifest } from '../../scripts/assets.mjs';
import { loadConfig } from '../server/src/config.ts';
import { createServer, type RunningServer } from '../server/src/index.ts';

/** Keep pairing local to this Vite instance, independent of any LAN/hosted server. */
function devPairing(): Plugin {
  let pairing: RunningServer | undefined;
  return {
    name: 'mp-dev-pairing',
    apply: 'serve',
    async configureServer(server) {
      // A private loopback port avoids conflicts with npm start. Never inherit
      // deployment settings, TLS keys or diagnostics from the developer's env.
      const config = loadConfig({ PORT: '0' }, { useDotEnv: false });
      pairing = await createServer(config, { diagLogPath: '' }).start();
      const target = `http://127.0.0.1:${pairing.port}`;
      // Vite installs its proxies after configureServer. Keep the browser Origin
      // for the signaling allow-list and leave Vite's own HMR socket alone.
      server.config.server.proxy = {
        ...server.config.server.proxy,
        '^/ws(?:[?]|$)': { target, ws: true },
        '^/api/pairing-origin(?:[?]|$)': target,
      };
      // Clean up the embedded loopback pairing server when the dev server closes
      // (fixes lingering child processes on Windows after Playwright / Ctrl+C).
      server.httpServer?.once('close', () => {
        const running = pairing;
        pairing = undefined;
        void running?.close();
      });
    },
    async closeBundle() {
      const running = pairing;
      pairing = undefined;
      await running?.close();
    },
  };
}

/**
 * Dev only: MediaPipe's module worker does `import('/wasm/*.js')`, which Vite
 * refuses for files in /public. Serve those vendored files untouched so the
 * landmarker worker also works in dev (the production build serves them as-is).
 */
function servePublicWasmRaw(): Plugin {
  const dir = fileURLToPath(new URL('./public/wasm/', import.meta.url));
  return {
    name: 'mp-serve-public-wasm-raw',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0] ?? '';
        if (!path.startsWith('/wasm/') || !path.endsWith('.js') || path.includes('..'))
          return next();
        try {
          const body = await readFile(dir + path.slice('/wasm/'.length));
          res.setHeader('Content-Type', 'text/javascript');
          res.end(body);
        } catch {
          next();
        }
      });
    },
  };
}

/**
 * Build only: refuse to build without the MediaPipe wasm and tracking models that
 * scripts/asset-manifest.json lists. Without them a build looks fine and only breaks
 * when the camera opens, so a deploy must fail here instead.
 */
function requireTrackingAssets(): Plugin {
  let publicDir = '';
  return {
    name: 'mp-require-tracking-assets',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    async buildStart() {
      const manifest = await readManifest();
      if (!manifest)
        throw new Error(
          'scripts/asset-manifest.json is missing, so the tracking assets cannot be checked.',
        );
      const problems = await checkAssets({ publicDir, manifest });
      if (problems.length > 0) {
        throw new Error(
          'Tracking assets are missing or wrong, so the camera games would not work:\n' +
            problems.map((p) => `  - ${p}`).join('\n') +
            '\nRun `npm run setup:assets` (from the repo root), then build again.',
        );
      }
    },
  };
}

/**
 * Build only: a build that was given another account server (VITE_ACCOUNTS_API) writes the address
 * down, because apps/server has to allow exactly that one in its content security policy. Every other
 * build has no such file, and the server reads config/accounts.json as before.
 */
function noteAccountsAddress(): Plugin {
  let api = '';
  return {
    name: 'mp-note-accounts-address',
    apply: 'build',
    configResolved(config) {
      api = String(config.env['VITE_ACCOUNTS_API'] ?? '');
    },
    generateBundle() {
      if (api)
        this.emitFile({
          type: 'asset',
          fileName: 'accounts-address.json',
          source: JSON.stringify({ api }),
        });
    },
  };
}

/**
 * TV build only: the phone does the tracking, so the TV payload must not carry
 * the MediaPipe wasm or models (~42 MB in public/wasm + public/models). Vite
 * copies the public dir wholesale or not at all, so the TV build turns that
 * copy off (`publicDir: false`) and this plugin copies everything else in
 * public/ across, keeping future public files (icons, manifests) working.
 */
function tvPublicAssets(): Plugin {
  const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
  let outDir = '';
  return {
    name: 'mp-tv-public-assets',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      await cp(publicDir, outDir, {
        recursive: true,
        filter: (src) => {
          const top = relative(publicDir, src).split(sep)[0];
          return top !== 'wasm' && top !== 'models';
        },
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // The TV build (`vite build --mode tv`, or VITE_TV=1): one hosted payload for
  // LG webOS and Samsung Tizen TVs from 2023 on, whose frozen Chromium is 94.
  // It targets chrome94, lands in dist-tv and leaves the tracking assets out
  // (the paired phone tracks). The normal build is unchanged.
  const tv = mode === 'tv' || process.env['VITE_TV'] === '1' || process.env['VITE_TV'] === 'true';
  return {
    plugins: [
      devPairing(),
      servePublicWasmRaw(),
      // The TV build ships without tracking assets on purpose; only the
      // normal build must refuse to ship without them.
      ...(tv ? [tvPublicAssets()] : [requireTrackingAssets()]),
      noteAccountsAddress(),
      vue(),
    ],
    ...(tv ? { publicDir: false as const } : {}),
    resolve: {
      alias: {
        '@mp/motion-core': fileURLToPath(
          new URL('../../packages/motion-core/src', import.meta.url),
        ),
      },
    },
    // Module workers (hand landmarker worker) need ES output.
    worker: { format: 'es' },
    build: {
      // Sounds stay files: an inlined `data:` address cannot be fetched under the server's content
      // security policy, so small sounds would be silent there.
      assetsInlineLimit: (file: string) => (/\.(ogg|wav|mp3|m4a)$/i.test(file) ? false : undefined),
      ...(tv
        ? {
            // 2023 LG/Samsung TVs run Chromium 94; syntax and CSS must fit it.
            // scripts/tv-scan.mjs checks the output stays inside that floor.
            target: 'chrome94',
            cssTarget: 'chrome94',
            outDir: 'dist-tv',
          }
        : {}),
    },
    // Havok ships its own wasm; let Vite serve it as-is instead of pre-bundling.
    optimizeDeps: {
      exclude: ['@babylonjs/havok'],
      // Games load lazily: scan them too, or the dev server reloads in the middle of a new game.
      entries: ['index.html', 'src/**/*.{ts,vue}', '../../packages/game-kit/src/**/*.{ts,vue}'],
    },
    server: {
      port: 5180,
      strictPort: true,
    },
    preview: { port: 4180, strictPort: true },
  };
});
