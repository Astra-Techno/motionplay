import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * `--mode private` makes the copy the owner looks at before anything is public: one page that needs
 * no web address of its own. The normal build is the website itself (see tools/build.mjs).
 */
export default defineConfig(({ mode, isSsrBuild }) => ({
  root: at('.'),
  base: mode === 'private' ? './' : '/',
  publicDir: isSsrBuild ? false : at('./public'),
  plugins: [vue()],
  resolve: {
    alias: {
      '@mp/motion-core': at('../packages/motion-core/src'),
      '@games': at('../apps/web/src/games'),
    },
  },
  define: {
    __PRIVATE__: JSON.stringify(mode === 'private'),
    __APP_BUILD__: (mode === 'private' && process.env.SITE_APP_BUILD) || 'null',
    __SETTINGS__: process.env.SITE_SETTINGS || '{}',
  },
  worker: { format: 'es' },
  build: {
    outDir: at(isSsrBuild ? './.prerender' : mode === 'private' ? './dist-private' : './dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    // A picture or font in the code would be loaded by everybody, also by those who never see it.
    assetsInlineLimit: 0,
    cssCodeSplit: mode !== 'private',
    rolldownOptions: {
      output: {
        // The 3D engine comes in a hundred small pieces: together they load faster. Its WebGPU
        // half stays apart, since the website draws with WebGL.
        codeSplitting: {
          groups: [
            // The owner's copy is sent file by file: few files instead of one for each page.
            ...(mode === 'private'
              ? [
                  {
                    name: 'site',
                    test: /website\/src\/(?!body|demos\/parts)|node_modules\/(@?vue)/,
                    priority: 4,
                  },
                ]
              : []),
            { name: 'load', test: /preload-helper/, priority: 3 },
            { name: 'webgpu', test: /@babylonjs.*(webgpu|WebGPU|ShadersWGSL)/, priority: 2 },
            { name: 'engine', test: /@babylonjs/, priority: 1 },
          ],
        },
      },
    },
  },
  server: {
    port: 5190,
    strictPort: true,
    fs: { allow: [at('..')] },
    // The PHP server while working: see CONTRACTS.md, 4.
    proxy: { '/api': 'http://127.0.0.1:8090', '/admin': 'http://127.0.0.1:8090' },
  },
  preview: { port: 4190, strictPort: true },
}));
