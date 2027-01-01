import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { OUT, ports } from './addresses';

const pictures = (what: string, dependencies: string[] = []) => ({
  name: `pictures-${what}`,
  testDir: 'pictures',
  testMatch: `${what}.spec.ts`,
  // First whether the check that looks at every page sees what it has to.
  dependencies: ['check', ...dependencies],
});

/**
 * The accounts as people meet them: the app, the website, the dashboard, a real server with a real database, mail
 * that lies in files and a Google that only pretends.
 *
 *   node tests/accounts/build.mjs
 *   TEST_DB_NAME=site_test TEST_DB_PASSWORD=... npx playwright test -c tests/accounts --project=whole
 *
 * The database is EMPTIED. Projects: whole, team (after whole: it changes settings for everybody) and the pictures.
 */
export default defineConfig({
  testDir: '.',
  outputDir: fileURLToPath(new URL('results/', OUT)),
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    browserName: 'chromium',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    // No graphics card on the test computers, and the arrows of a remote as in Android's web view.
    launchOptions: {
      args: [
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--enable-spatial-navigation',
      ],
    },
  },
  webServer: {
    command: 'node servers.mjs',
    url: `http://localhost:${ports.ready}`,
    reuseExistingServer: !process.env['CI'],
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    timeout: 90_000,
    stdout: 'pipe',
  },
  projects: [
    { name: 'whole', testDir: 'whole' },
    { name: 'team', testDir: 'team', fullyParallel: false },
    { name: 'check', testDir: 'pictures', testMatch: 'check.spec.ts' },
    { name: 'show-app', testDir: 'pictures', testMatch: 'app.setup.ts' },
    pictures('app', ['show-app']),
    pictures('website'),
    { name: 'show-dashboard', testDir: 'pictures', testMatch: 'dashboard.setup.ts' },
    pictures('dashboard', ['show-dashboard']),
  ],
});
