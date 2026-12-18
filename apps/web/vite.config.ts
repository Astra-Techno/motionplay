import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { checkAssets, readManifest } from '../../scripts/assets.mjs';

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

export default defineConfig({
  plugins: [servePublicWasmRaw(), requireTrackingAssets(), vue()],
  resolve: {
    alias: {
      '@mp/motion-core': fileURLToPath(new URL('../../packages/motion-core/src', import.meta.url)),
    },
  },
  // Module workers (hand landmarker worker) need ES output.
  worker: { format: 'es' },
  // Havok ships its own wasm; let Vite serve it as-is instead of pre-bundling.
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
    // Games load lazily: scan them too, or the dev server reloads in the middle of a new game.
    entries: ['index.html', 'src/**/*.{ts,vue}', '../../packages/game-kit/src/**/*.{ts,vue}'],
  },
  server: {
    port: 5180,
    strictPort: true,
    // Signaling socket goes to the local server (HTTP mode, no TLS certs). The browser's Origin is preserved.
    proxy: { '/ws': { target: 'http://127.0.0.1:9443', ws: true } },
  },
  preview: { port: 4180, strictPort: true },
});
