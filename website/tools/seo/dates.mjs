// Writes the days into contracts/pages.json: today for every page whose words changed since it was last written down.
// Run it after `npm run build`, as the last thing before a change goes online. No other program sets these dates, so
// that a new build alone never makes a page look new.
//   node website/tools/seo/dates.mjs
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { textOf } from './files.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const file = path.join(root, 'contracts/pages.json');
const old = JSON.parse(await readFile(file, 'utf8').catch(() => '{"pages":{}}')).pages;
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const dist = path.join(root, 'dist');
const pages = {};
let changed = 0;
for (const f of (await readdir(dist, { recursive: true }))
  .filter((f) => /(^|\/)index\.html$/.test(f))
  .sort()) {
  const html = await readFile(path.join(dist, f), 'utf8');
  if (/name="robots" content="noindex/.test(html)) continue;
  const at = `/${f.replace(/index\.html$/, '')}`;
  const words = textOf(html);
  const row = old[at];
  if (row?.words === words) pages[at] = row;
  else {
    pages[at] = { published: row?.published ?? today, modified: today, words };
    changed++;
  }
}
const about =
  'When each page came online and when its words last changed (India time). `words` is a mark of the text the dates belong to. Written by tools/seo/dates.mjs, read by tools/build.mjs for the site map and the structured data.';
await writeFile(file, `${JSON.stringify({ about, pages }, null, 2)}\n`);
console.log(`${changed} of ${Object.keys(pages).length} pages have today's date.`);
