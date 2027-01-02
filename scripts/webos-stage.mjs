#!/usr/bin/env node
// Stage the webOS shell into reports/webos-stage/ pointing at a chosen
// server origin, for a quick Developer Mode test with ares-package:
//   node scripts/webos-stage.mjs http://192.168.1.3:9080
//   ares-package reports/webos-stage -o reports/webos
// For store-shaped packaging (validation, dist output, .ipk when the LG CLI
// is present) use scripts/webos-package.mjs instead.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../webos/', import.meta.url);
const stage = new URL('../reports/webos-stage/', import.meta.url);

// The TV opens the same server origin as the browser build, so signaling can
// share /ws and the TV can discover the HTTPS address to show in the phone QR.
const raw = process.argv[2];
if (!raw) throw new Error('Usage: node scripts/webos-stage.mjs <MoveNWow server origin>');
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

const html = await readFile(new URL('index.html', source), 'utf8');
const staged = html.replace(/var HOSTED_URL = '[^']+';/, `var HOSTED_URL = '${endpoint.origin}/';`);
if (!staged.includes(`var HOSTED_URL = '${endpoint.origin}/';`)) {
  throw new Error('webos/index.html: config point `var HOSTED_URL = \'...\';` not found');
}
await mkdir(stage, { recursive: true });
for (const file of ['appinfo.json', 'icon.png', 'large-icon.png'])
  await copyFile(new URL(file, source), new URL(file, stage));
await writeFile(new URL('index.html', stage), staged);
console.log(`Staged webOS TV launcher for ${endpoint.origin} in reports/webos-stage.`);
