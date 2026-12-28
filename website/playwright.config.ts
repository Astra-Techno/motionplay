import { defineConfig } from '@playwright/test';

/**
 * The finished website in a real browser: build first (npm run build), then `npx playwright test`
 * in website/. With SITE_SERVER=http://... also a real enquiry through a set-up server (server.spec).
 */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4190',
    browserName: 'chromium',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npx vite preview',
    url: 'http://localhost:4190',
    reuseExistingServer: true,
  },
});
