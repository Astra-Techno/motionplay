// Cuts a few real built pages down to what tests/seo.php needs (the whole head, hardly any body), with the list of pages
// that belongs to them. Run it again after a change of src/head.ts, then look at the difference:
//   npm run build && node server/tests/seo-site.mjs        (in website/)
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '../../dist');
const out = path.join(here, 'seo-site');
const mark = (text) => createHash('sha256').update(text).digest('hex');
const all = JSON.parse(await readFile(path.join(dist, 'seo-pages.json'), 'utf8'));
const groups = [
  '/',
  '/guides/',
  '/guides/what-is-motion-gaming/',
  '/experiences/',
  '/experiences/skybound/',
  '/solutions/schools/',
  '/faq/',
  '/download/',
  '/app/',
];
await rm(out, { recursive: true, force: true });
const write = async (file, text) => {
  await mkdir(path.dirname(path.join(out, file)), { recursive: true });
  await writeFile(path.join(out, file), text);
  return mark(text);
};
const pages = {};
for (const [at, p] of Object.entries(all.pages).filter(([, p]) => groups.includes(p.group))) {
  const html = (await readFile(path.join(dist, p.file), 'utf8'))
    .replace(
      /\n *<(link rel="(preload|modulepreload|stylesheet|icon)"|script type="module")[^\n]*/g,
      '',
    )
    .replace(/<main[\s\S]*<\/main>/, `<main id="main"><h1>${p.h1[0]}</h1><p>Words.</p></main>`)
    .replace(/"email":"[^"]*","telephone":"[^"]*"/g, '"email":"hello@example.com"')
    .replace(/<(header|footer)[\s\S]*<\/\1>/g, '');
  pages[at] = { ...p, mark: await write(p.file, html) };
  if (p.questions) pages[at].questions = p.questions.slice(0, 2);
}
const map = (await readFile(path.join(dist, 'sitemap.xml'), 'utf8')).replace(
  / *<url><loc>([^<]*)<\/loc>.*<\/url>\n/g,
  (row, at) => (pages[at.slice(all.site.length)] ? row : ''),
);
await write('404.html', '<!doctype html>\n<html lang="en"><title>Not here</title></html>\n');
const files = {
  'robots.txt': await write('robots.txt', await readFile(path.join(dist, 'robots.txt'), 'utf8')),
  'sitemap.xml': await write('sitemap.xml', map),
};
const pictures = Object.fromEntries(
  Object.entries(all.pictures).filter(([n]) => /home|skybound|schools|^share$/.test(n)),
);
await write('seo-pages.json', `${JSON.stringify({ ...all, files, pictures, pages }, null, 1)}\n`);
console.log(`${Object.keys(pages).length} pages in ${out}`);
