// Shared helpers for the MediaPipe files the game needs at runtime (wasm + tracking models).
// Used by scripts/fetch-assets.mjs (setup) and by the web build, which refuses to build without them.
// Plain Node ESM with no dependencies, so it runs before anything is built.

import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST_PATH = path.join(REPO_ROOT, 'scripts/asset-manifest.json');
export const PUBLIC_DIR = path.join(REPO_ROOT, 'apps/web/public');
export const TASKS_VISION_DIR = path.join(REPO_ROOT, 'node_modules/@mediapipe/tasks-vision');

export async function sha256Of(file) {
  const hash = createHash('sha256');
  await new Promise((resolve, reject) => {
    createReadStream(file)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', resolve);
  });
  return hash.digest('hex');
}

export async function fileEntry(file) {
  const [sha256, info] = await Promise.all([sha256Of(file), stat(file)]);
  return { sha256, bytes: info.size };
}

export async function readManifest(manifestPath = MANIFEST_PATH) {
  if (!existsSync(manifestPath)) return null;
  return JSON.parse(await readFile(manifestPath, 'utf8'));
}

function matches(actual, expected) {
  return actual.sha256 === expected.sha256 && actual.bytes === expected.bytes;
}

/**
 * Checks every file the manifest lists under publicDir. Reads only; no network.
 * Returns one line per problem (empty when everything is present and matches).
 */
export async function checkAssets({ publicDir = PUBLIC_DIR, manifest }) {
  const problems = [];
  for (const [rel, expected] of Object.entries(manifest.files)) {
    const file = path.join(publicDir, rel);
    if (!existsSync(file)) {
      problems.push(`missing: ${rel}`);
      continue;
    }
    const actual = await fileEntry(file);
    if (!matches(actual, expected)) {
      problems.push(
        `mismatch: ${rel} (expected sha256 ${expected.sha256}, ${expected.bytes} bytes; ` +
          `got sha256 ${actual.sha256}, ${actual.bytes} bytes)`,
      );
    }
  }
  return problems;
}

/** Where a manifest file comes from: a file in the installed tasks-vision package, or a model URL. */
function sourceOf(rel, manifest, tasksVisionDir) {
  if (rel === 'wasm/LICENSE.txt') return { file: path.join(tasksVisionDir, 'LICENSE') };
  if (rel.startsWith('wasm/')) return { file: path.join(tasksVisionDir, 'wasm', rel.slice(5)) };
  const url = manifest.sources?.models?.[rel];
  if (url) return { url };
  return null;
}

/**
 * Puts every file the manifest lists into publicDir, as pinned by the manifest.
 * Files that already match are left alone. Missing or wrong files are copied from the installed
 * @mediapipe/tasks-vision package (wasm) or downloaded from the manifest's URL (models).
 * Each new file is checked against the manifest before it replaces anything, so a changed
 * upstream file is reported instead of installed. Never rewrites the manifest.
 * Returns one line per problem (empty on success).
 */
export async function installAssets({
  publicDir = PUBLIC_DIR,
  manifest,
  tasksVisionDir = TASKS_VISION_DIR,
  installedVersion,
  fetchImpl = globalThis.fetch,
  log = () => {},
}) {
  const problems = [];
  const needsTasksVision = Object.keys(manifest.files).some((rel) => rel.startsWith('wasm/'));
  if (needsTasksVision && manifest.tasksVisionVersion !== installedVersion) {
    return [
      `@mediapipe/tasks-vision version mismatch: manifest has ${manifest.tasksVisionVersion}, ` +
        `installed is ${installedVersion ?? 'none'}. Run npm ci, or run setup:assets with --update ` +
        'to accept the installed version.',
    ];
  }

  for (const [rel, expected] of Object.entries(manifest.files)) {
    const dest = path.join(publicDir, rel);
    if (existsSync(dest) && matches(await fileEntry(dest), expected)) {
      log(`${rel} ok`);
      continue;
    }
    const source = sourceOf(rel, manifest, tasksVisionDir);
    if (!source) {
      problems.push(`no source known for ${rel} (not in tasks-vision and no URL in the manifest)`);
      continue;
    }

    await mkdir(path.dirname(dest), { recursive: true });
    const tmp = `${dest}.partial`;
    try {
      if (source.file) {
        if (!existsSync(source.file)) {
          problems.push(`source file missing for ${rel}: ${source.file}. Run npm ci first.`);
          continue;
        }
        await copyFile(source.file, tmp);
      } else {
        let res;
        try {
          res = await fetchImpl(source.url, { redirect: 'follow' });
        } catch (err) {
          problems.push(
            `network error downloading ${rel} from ${source.url}: ${err.cause?.message ?? err.message}`,
          );
          continue;
        }
        if (!res.ok) {
          problems.push(
            `HTTP ${res.status} ${res.statusText} downloading ${rel} from ${source.url}`,
          );
          continue;
        }
        await writeFile(tmp, Buffer.from(await res.arrayBuffer()));
      }

      const actual = await fileEntry(tmp);
      if (!matches(actual, expected)) {
        problems.push(
          `${rel} from its source does not match the manifest (expected sha256 ${expected.sha256}, ` +
            `${expected.bytes} bytes; got sha256 ${actual.sha256}, ${actual.bytes} bytes). ` +
            'If the new file is intended, run setup:assets with --update.',
        );
        continue;
      }
      await rename(tmp, dest);
      log(`${rel} installed (${actual.bytes} bytes)`);
    } finally {
      await rm(tmp, { force: true });
    }
  }
  return problems;
}
