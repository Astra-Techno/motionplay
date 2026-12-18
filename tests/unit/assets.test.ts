import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkAssets, installAssets, type AssetManifest } from '../../scripts/assets.mjs';

const WASM = Buffer.from('fake wasm bytes');
const LOADER = Buffer.from('fake loader js');
const MODEL = Buffer.from('fake hand model');
const MODEL_URL = 'https://models.example/hand.task';

function entry(buf: Buffer) {
  return { sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length };
}

function manifest(): AssetManifest {
  return {
    tasksVisionVersion: '1.2.3',
    sources: { models: { 'models/hand.task': MODEL_URL } },
    files: {
      'wasm/vision.wasm': entry(WASM),
      'wasm/vision.js': entry(LOADER),
      'models/hand.task': entry(MODEL),
    },
  };
}

function okFetch(body: Buffer) {
  return vi.fn(async () => new Response(new Uint8Array(body), { status: 200 }));
}

let root = '';
let publicDir = '';
let tasksVisionDir = '';

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'mp-assets-'));
  publicDir = path.join(root, 'public');
  tasksVisionDir = path.join(root, 'tasks-vision');
  await mkdir(path.join(tasksVisionDir, 'wasm'), { recursive: true });
  await writeFile(path.join(tasksVisionDir, 'wasm/vision.wasm'), WASM);
  await writeFile(path.join(tasksVisionDir, 'wasm/vision.js'), LOADER);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('checkAssets', () => {
  it('reports every missing file on a fresh copy', async () => {
    expect(await checkAssets({ publicDir, manifest: manifest() })).toEqual([
      'missing: wasm/vision.wasm',
      'missing: wasm/vision.js',
      'missing: models/hand.task',
    ]);
  });

  it('reports a file whose contents differ from the manifest', async () => {
    await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.2.3',
      fetchImpl: okFetch(MODEL),
    });
    await writeFile(path.join(publicDir, 'models/hand.task'), 'something else');
    const problems = await checkAssets({ publicDir, manifest: manifest() });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^mismatch: models\/hand\.task/);
  });
});

describe('installAssets', () => {
  it('installs everything on a fresh copy, pinned by the manifest', async () => {
    const fetchImpl = okFetch(MODEL);
    const problems = await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.2.3',
      fetchImpl,
    });
    expect(problems).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledWith(MODEL_URL, { redirect: 'follow' });
    expect(await readFile(path.join(publicDir, 'wasm/vision.wasm'))).toEqual(WASM);
    expect(await checkAssets({ publicDir, manifest: manifest() })).toEqual([]);
  });

  it('leaves matching files alone and downloads nothing', async () => {
    await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.2.3',
      fetchImpl: okFetch(MODEL),
    });
    const fetchImpl = okFetch(MODEL);
    expect(
      await installAssets({
        publicDir,
        manifest: manifest(),
        tasksVisionDir,
        installedVersion: '1.2.3',
        fetchImpl,
      }),
    ).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refuses a download that does not match the manifest and keeps no partial file', async () => {
    const problems = await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.2.3',
      fetchImpl: okFetch(Buffer.from('a changed upstream model')),
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/models\/hand\.task from its source does not match the manifest/);
    expect(existsSync(path.join(publicDir, 'models/hand.task'))).toBe(false);
    expect(await readdir(path.join(publicDir, 'models'))).toEqual([]);
  });

  it('reports a failed download', async () => {
    const fetchImpl = vi.fn(
      async () => new Response('nope', { status: 404, statusText: 'Not Found' }),
    );
    const problems = await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.2.3',
      fetchImpl,
    });
    expect(problems).toEqual([`HTTP 404 Not Found downloading models/hand.task from ${MODEL_URL}`]);
  });

  it('stops when the installed tasks-vision version differs from the manifest', async () => {
    const fetchImpl = okFetch(MODEL);
    const problems = await installAssets({
      publicDir,
      manifest: manifest(),
      tasksVisionDir,
      installedVersion: '1.3.0',
      fetchImpl,
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/version mismatch: manifest has 1\.2\.3, installed is 1\.3\.0/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
