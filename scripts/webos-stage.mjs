import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../webos/', import.meta.url);
const stage = new URL('../reports/webos-stage/', import.meta.url);

// The TV opens the same server origin as the browser build, so signaling can
// share /ws and the TV can discover the HTTPS address to show in the phone QR.
const raw = process.argv[2];
if (!raw) throw new Error('Usage: node scripts/webos-stage.mjs <MotionPlay server origin>');
const endpoint = new URL(raw);
if (
  !['http:', 'https:'].includes(endpoint.protocol) ||
  endpoint.username ||
  endpoint.password ||
  endpoint.pathname !== '/' ||
  endpoint.search ||
  endpoint.hash
) {
  throw new Error('Provide the server origin only, with no credentials, path, query or fragment.');
}

const origin = endpoint.origin
  .replaceAll('&', '&amp;')
  .replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');
const html = await readFile(new URL('index.html', source), 'utf8');
await mkdir(stage, { recursive: true });
for (const file of ['appinfo.json', 'icon.png', 'large-icon.png'])
  await copyFile(new URL(file, source), new URL(file, stage));
await writeFile(new URL('index.html', stage), html.replaceAll('__MOTIONPLAY_ORIGIN__', origin));
console.log(`Staged webOS TV launcher for ${endpoint.origin} in reports/webos-stage.`);
