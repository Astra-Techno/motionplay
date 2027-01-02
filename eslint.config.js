import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-tv/**',
      'website/dist-private/**',
      'website/.prerender/**',
      'website/public/tracking/**',
      'android/app/src/main/assets/**',
      'android/**/build/**',
      'apps/web/public/wasm/**',
      '**/node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // Games use the public kit only, so the kit can change inside without breaking them.
    files: ['apps/web/src/games/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['@mp/game-kit/*', '@mp/motion-core', '@mp/motion-core/*', '**/packages/**'] },
      ],
    },
  },
  prettier,
);
