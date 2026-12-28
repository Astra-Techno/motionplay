// The body tracker's files (the same ones the games use) for the pages with a camera.
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.resolve(root, '../apps/web/public');
const files = [
  'wasm/vision_wasm_internal.js',
  'wasm/vision_wasm_internal.wasm',
  'wasm/vision_wasm_module_internal.js',
  'wasm/vision_wasm_module_internal.wasm',
  'models/pose_landmarker_lite.task',
];
export async function copyTracking() {
  for (const f of files) {
    const to = path.join(root, 'public/tracking', f);
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(path.join(from, f), to).catch(() => {
      throw new Error(`${f} is missing. Run "npm run setup:assets" from the repo root first.`);
    });
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await copyTracking();
