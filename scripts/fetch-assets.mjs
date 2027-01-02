#!/usr/bin/env node
// Makes MediaPipe hand and body models available locally so gameplay never
// needs a CDN.
//
// Usage (from repo root):
//   node scripts/fetch-assets.mjs            install any missing or wrong files, pinned by the manifest
//   node scripts/fetch-assets.mjs --check    only check existing files against the manifest (no network, no writes)
//   node scripts/fetch-assets.mjs --update   (re)sync assets from their sources and rewrite the manifest
//
// The default works on a fresh clone: wasm is copied from node_modules/@mediapipe/tasks-vision,
// models are downloaded, and every file must match scripts/asset-manifest.json before it is kept.
// If scripts/asset-manifest.json does not exist, the script behaves as --update.
//
// A model whose address is the same as before but whose content is not is refused, also by --update:
// somebody must look at it and say --accept-changed. On GitHub (CI is set) only the pinned files are
// ever installed, and nothing is rewritten.

import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  MANIFEST_PATH,
  PUBLIC_DIR,
  REPO_ROOT,
  TASKS_VISION_DIR,
  checkAssets,
  fileEntry,
  installAssets,
  readManifest,
  sha256Of,
} from './assets.mjs';

const WASM_SRC_DIR = path.join(TASKS_VISION_DIR, 'wasm');
const LICENSE_SRC = path.join(TASKS_VISION_DIR, 'LICENSE');
const WASM_DEST_DIR = path.join(PUBLIC_DIR, 'wasm');
const MODELS = {
  'models/hand_landmarker.task':
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'models/pose_landmarker_lite.task':
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};

const args = new Set(process.argv.slice(2));
const UPDATE = args.has('--update');
const CHECK = args.has('--check');
const ACCEPT_CHANGED = args.has('--accept-changed');
for (const arg of args) {
  if (arg !== '--update' && arg !== '--check' && arg !== '--accept-changed') {
    fail(`Unknown argument "${arg}". Supported: --check, --update, --accept-changed`);
  }
}
if (UPDATE && CHECK) fail('Use either --check or --update, not both.');
if (ACCEPT_CHANGED && !UPDATE) fail('--accept-changed belongs to --update.');

function fail(message) {
  console.error(`fetch-assets: ${message}`);
  process.exit(1);
}

async function readTasksVisionVersion() {
  const pkgPath = path.join(TASKS_VISION_DIR, 'package.json');
  if (!existsSync(pkgPath)) {
    fail(`@mediapipe/tasks-vision is not installed (missing ${pkgPath}). Run npm install first.`);
  }
  const pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
  return pkg.version;
}

async function listWasmFiles() {
  if (!existsSync(WASM_SRC_DIR)) {
    fail(`WASM source directory not found: ${WASM_SRC_DIR}. Run npm install first.`);
  }
  const entries = await readdir(WASM_SRC_DIR, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort();
  if (files.length === 0) {
    fail(`No files found in ${WASM_SRC_DIR}.`);
  }
  return files;
}

async function copyWasm(files) {
  await mkdir(WASM_DEST_DIR, { recursive: true });
  for (const name of files) {
    await copyFile(path.join(WASM_SRC_DIR, name), path.join(WASM_DEST_DIR, name));
  }
  console.log(`Copied ${files.length} wasm files to ${path.relative(REPO_ROOT, WASM_DEST_DIR)}/`);
}

async function copyLicense() {
  if (!existsSync(LICENSE_SRC)) {
    console.log('No LICENSE file in @mediapipe/tasks-vision; skipping LICENSE.txt.');
    return;
  }
  await copyFile(LICENSE_SRC, path.join(WASM_DEST_DIR, 'LICENSE.txt'));
  console.log('Copied LICENSE to wasm/LICENSE.txt');
}

/** pinned: the sha256 the file must have, or null when any is taken. */
async function downloadModel(url, dest, pinned) {
  let res;
  try {
    res = await fetch(url, { redirect: 'follow' });
  } catch (err) {
    fail(`network error downloading model from ${url}: ${err.cause?.message ?? err.message}`);
  }
  if (!res.ok) {
    fail(`HTTP ${res.status} ${res.statusText} downloading model from ${url}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.partial`;
  await writeFile(tmp, buffer);
  const actual = await sha256Of(tmp);
  if (pinned && actual !== pinned) {
    await rm(tmp, { force: true });
    fail(
      `${url} is not the file it was: expected sha256 ${pinned}, got ${actual}. ` +
        'If you trust the new one, run again with --update --accept-changed.',
    );
  }
  await rename(tmp, dest);
  console.log(`Downloaded model (${buffer.length} bytes) to ${path.relative(REPO_ROOT, dest)}`);
}

function reportProblems(title, problems) {
  console.error(`fetch-assets: ${title} (paths are under apps/web/public/):`);
  for (const p of problems) console.error(`  - ${p}`);
}

async function check(manifest) {
  const problems = await checkAssets({ manifest });
  if (problems.length > 0) {
    reportProblems('check FAILED', problems);
    console.error('Run `npm run setup:assets` to install them.');
    process.exit(1);
  }
  console.log(
    `Checked ${Object.keys(manifest.files).length} files against scripts/asset-manifest.json.`,
  );
}

async function install(manifest) {
  const installedVersion = await readTasksVisionVersion();
  const problems = await installAssets({
    manifest,
    installedVersion,
    log: (line) => console.log(line),
  });
  if (problems.length > 0) {
    reportProblems('setup FAILED', problems);
    process.exit(1);
  }
  console.log(
    `All ${Object.keys(manifest.files).length} files match scripts/asset-manifest.json (tasks-vision ${installedVersion}).`,
  );
}

async function main() {
  const manifest = await readManifest();
  if (process.env.CI && (UPDATE || !manifest)) {
    fail('on GitHub only the files pinned in scripts/asset-manifest.json are installed.');
  }

  if (manifest && CHECK) return check(manifest);
  if (manifest && !UPDATE) return install(manifest);
  if (CHECK) fail('scripts/asset-manifest.json is missing; nothing to check against.');

  const installedVersion = await readTasksVisionVersion();

  // Write mode: sync assets, then hash and write the manifest.
  const wasmFiles = await listWasmFiles();
  await copyWasm(wasmFiles);
  await copyLicense();

  // Skip a model download when the file already matches the manifest.
  for (const [rel, url] of Object.entries(MODELS)) {
    const dest = path.join(PUBLIC_DIR, rel);
    const previous = manifest?.files?.[rel];
    if (previous && existsSync(dest) && (await sha256Of(dest)) === previous.sha256) {
      console.log(`${rel} up to date (sha256 matches manifest), skipping download.`);
    } else {
      const sameAddress = manifest?.sources?.models?.[rel] === url;
      await downloadModel(url, dest, sameAddress && !ACCEPT_CHANGED ? previous?.sha256 : null);
    }
  }

  const files = {};
  for (const name of wasmFiles) {
    files[`wasm/${name}`] = await fileEntry(path.join(WASM_DEST_DIR, name));
  }
  if (existsSync(path.join(WASM_DEST_DIR, 'LICENSE.txt'))) {
    files['wasm/LICENSE.txt'] = await fileEntry(path.join(WASM_DEST_DIR, 'LICENSE.txt'));
  }
  for (const rel of Object.keys(MODELS)) files[rel] = await fileEntry(path.join(PUBLIC_DIR, rel));

  const newManifest = {
    tasksVisionVersion: installedVersion,
    license: 'Apache-2.0',
    sources: {
      wasm: 'node_modules/@mediapipe/tasks-vision/wasm',
      models: MODELS,
    },
    files,
  };
  await writeFile(MANIFEST_PATH, JSON.stringify(newManifest, null, 2) + '\n');
  const total = Object.values(files).reduce((sum, f) => sum + f.bytes, 0);
  console.log(
    `Wrote ${path.relative(REPO_ROOT, MANIFEST_PATH)}: ${Object.keys(files).length} files, ${total} bytes total, tasks-vision ${installedVersion}.`,
  );
}

main().catch((err) => fail(err.stack ?? String(err)));
