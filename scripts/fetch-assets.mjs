#!/usr/bin/env node
// Makes MediaPipe hand and body models available locally so gameplay never
// needs a CDN.
//
// Usage (from repo root):
//   node scripts/fetch-assets.mjs            verify existing assets against the manifest
//   node scripts/fetch-assets.mjs --update   (re)sync assets and rewrite the manifest
//
// If scripts/asset-manifest.json does not exist, the script behaves as --update.

import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TASKS_VISION_DIR = path.join(REPO_ROOT, 'node_modules/@mediapipe/tasks-vision');
const WASM_SRC_DIR = path.join(TASKS_VISION_DIR, 'wasm');
const LICENSE_SRC = path.join(TASKS_VISION_DIR, 'LICENSE');
const PUBLIC_DIR = path.join(REPO_ROOT, 'apps/web/public');
const WASM_DEST_DIR = path.join(PUBLIC_DIR, 'wasm');
const MODELS = {
  'models/hand_landmarker.task':
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'models/pose_landmarker_lite.task':
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};
const MANIFEST_PATH = path.join(REPO_ROOT, 'scripts/asset-manifest.json');

const args = new Set(process.argv.slice(2));
const UPDATE = args.has('--update');
for (const arg of args) {
  if (arg !== '--update') {
    fail(`Unknown argument "${arg}". Supported: --update`);
  }
}

function fail(message) {
  console.error(`fetch-assets: ${message}`);
  process.exit(1);
}

async function sha256Of(file) {
  const hash = createHash('sha256');
  await new Promise((resolve, reject) => {
    createReadStream(file)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', resolve);
  });
  return hash.digest('hex');
}

async function fileEntry(file) {
  const [sha256, info] = await Promise.all([sha256Of(file), stat(file)]);
  return { sha256, bytes: info.size };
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

async function downloadModel(url, dest) {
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
  await rename(tmp, dest);
  console.log(`Downloaded model (${buffer.length} bytes) to ${path.relative(REPO_ROOT, dest)}`);
}

async function loadManifest() {
  if (!existsSync(MANIFEST_PATH)) return null;
  return JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
}

async function verify(manifest, installedVersion) {
  const problems = [];
  if (manifest.tasksVisionVersion !== installedVersion) {
    problems.push(
      `tasks-vision version mismatch: manifest has ${manifest.tasksVisionVersion}, installed is ${installedVersion}`,
    );
  }
  for (const [rel, expected] of Object.entries(manifest.files)) {
    const file = path.join(PUBLIC_DIR, rel);
    if (!existsSync(file)) {
      problems.push(`missing: apps/web/public/${rel}`);
      continue;
    }
    const actual = await fileEntry(file);
    if (actual.sha256 !== expected.sha256 || actual.bytes !== expected.bytes) {
      problems.push(
        `mismatch: apps/web/public/${rel} (expected sha256 ${expected.sha256}, ${expected.bytes} bytes; ` +
          `got sha256 ${actual.sha256}, ${actual.bytes} bytes)`,
      );
    }
  }
  if (problems.length > 0) {
    console.error('fetch-assets: verification FAILED:');
    for (const p of problems) console.error(`  - ${p}`);
    console.error('Re-run with --update to resync assets and rewrite the manifest.');
    process.exit(1);
  }
  console.log(
    `Verified ${Object.keys(manifest.files).length} files against scripts/asset-manifest.json (tasks-vision ${installedVersion}).`,
  );
}

async function main() {
  const installedVersion = await readTasksVisionVersion();
  const manifest = await loadManifest();

  if (manifest && !UPDATE) {
    await verify(manifest, installedVersion);
    return;
  }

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
      await downloadModel(url, dest);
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
