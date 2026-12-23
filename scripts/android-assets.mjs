// Copies the web build and the pose model into the Android app (android/app/src/main/assets).
// Run after `npm run build`. The app tracks the body natively, so the browser's MediaPipe
// wasm and models are left out (about 45 MB smaller); only the pose model is copied for
// the app's own tracker. Plain Node ESM with no dependencies.

import { existsSync } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { PUBLIC_DIR, REPO_ROOT } from './assets.mjs';

const DIST = path.join(REPO_ROOT, 'apps/web/dist');
const ASSETS = path.join(REPO_ROOT, 'android/app/src/main/assets');
const MODEL = 'models/pose_landmarker_lite.task';
/** Folders of the web build that only the browser tracker needs. */
const BROWSER_TRACKING = new Set(['wasm', 'models']);

if (!existsSync(path.join(DIST, 'index.html'))) {
  console.error('No web build in apps/web/dist. Run `npm run build` first.');
  process.exit(1);
}
const model = path.join(PUBLIC_DIR, MODEL);
if (!existsSync(model)) {
  console.error(`No ${MODEL} in apps/web/public. Run \`npm run setup:assets\` first.`);
  process.exit(1);
}

await rm(ASSETS, { recursive: true, force: true });
await mkdir(path.join(ASSETS, 'models'), { recursive: true });
await cp(DIST, path.join(ASSETS, 'web'), {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(DIST, src).split(path.sep);
    return !(rel.length > 0 && BROWSER_TRACKING.has(rel[0] ?? ''));
  },
});
await cp(model, path.join(ASSETS, MODEL));
console.log(`Copied the web build and ${MODEL} into android/app/src/main/assets.`);
