import { expect, type Page } from '@playwright/test';
import { test } from './helpers/small';

/** Dance Twin's studio: an own song, asking before a clip, the clip itself, and saving it. */
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
});

/** A drum at 120 beats a minute, as a WAV file. */
function drums(seconds: number): Buffer {
  const rate = 8000;
  const count = rate * seconds;
  const file = Buffer.alloc(44 + count * 2);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + count * 2, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    const t = (i / rate) % 0.5;
    const v = 20000 * Math.exp(-t * 18) * Math.sin(2 * Math.PI * 70 * t);
    file.writeInt16LE(Math.round(v), 44 + i * 2);
  }
  return file;
}

async function openStudio(page: Page, source: string): Promise<void> {
  await page.goto(`/play/dance-twin?source=${source}&renderer=webgl`);
  await page.getByTestId('dt-studio').click({ timeout: 45_000 });
  await expect(page.getByTestId('st-setup')).toBeVisible();
}

test('a clip with an own song: asked first, recorded, looked at and saved', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const uploads: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') uploads.push(r.url());
  });
  await openStudio(page, 'keyboard');
  // Something without sound is refused with a reason, and our song stays.
  const file = page.getByTestId('st-file');
  await file.setInputFiles({
    name: 'photo.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.from('no sound'),
  });
  await expect(page.getByTestId('st-note')).toContainText('cannot read the sound');
  await file.setInputFiles({ name: 'My_song.wav', mimeType: 'audio/wav', buffer: drums(20) });
  await expect(page.getByTestId('st-song')).toHaveText('My song');
  await expect(page.getByTestId('st-note')).toHaveCount(0);

  await page.getByTestId('st-15').click();
  await page.getByTestId('st-record').click();
  await expect(page.getByTestId('st-consent')).toContainText('Nobody in the room is filmed');
  // The careful answer has the focus: a stray OK records nothing.
  await expect(page.getByTestId('st-no')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('st-setup')).toBeVisible();
  await page.getByTestId('st-record').click();
  await page.getByTestId('st-yes').click();
  await expect(page.getByTestId('st-live')).toBeVisible({ timeout: 20_000 });

  const video = page.getByTestId('st-video');
  await expect(video).toBeVisible({ timeout: 45_000 });
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.duration), { timeout: 10_000 })
    .toBeGreaterThan(12);
  const clip = await video.evaluate(async (v: HTMLVideoElement) => {
    const data = await (await fetch(v.src)).arrayBuffer();
    const sound = await new OfflineAudioContext(1, 1, 22_050).decodeAudioData(data);
    const samples = sound.getChannelData(0);
    let loudest = 0;
    for (const s of samples) loudest = Math.max(loudest, Math.abs(s));
    return { seconds: v.duration, shape: v.videoWidth / v.videoHeight, loudest };
  });
  expect(clip.seconds).toBeLessThan(18);
  expect(clip.shape).toBeCloseTo(16 / 9, 1);
  expect(clip.loudest).toBeGreaterThan(0.05);

  const download = page.waitForEvent('download');
  await page.getByTestId('st-save').click();
  expect((await download).suggestedFilename()).toMatch(/^motionplay-dance-twin-.*\.(mp4|webm)$/);
  await expect(page.getByTestId('st-saved')).toContainText('Saved');
  const src = await video.getAttribute('src');
  await page.getByTestId('st-again').click();
  await expect(page.getByTestId('st-setup')).toBeVisible();
  // The clip is gone from the page's memory.
  expect(
    await page.evaluate(
      (u) =>
        fetch(u!).then(
          () => true,
          () => false,
        ),
      src,
    ),
  ).toBe(false);
  await page.getByTestId('st-back').click();
  await expect(page.getByTestId('dt-start')).toBeVisible();
  expect(errors).toEqual([]);
  expect(uploads).toEqual([]);
});

test('with the camera everybody in the picture is asked, and stopping early still gives a clip', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openStudio(page, 'webcam');
  await page.getByTestId('st-camera').click();
  await page.getByTestId('st-record').click();
  await expect(page.getByTestId('st-consent')).toContainText('a parent for every child');
  await page.getByTestId('st-yes').click();
  await expect(page.getByTestId('st-count')).toBeVisible();
  await expect(page.getByTestId('st-live')).toBeVisible({ timeout: 25_000 });
  await page.waitForTimeout(2500);
  await page.getByTestId('st-stop').click();
  await expect(page.getByTestId('st-video')).toBeVisible({ timeout: 15_000 });
  // Leaving throws it away and gives the title back.
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('dt-start')).toBeVisible();
});

test('the exhibition has no studio: visitors are not filmed', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('motionplay.exhibition.v1', JSON.stringify({ on: true })),
  );
  await page.goto('/play/dance-twin?source=keyboard&renderer=webgl');
  await expect(page.getByTestId('dt-start')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('dt-studio')).toHaveCount(0);
});
