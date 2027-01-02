#!/usr/bin/env node
// Package the MoveNWow LG webOS TV shell (webos/) for Developer Mode install
// or Seller Lounge submission. Node standard library only; no dependencies.
//
// Usage:
//   node scripts/webos-package.mjs [--url https://tv.movenwow.com/]
//                                  [--out dist/tv/webos] [--allow-http]
//   node scripts/webos-package.mjs --check        # validate sources only
//
// Output: a staged app directory (<out>/app) ready for `ares-package`, plus
// either a real .ipk (when LG's ares-package CLI is on PATH) or a clearly
// named structure-check .zip with the same file layout. The .zip is NOT
// installable on a TV; only an ares-package .ipk (or LG's store signing) is.
// Nothing here submits anything to LG.
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sourceDir = path.join(root, 'webos');
const DEFAULT_URL = 'https://tv.movenwow.com/';
const PACKAGE_FILES = ['appinfo.json', 'index.html', 'icon.png', 'large-icon.png'];

function fail(message) {
  console.error(`webos-package: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { url: DEFAULT_URL, out: path.join(root, 'dist', 'tv', 'webos'), check: false, allowHttp: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') args.check = true;
    else if (arg === '--allow-http') args.allowHttp = true;
    else if (arg === '--url') args.url = argv[++i] ?? fail('--url needs a value');
    else if (arg === '--out') args.out = path.resolve(argv[++i] ?? fail('--out needs a value'));
    else fail(`unknown argument: ${arg} (see header of this script)`);
  }
  let url;
  try {
    url = new URL(args.url);
  } catch {
    fail(`--url is not a valid URL: ${args.url}`);
  }
  if (url.username || url.password) fail('--url must not contain credentials');
  if (url.protocol !== 'https:' && !(args.allowHttp && url.protocol === 'http:')) {
    fail('--url must be https (pass --allow-http only for a LAN Developer Mode test)');
  }
  args.url = url.href;
  return args;
}

// --- PNG header (width/height live in the IHDR chunk) -----------------------
function pngSize(buffer, label) {
  const signature = '89504e470d0a1a0a';
  if (buffer.length < 24 || buffer.subarray(0, 8).toString('hex') !== signature) {
    fail(`${label} is not a PNG file`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function expectPng(file, width, height) {
  const buffer = await readFile(file).catch(() => fail(`missing file: ${path.relative(root, file)}`));
  const size = pngSize(buffer, path.basename(file));
  if (size.width !== width || size.height !== height) {
    fail(`${path.relative(root, file)} must be ${width}x${height}, found ${size.width}x${size.height}`);
  }
  return buffer.length;
}

// --- Minimal ZIP writer/reader (stored entries) for structure validation ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zipStore(entries) {
  // entries: [{name, data:Buffer}] -> Buffer. Fixed timestamp: reproducible.
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt16LE(0, 10); // time
    local.writeUInt16LE(0x21, 12); // date: 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    chunks.push(local, nameBuffer, data);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(0x0800, 8);
    header.writeUInt16LE(0, 10);
    header.writeUInt16LE(0, 12);
    header.writeUInt16LE(0x21, 14);
    header.writeUInt32LE(crc, 16);
    header.writeUInt32LE(data.length, 20);
    header.writeUInt32LE(data.length, 24);
    header.writeUInt16LE(nameBuffer.length, 28);
    header.writeUInt32LE(offset, 42);
    central.push(header, nameBuffer);
    offset += local.length + nameBuffer.length + data.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, end]);
}
function zipEntryNames(buffer, label) {
  const eocd = buffer.length - 22;
  if (buffer.readUInt32LE(eocd) !== 0x06054b50) fail(`${label}: zip end-of-central-directory not found`);
  const count = buffer.readUInt16LE(eocd + 10);
  let pos = buffer.readUInt32LE(eocd + 16);
  const names = [];
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) fail(`${label}: corrupt central directory at entry ${i}`);
    const nameLength = buffer.readUInt16LE(pos + 28);
    const extraLength = buffer.readUInt16LE(pos + 30);
    const commentLength = buffer.readUInt16LE(pos + 32);
    names.push(buffer.subarray(pos + 46, pos + 46 + nameLength).toString('utf8'));
    pos += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

// --- Validation ---------------------------------------------------------------
async function validate() {
  const appinfoText = await readFile(path.join(sourceDir, 'appinfo.json'), 'utf8')
    .catch(() => fail('missing webos/appinfo.json'));
  let appinfo;
  try {
    appinfo = JSON.parse(appinfoText);
  } catch (error) {
    fail(`webos/appinfo.json is not valid JSON: ${error.message}`);
  }
  const problems = [];
  if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(appinfo.id ?? '')) problems.push('id must be reverse-domain style');
  if (appinfo.type !== 'web') problems.push('type must be "web"');
  if (appinfo.main !== 'index.html') problems.push('main must be "index.html"');
  if (!appinfo.title) problems.push('title is required');
  if (!appinfo.vendor) problems.push('vendor is required');
  if (!/^\d+\.\d+\.\d+$/.test(appinfo.version ?? '')) problems.push('version must be x.y.z');
  if (!['1920x1080', '1280x720'].includes(appinfo.resolution)) problems.push('resolution must be 1920x1080 or 1280x720');
  // Back (461) is handled in-app; LG's History-API default would fight the
  // hosted app's own navigation.
  if (appinfo.disableBackHistoryAPI !== true) problems.push('disableBackHistoryAPI must be true');
  if (!Array.isArray(appinfo.requiredACG)) problems.push('requiredACG must be an array (empty: no internal APIs used)');
  if (problems.length) fail(`webos/appinfo.json: ${problems.join('; ')}`);

  const indexHtml = await readFile(path.join(sourceDir, 'index.html'), 'utf8')
    .catch(() => fail('missing webos/index.html'));
  const hosted = indexHtml.match(/var HOSTED_URL = '([^']+)';/);
  if (!hosted) fail("webos/index.html: config point `var HOSTED_URL = '...';` not found");
  if (!indexHtml.includes('461')) fail('webos/index.html: Back keyCode 461 handling not found');

  const sizes = {};
  sizes['icon.png'] = await expectPng(path.join(sourceDir, 'icon.png'), 80, 80);
  sizes['large-icon.png'] = await expectPng(path.join(sourceDir, 'large-icon.png'), 130, 130);
  // 400x400 is uploaded in Seller Lounge, not packaged; validate if present.
  const sellerIcon = path.join(sourceDir, 'icon-400.png');
  if (await stat(sellerIcon).catch(() => null)) {
    sizes['icon-400.png (Seller Lounge only)'] = await expectPng(sellerIcon, 400, 400);
  }
  return { appinfo, indexHtml, hostedUrl: hosted[1], sizes };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { appinfo, indexHtml, hostedUrl, sizes } = await validate();
  console.log(`webOS shell OK: ${appinfo.id} v${appinfo.version}, resolution ${appinfo.resolution}, ` +
    `disableBackHistoryAPI=true, requiredACG=[${appinfo.requiredACG.join(', ')}]`);
  console.log(`  icons: ${Object.entries(sizes).map(([name, bytes]) => `${name} ${bytes} B`).join(', ')}`);
  console.log(`  hosted URL in source: ${hostedUrl}`);
  if (args.check) return;

  const stageDir = path.join(args.out, 'app');
  await mkdir(stageDir, { recursive: true });
  const stagedIndex = indexHtml.replace(/var HOSTED_URL = '[^']+';/, `var HOSTED_URL = '${args.url}';`);
  if (!stagedIndex.includes(`var HOSTED_URL = '${args.url}';`)) fail('failed to rewrite HOSTED_URL in staged index.html');
  await writeFile(path.join(stageDir, 'index.html'), stagedIndex);
  for (const file of ['appinfo.json', 'icon.png', 'large-icon.png']) {
    await copyFile(path.join(sourceDir, file), path.join(stageDir, file));
  }
  console.log(`  staged app dir: ${path.relative(root, stageDir)} (opens ${args.url})`);

  const ares = spawnSync('ares-package', ['--version'], { encoding: 'utf8' });
  if (!ares.error && ares.status === 0) {
    const result = spawnSync('ares-package', [stageDir, '-o', args.out], { encoding: 'utf8' });
    process.stdout.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');
    if (result.status !== 0) fail('ares-package failed');
    console.log(`  .ipk written to ${path.relative(root, args.out)} by ares-package`);
    return;
  }

  // No LG CLI: emit the same file layout as a zip and verify its structure,
  // so layout mistakes surface here instead of on a TV. Not installable.
  const entries = [];
  for (const file of PACKAGE_FILES) {
    entries.push({ name: file, data: await readFile(path.join(stageDir, file)) });
  }
  const zip = zipStore(entries);
  const zipName = `${appinfo.id}_${appinfo.version}_structure-check.zip`;
  await writeFile(path.join(args.out, zipName), zip);
  const names = zipEntryNames(await readFile(path.join(args.out, zipName)), zipName);
  if (JSON.stringify(names) !== JSON.stringify(PACKAGE_FILES)) {
    fail(`structure-check zip entries ${names.join(', ')} != expected ${PACKAGE_FILES.join(', ')}`);
  }
  console.log(`  ares-package not found: wrote ${path.relative(root, path.join(args.out, zipName))} (${zip.length} B)`);
  console.log('  zip structure verified; this file is NOT installable. Install LG\'s webOS TV CLI');
  console.log('  (ares-package) to produce the real .ipk, or submit the staged dir via Seller Lounge.');
}

await main();
