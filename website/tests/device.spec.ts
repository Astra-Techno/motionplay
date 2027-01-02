/** The smart download page: which device is looking, and the one install path it is shown. */
import { expect, test } from '@playwright/test';
import { assessTv, chromiumVersion, detectDevice, formatReport } from '../src/lib/device';

const UA = {
  androidTv:
    'Mozilla/5.0 (Linux; Android TV 12; BRAVIA 4K VH2) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36',
  androidTvPlain:
    'Mozilla/5.0 (Linux; Android 11; MiTV-MOOQ0 Build/RP1A) AppleWebKit/537.36 Chrome/94.0.0.0 Safari/537.36',
  lg: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.128 Safari/537.36 WebAppManager',
  samsung:
    'Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.31 TV Safari/537.36',
  phone:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};

test('the device matrix', () => {
  expect(detectDevice(UA.androidTv)).toBe('android-tv');
  expect(detectDevice(UA.androidTvPlain, { screenWidth: 1920 })).toBe('android-tv');
  expect(detectDevice(UA.lg)).toBe('lg-webos');
  expect(detectDevice(UA.samsung)).toBe('samsung-tizen');
  expect(detectDevice(UA.phone)).toBe('android-phone');
  expect(detectDevice(UA.iphone)).toBe('iphone');
  expect(detectDevice(UA.ipadDesktop, { maxTouchPoints: 5 })).toBe('iphone');
  expect(detectDevice(UA.ipadDesktop, { maxTouchPoints: 0 })).toBe('pc-other');
  expect(detectDevice(UA.pc)).toBe('pc-other');
  expect(detectDevice('')).toBe('pc-other');
  // A packaged app knows itself even when its user agent says little.
  expect(detectDevice(UA.pc, { hasWebOS: true })).toBe('lg-webos');
  expect(detectDevice(UA.pc, { hasTizen: true })).toBe('samsung-tizen');
  // Android without "Mobile" on a small screen is a tablet, called a phone: same APK, same steps.
  expect(
    detectDevice(
      'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      {
        screenWidth: 800,
      },
    ),
  ).toBe('android-phone');
});

test('the chromium version and the chrome94 floor', () => {
  expect(chromiumVersion(UA.lg)).toBe(94);
  expect(chromiumVersion(UA.samsung)).toBe(94);
  expect(chromiumVersion(UA.iphone)).toBeNull();
  expect(chromiumVersion('')).toBeNull();
  expect(assessTv(94, true)).toBe('pass');
  expect(assessTv(120, true)).toBe('pass');
  expect(assessTv(87, true)).toBe('fail');
  expect(assessTv(120, false)).toBe('fail');
  expect(assessTv(null, true)).toBe('unknown');
  expect(assessTv(null, false)).toBe('fail');
});

test('the copyable report', () => {
  const text = formatReport({
    device: 'lg-webos',
    userAgent: UA.lg,
    screen: '1920 x 1080',
    window: '1920 x 1080 (pixel ratio 1)',
    chromium: 94,
    webgl2: true,
    renderer: 'Mali-G52',
    webgpu: false,
    camera: false,
    storage: true,
    language: 'en-IN',
    online: true,
  });
  expect(text).toContain('Device: lg-webos');
  expect(text).toContain('Verdict: pass');
  expect(text).toContain('Graphics: Mali-G52');
  expect(text).toContain(UA.lg);
});

const shown = [
  ['android-tv', UA.androidTv, 'Download the app for this TV', true],
  ['android-phone', UA.phone, 'Download the app for this phone', true],
  ['lg-webos', UA.lg, 'Coming to the LG Content Store', false],
  ['samsung-tizen', UA.samsung, 'Coming to Samsung Apps', false],
  ['iphone', UA.iphone, 'The app cannot be installed here', false],
  ['pc-other', UA.pc, 'Open the short address on your TV or phone', true],
] as const;

for (const [kind, userAgent, title, apk] of shown) {
  test(`/app shows the ${kind} path`, async ({ browser }) => {
    const context = await browser.newContext({ userAgent, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto('/app/');
    const smart = page.getByTestId('smart-get');
    await expect(smart).toHaveAttribute('data-device', kind);
    await expect(smart).toContainText(title);
    // Exactly one path: the Android file is offered only where it can be installed.
    await expect(page.getByTestId('smart-download')).toHaveCount(apk ? 1 : 0);
    await context.close();
  });
}

test('an LG TV is told honestly, and in Tamil too', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent: UA.lg,
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();
  await page.goto('/download/');
  await expect(page.getByTestId('smart-get')).toContainText('not in the LG Content Store yet');
  await expect(page.getByTestId('smart-get')).toContainText('movenwow.com/app');
  // The hero does not offer the Android file to a TV that cannot run it.
  await expect(page.getByTestId('download')).toHaveCount(0);
  await page.goto('/ta/app/');
  await expect(page.getByTestId('smart-get')).toHaveAttribute('data-device', 'lg-webos');
  await expect(page.getByTestId('smart-get')).toContainText('LG Content Store');
  await context.close();
});

test('the TV test reports this browser and gives a copyable report', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent: UA.samsung,
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();
  await page.goto('/app/tv-test/');
  await expect(page.getByTestId('tv-verdict')).toBeVisible();
  await expect(page.getByTestId('tv-rows')).toContainText('Samsung');
  await expect(page.getByTestId('tv-rows')).toContainText('94');
  const report = page.getByTestId('tv-report');
  await expect(report).toHaveValue(/MoveNWow TV test/);
  await expect(report).toHaveValue(/Device: samsung-tizen/);
  await expect(report).toHaveValue(/Chromium: 94/);
  await context.close();
});
