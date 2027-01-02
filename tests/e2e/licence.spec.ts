import { expect, test, type Page } from '@playwright/test';
import { TV } from './helpers/tv';

/** The licence page with a stand-in for the Android app, and only the keys of a TV remote. */
const DAY = 86_400_000;
const CODE = 'K7QM-2XRP-9FHT-W3LC';

async function app(page: Page, state: object, knows = true): Promise<void> {
  await page.addInitScript(
    ({ state, knows, code, until }) => {
      const listeners: ((e: { data: string }) => void)[] = [];
      let now: object = { state: 'demo', code, ...state };
      const tell = (more: object = {}): void =>
        listeners.forEach((l) => l({ data: JSON.stringify({ t: 'licence', ...now, ...more }) }));
      Object.assign(window, {
        MotionPlayNative: {
          addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
          postMessage(raw: string) {
            const m = JSON.parse(raw) as { t: string; do?: string; id?: number; text?: string };
            if (m.t !== 'licence' || !knows) return;
            if (m.do !== 'use') return tell();
            if (m.text !== 'MPLIC1.a.b.c') return tell({ id: m.id, problem: 'other_device' });
            now = {
              state: 'ok',
              code,
              until,
              number: 'MP-2027-0001',
              kind: 'studio',
              holder: 'Sivakasi Play Studio',
              stations: 1,
              features: ['studio_sessions', 'billing', 'queue'],
              games: ['cricket', 'skybound'],
            };
            tell({ id: m.id });
          },
        },
      });
    },
    { state, knows, code: CODE, until: Date.now() + 200 * DAY },
  );
}

test.use({ viewport: TV, permissions: [] });

test('from the demo to a licence, with a remote', async ({ page }) => {
  await app(page, { until: Date.now() + 9 * DAY - 1000 });
  await page.goto('/');
  await expect(page.getByTestId('demo-sign')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByTestId('licence-row')).toContainText('Demo, 9 days left');
  await page.getByTestId('settings-licence').click();
  await expect(page.getByTestId('device-code')).toHaveText(CODE);
  await expect(page.getByAltText('The device code as a QR code')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('licence-input')).toBeFocused();
  await page.keyboard.type('MPLIC1.x');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('licence-note')).toContainText('for another device');
  await expect(page.getByTestId('licence-title')).toHaveText('Demo, 9 days left');
  await page.getByTestId('licence-input').fill('MPLIC1.a.\n b.c ');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('licence-enter')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('licence-title')).toHaveText('The licence is valid');
  await expect(page.getByTestId('demo-sign')).toHaveCount(0);
  await expect(page.getByText('Studio: Sivakasi Play Studio, MP-2027-0001')).toBeVisible();
  await expect(page.getByText(/Paid sessions with: .*Skybound/)).toBeVisible();
  await expect(page.getByText('School classes: not in this licence')).toBeVisible();
});

test('a licence from a file, and words for its end', async ({ page }) => {
  await app(page, { state: 'ended', until: Date.now() - DAY });
  await page.goto('/licence');
  await expect(page.getByTestId('licence-title')).toHaveText('The demo is over');
  await expect(page.getByTestId('licence-text')).toContainText('Free play');
  const file = {
    name: 'licence.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('MPLIC1.a.b.c\n'),
  };
  await page.getByTestId('licence-file').setInputFiles(file);
  await expect(page.getByTestId('licence-title')).toHaveText('The licence is valid');
});

test('a version without licences does not speak of them', async ({ page }) => {
  await app(page, {}, false);
  await page.goto('/settings');
  await expect(page.getByTestId('settings')).toBeVisible();
  await expect(page.getByTestId('licence-row')).toHaveCount(0);
  await expect(page.getByTestId('demo-sign')).toHaveCount(0);
});
