import { expect } from '@playwright/test';
import { test } from './helpers/small';

/** A recorded line is played by the game itself. The recording here is a tone, not a voice. */
const FIRST_LINE = { cricket: 'start', 'dance-twin': 'dance', skybound: 'run' } as const;

for (const [game, line] of Object.entries(FIRST_LINE)) {
  test(`${game} plays the recording of its first line, in Tamil and to its end`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.route(`**/src/games/${game}/voice.ts*`, (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `export const voiceClips = { en: {}, ta: { ${line}: '/test-tone.mp3' } };`,
      }),
    );
    await page.route('**/test-tone.mp3', (route) =>
      route.fulfill({ contentType: 'audio/mpeg', path: 'tests/e2e/helpers/tone.mp3' }),
    );
    await page.addInitScript(() => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        const name = this.src.split('/').at(-1) ?? '';
        this.addEventListener('ended', () => heard.push(`${name} ${this.duration > 0.3}`));
        return play.call(this);
      };
    });
    await page.goto(`/play/${game}?source=keyboard&renderer=webgl`);
    await expect(page.locator('[data-testid$="-start"]').first()).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press('Enter');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { heard: string[] }).heard), {
        timeout: 60_000,
      })
      .toContain('test-tone.mp3 true');
  });
}
