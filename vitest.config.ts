import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  // Lets jsdom tests mount the games' screens (.vue files).
  plugins: [vue()],
  resolve: {
    alias: {
      '@mp/motion-core': fileURLToPath(new URL('./packages/motion-core/src', import.meta.url)),
      // The website shows the real games.
      '@games': fileURLToPath(new URL('./apps/web/src/games', import.meta.url)),
    },
  },
  define: { __PRIVATE__: 'false', __SETTINGS__: '{}' },
  test: {
    include: [
      'tests/unit/**/*.test.ts',
      'tests/integration/**/*.test.ts',
      'packages/*/test/**/*.test.ts',
    ],
    environment: 'node',
    // Web tests opt into jsdom with: // @vitest-environment jsdom
  },
});
