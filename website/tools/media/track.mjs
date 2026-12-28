// Finds the body in a rendered film with the games' own tracker (MediaPipe pose, the same model file).
//   node website/tools/media/track.mjs <folder with 0000.png ...> [fps]     writes <folder>/pose.json
// Needs the games running at http://localhost:5180 (npm run dev -w @mp/web).
import { chromium } from '@playwright/test';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folder = process.argv[2];
const fps = Number(process.argv[3] ?? 30);
const files = readdirSync(folder)
  .filter((f) => /^\d{4}\.png$/.test(f))
  .sort();
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.route('**/film/*.png', (r) =>
  r.fulfill({
    body: readFileSync(path.join(folder, path.basename(new URL(r.request().url()).pathname))),
    contentType: 'image/png',
  }),
);
await page.goto((process.env.GAMES_URL ?? 'http://localhost:5180') + '/favicon.svg');
await page.evaluate(async () => {
  const { FilesetResolver, PoseLandmarker } = await import('/@id/@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks('/wasm');
  window.pose = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
});
const out = [];
for (const [i, f] of files.entries()) {
  const r = await page.evaluate(
    async ([f, t]) => {
      const im = new Image();
      im.src = '/film/' + f;
      await im.decode();
      const c = new OffscreenCanvas(im.width, im.height);
      c.getContext('2d').drawImage(im, 0, 0);
      const r = window.pose.detectForVideo(c, t);
      const flat = (l) => l.flatMap((p) => [p.x, p.y, p.z, p.visibility ?? 1]);
      return {
        w: im.width,
        h: im.height,
        p: r.landmarks.map(flat),
        wp: r.worldLandmarks.map(flat),
      };
    },
    [f, Math.round((i * 1000) / fps) + 1],
  );
  out.push(r);
  if (i % 60 === 0) console.log(f, r.p.length);
}
writeFileSync(path.join(folder, 'pose.json'), JSON.stringify({ fps, frames: out }));
console.log('seen in', out.filter((r) => r.p.length).length, 'of', out.length);
await browser.close();
