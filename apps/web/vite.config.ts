import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';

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

export default defineConfig({
  plugins: [servePublicWasmRaw(), vue()],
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
