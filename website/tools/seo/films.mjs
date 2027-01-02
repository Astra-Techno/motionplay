// Writes how long each film is into contracts/films.json. A new film gets today's date as the day it came online:
// check that it is the day on which the website really goes up with it.
//   node website/tools/seo/films.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const file = path.join(root, 'contracts/films.json');
const old = JSON.parse(await readFile(file, 'utf8').catch(() => '{"films":{}}'));
const films = {};
for (const one of (await readdir(path.join(root, 'media')))
  .filter((f) => f.endsWith('.mp4'))
  .sort()) {
  const d = await readFile(path.join(root, 'media', one));
  const at = d.indexOf('mvhd') + 4;
  const wide = d[at] === 1;
  const scale = d.readUInt32BE(at + (wide ? 20 : 12));
  const length = wide ? Number(d.readBigUInt64BE(at + 24)) : d.readUInt32BE(at + 16);
  const name = one.slice(0, -4);
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  films[name] = {
    seconds: Math.round((length / scale) * 10) / 10,
    online: old.films[name]?.online ?? `${today}T12:00:00+05:30`,
  };
}
const about =
  'The films of the website: how long they are, and when they first came online. Written by tools/seo/films.mjs; read by src/seo/schema.ts.';
await writeFile(file, `${JSON.stringify({ about, films }, null, 2)}\n`);
