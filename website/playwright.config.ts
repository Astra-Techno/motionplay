import { defineConfig } from '@playwright/test';

/** Another one (SITE_PORT=4193) lets two people test at the same time. */
const port = Number(process.env.SITE_PORT ?? 4190);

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
    baseURL: `http://localhost:${port}`,
    browserName: 'chromium',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npx vite preview --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
  },
});
