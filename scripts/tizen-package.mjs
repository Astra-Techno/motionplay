#!/usr/bin/env node
// Package the MoveNWow Samsung Tizen TV shell (tizen/) as an UNSIGNED .wgt.
// Node standard library only; no dependencies.
//
// Usage:
//   node scripts/tizen-package.mjs [--url https://tv.movenwow.com/]
//                                  [--out dist/tv/tizen] [--allow-http]
//   node scripts/tizen-package.mjs --check        # validate sources only
//
// A .wgt is a zip of config.xml + index.html + icon.png. Samsung TVs only
// install SIGNED packages: signing needs an author certificate and a
// distributor certificate bound to the TV's DUID, created in Tizen Studio /
// Samsung Certificate Manager (see docs/tizen-tv.md). This script therefore
// names its output *_unsigned.wgt: structurally valid, not installable, and
// nothing here submits anything to Samsung.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sourceDir = path.join(root, 'tizen');
const DEFAULT_URL = 'https://tv.movenwow.com/';
const PACKAGE_FILES = ['config.xml', 'index.html', 'icon.png'];
// Minimal privileges by design: colour/media keys only. mediacapture is
// deliberately absent (phone is the camera; unused privileges risk pre-test
// rejection). Adding a privilege must be a conscious edit here and in
// config.xml, with the reason recorded in docs/tizen-tv.md.
const ALLOWED_PRIVILEGES = ['http://tizen.org/privilege/tv.inputdevice'];

function fail(message) {
  console.error(`tizen-package: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { url: DEFAULT_URL, out: path.join(root, 'dist', 'tv', 'tizen'), check: false, allowHttp: false };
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
    fail('--url must be https (pass --allow-http only for a LAN developer-mode test)');
  }
  args.url = url.href;
  args.origin = url.origin;
  return args;
}

// --- PNG header ---------------------------------------------------------------
function pngSize(buffer, label) {
  if (buffer.length < 24 || buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    fail(`${label} is not a PNG file`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

// --- Minimal ZIP writer/reader (stored entries), as in webos-package.mjs -----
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
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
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

// --- XML well-formedness --------------------------------------------------------
// Small strict-enough checker for our hand-written config.xml: declaration,
// comments, CDATA, quoted attributes, balanced tags, valid entity references.
// It is not a full XML parser and does not validate against Samsung's schema;
// Tizen Studio / Seller Office pre-test remains the authority.
function checkXmlWellFormed(xml, label) {
  let i = 0;
  const stack = [];
  let rootSeen = false;
  const lineAt = (pos) => xml.slice(0, pos).split('\n').length;
  const bad = (message, pos = i) => fail(`${label} line ${lineAt(pos)}: ${message}`);
  const checkEntities = (text, pos) => {
    for (const match of text.matchAll(/&([^;\s]*)(;?)/g)) {
      if (!match[2] || !/^(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+)$/.test(match[1])) {
        bad(`invalid entity reference &${match[1]}${match[2]}`, pos + match.index);
      }
    }
  };
  while (i < xml.length) {
    if (xml[i] !== '<') {
      const next = xml.indexOf('<', i);
      const text = xml.slice(i, next === -1 ? xml.length : next);
      checkEntities(text, i);
      if (stack.length === 0 && text.trim() !== '') bad('text outside the root element', i);
      i = next === -1 ? xml.length : next;
      continue;
    }
    if (xml.startsWith('<?', i)) {
      const end = xml.indexOf('?>', i);
      if (end === -1) bad('unterminated processing instruction');
      i = end + 2;
    } else if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i);
      if (end === -1) bad('unterminated comment');
      if (xml.slice(i + 4, end).includes('--')) bad('"--" inside comment');
      i = end + 3;
    } else if (xml.startsWith('<![CDATA[', i)) {
      const end = xml.indexOf(']]>', i);
      if (end === -1) bad('unterminated CDATA section');
      i = end + 3;
    } else if (xml.startsWith('<!', i)) {
      const end = xml.indexOf('>', i);
      if (end === -1) bad('unterminated declaration');
      i = end + 1;
    } else if (xml.startsWith('</', i)) {
      const match = xml.slice(i).match(/^<\/([A-Za-z_][\w.:-]*)\s*>/);
      if (!match) bad('malformed closing tag');
      const open = stack.pop();
      if (open !== match[1]) bad(`closing </${match[1]}> does not match open <${open ?? 'none'}>`);
      i += match[0].length;
    } else {
      const match = xml.slice(i).match(/^<([A-Za-z_][\w.:-]*)/);
      if (!match) bad('malformed tag');
      const name = match[1];
      let pos = i + match[0].length;
      const attributes = new Set();
      for (;;) {
        const rest = xml.slice(pos);
        const whitespace = rest.match(/^\s+/);
        if (whitespace) pos += whitespace[0].length;
        if (xml.startsWith('/>', pos)) { pos += 2; break; }
        if (xml[pos] === '>') { pos += 1; stack.push(name); break; }
        const attribute = xml.slice(pos).match(/^([A-Za-z_][\w.:-]*)\s*=\s*("[^"]*"|'[^']*')/);
        if (!attribute) bad(`malformed attribute in <${name}>`, pos);
        if (attributes.has(attribute[1])) bad(`duplicate attribute ${attribute[1]} in <${name}>`, pos);
        attributes.add(attribute[1]);
        checkEntities(attribute[2], pos);
        if (attribute[2].includes('<')) bad('"<" in attribute value', pos);
        pos += attribute[0].length;
        if (!/^\s/.test(xml[pos] ?? '') && !xml.startsWith('/>', pos) && xml[pos] !== '>') {
          bad(`attributes in <${name}> must be separated by whitespace`, pos);
        }
      }
      if (stack.length === 0 || (stack.length === 1 && stack[0] === name)) {
        if (rootSeen && stack.length === 0) bad('more than one root element', i);
        if (!rootSeen) rootSeen = true;
      }
      i = pos;
    }
  }
  if (stack.length) bad(`unclosed element <${stack[stack.length - 1]}>`, xml.length);
  if (!rootSeen) bad('no root element', 0);
}

function attributeValues(xml, tag, attribute) {
  const values = [];
  const pattern = new RegExp(`<${tag}\\b[^>]*\\b${attribute}="([^"]*)"`, 'g');
  for (const match of xml.matchAll(pattern)) values.push(match[1]);
  return values;
}

async function validate() {
  const configXml = await readFile(path.join(sourceDir, 'config.xml'), 'utf8')
    .catch(() => fail('missing tizen/config.xml'));
  checkXmlWellFormed(configXml, 'tizen/config.xml');

  const problems = [];
  const version = configXml.match(/<widget\b[^>]*\bversion="([^"]*)"/)?.[1];
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) problems.push('widget version must be x.y.z');
  const appId = attributeValues(configXml, 'tizen:application', 'id')[0];
  const packageId = attributeValues(configXml, 'tizen:application', 'package')[0];
  if (!/^[0-9A-Za-z]{10}$/.test(packageId ?? '')) problems.push('tizen:application package must be 10 alphanumeric characters');
  if (!appId || !packageId || !appId.startsWith(`${packageId}.`)) problems.push('tizen:application id must start with "<package>."');
  if (attributeValues(configXml, 'content', 'src')[0] !== 'index.html') problems.push('content src must be index.html');
  if (attributeValues(configXml, 'icon', 'src')[0] !== 'icon.png') problems.push('icon src must be icon.png');
  if (attributeValues(configXml, 'tizen:profile', 'name')[0] !== 'tv') problems.push('tizen:profile name must be "tv"');
  const privileges = attributeValues(configXml, 'privilege', 'name');
  for (const privilege of privileges) {
    if (!ALLOWED_PRIVILEGES.includes(privilege)) {
      problems.push(`privilege ${privilege} is not in the allowlist in this script (see docs/tizen-tv.md)`);
    }
  }
  if (!privileges.includes('http://tizen.org/privilege/tv.inputdevice')) {
    problems.push('tv.inputdevice privilege is required for colour/media remote keys');
  }
  const accessOrigins = attributeValues(configXml, 'access', 'origin');
  if (accessOrigins.length !== 1) problems.push('exactly one <access> origin is expected');
  if (problems.length) fail(`tizen/config.xml: ${problems.join('; ')}`);

  const indexHtml = await readFile(path.join(sourceDir, 'index.html'), 'utf8')
    .catch(() => fail('missing tizen/index.html'));
  const hosted = indexHtml.match(/var HOSTED_URL = '([^']+)';/);
  if (!hosted) fail("tizen/index.html: config point `var HOSTED_URL = '...';` not found");
  if (new URL(hosted[1]).origin !== accessOrigins[0]) {
    fail(`tizen/index.html HOSTED_URL origin ${new URL(hosted[1]).origin} != config.xml <access> origin ${accessOrigins[0]}`);
  }
  if (!indexHtml.includes('10009')) fail('tizen/index.html: Return keyCode 10009 handling not found');
  if (!indexHtml.includes('registerKey')) fail('tizen/index.html: tvinputdevice registerKey call not found');

  const icon = await readFile(path.join(sourceDir, 'icon.png')).catch(() => fail('missing tizen/icon.png'));
  const size = pngSize(icon, 'tizen/icon.png');
  if (size.width !== 512 || size.height !== 423) {
    fail(`tizen/icon.png must be 512x423, found ${size.width}x${size.height}`);
  }
  return { configXml, indexHtml, version, appId, privileges, accessOrigin: accessOrigins[0], hostedUrl: hosted[1], iconBytes: icon.length };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const info = await validate();
  console.log(`Tizen shell OK: ${info.appId} v${info.version}, privileges [${info.privileges.join(', ')}]`);
  console.log(`  icon.png 512x423 ${info.iconBytes} B; hosted URL in source: ${info.hostedUrl}`);
  if (args.check) return;

  const stageDir = path.join(args.out, 'app');
  await mkdir(stageDir, { recursive: true });
  const stagedIndex = info.indexHtml.replace(/var HOSTED_URL = '[^']+';/, `var HOSTED_URL = '${args.url}';`);
  const stagedConfig = info.configXml.replace(
    /(<access origin=")[^"]*(")/,
    `$1${args.origin}$2`,
  );
  if (!stagedIndex.includes(`var HOSTED_URL = '${args.url}';`)) fail('failed to rewrite HOSTED_URL in staged index.html');
  if (!stagedConfig.includes(`<access origin="${args.origin}"`)) fail('failed to rewrite <access> origin in staged config.xml');
  checkXmlWellFormed(stagedConfig, 'staged config.xml');
  await writeFile(path.join(stageDir, 'index.html'), stagedIndex);
  await writeFile(path.join(stageDir, 'config.xml'), stagedConfig);
  await writeFile(path.join(stageDir, 'icon.png'), await readFile(path.join(sourceDir, 'icon.png')));
  console.log(`  staged app dir: ${path.relative(root, stageDir)} (opens ${args.url})`);

  const entries = [];
  for (const file of PACKAGE_FILES) {
    entries.push({ name: file, data: await readFile(path.join(stageDir, file)) });
  }
  const wgt = zipStore(entries);
  const wgtName = `MoveNWow_${info.version}_unsigned.wgt`;
  await writeFile(path.join(args.out, wgtName), wgt);
  const names = zipEntryNames(await readFile(path.join(args.out, wgtName)), wgtName);
  if (JSON.stringify(names) !== JSON.stringify(PACKAGE_FILES)) {
    fail(`unsigned .wgt entries ${names.join(', ')} != expected ${PACKAGE_FILES.join(', ')}`);
  }
  console.log(`  wrote ${path.relative(root, path.join(args.out, wgtName))} (${wgt.length} B), zip structure verified`);
  console.log('  UNSIGNED: a Samsung TV will not install this until it is signed with an author');
  console.log('  certificate + a distributor certificate for that TV\'s DUID (docs/tizen-tv.md).');
}

await main();
