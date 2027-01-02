import { defineConfig } from '@playwright/test';

/** Dev server port. Ironman uses 5173, so this platform uses 5180 to run side by side. */
const PORT = 5180;
/** Production server (built web + `npm start`, HTTP localhost mode) used by the pairing project. */
const PROD_PORT = 4555;
/** A second production server whose unpaired rooms expire after a few seconds (room renewal). */
const SHORT_TTL_PORT = 4556;
const SHORT_TTL_SECONDS = 6;
/** Specs that need the real server (signaling + WebRTC) or the built app, and a fake camera. */
const PROD_SPECS = /(pairing|camera-errors|load-size)\.spec\.ts/;
const SHORT_TTL_SPECS = /room-renewal\.spec\.ts/;
const prodUse = {
  browserName: 'chromium' as const,
  viewport: { width: 1280, height: 720 },
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Full Chromium uses the Windows graphics stack for Babylon and MediaPipe.
    ...(process.platform === 'win32' ? { channel: 'chromium' } : {}),
  },
  webServer: [
    {
      command: 'npm run dev -w @mp/web',
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    {
      // Serves the built web app and the signaling socket from one origin, exactly as in production.
      command: 'npm run build && npm start',
      url: `http://localhost:${PROD_PORT}/healthz`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: { PORT: String(PROD_PORT), TLS_CERT: '', TLS_KEY: '', LAN_HOST: '' },
    },
    {
      // Same build (web servers start in order, so the build above has finished), short room TTL.
      command: 'npm start',
      url: `http://localhost:${SHORT_TTL_PORT}/healthz`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(SHORT_TTL_PORT),
        ROOM_TTL_SECONDS: String(SHORT_TTL_SECONDS),
        TLS_CERT: '',
        TLS_KEY: '',
        LAN_HOST: '',
      },
    },
  ],
  projects: [
    {
      name: 'chromium-720p',
      testIgnore: [PROD_SPECS, SHORT_TTL_SPECS],
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
        permissions: ['camera'],
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
    {
      name: 'pairing-prod',
      testMatch: PROD_SPECS,
      fullyParallel: false,
      use: { ...prodUse, baseURL: `http://localhost:${PROD_PORT}` },
    },
    {
      name: 'pairing-short-ttl',
      testMatch: SHORT_TTL_SPECS,
      fullyParallel: false,
      use: { ...prodUse, baseURL: `http://localhost:${SHORT_TTL_PORT}` },
    },
  ],
});
