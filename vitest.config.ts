import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@mp/motion-core': fileURLToPath(new URL('./packages/motion-core/src', import.meta.url)),
    },
  },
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
