// Builds the website into website/dist: plain files for any web server, one folder for each page.
//   node tools/build.mjs            the public website
//   node tools/build.mjs private    one page for the owner to look at first, into dist-private
import { build } from 'vite';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { copyTracking } from './tracking.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.join(root, 'vite.config.ts');
const mine = process.argv[2] === 'private';
await copyTracking();
await build({ configFile, mode: mine ? 'private' : 'production', logLevel: 'warn' });

if (!mine) {
  await build({
    configFile,
    logLevel: 'warn',
    build: { ssr: 'src/entry-server.ts' },
  });
  const server = path.join(root, '.prerender/entry-server.js');
  const { addresses, inLang, render, site } = await import(pathToFileURL(server).href);
  const dist = path.join(root, 'dist');
  const frame = await readFile(path.join(dist, 'index.html'), 'utf8');
  const all = addresses.flatMap((a) => [inLang(a, 'en'), inLang(a, 'ta')]);
  async function write(address, file) {
    const { page, head, lang } = await render(address);
    const html = frame
      .replace('<html lang="en">', `<html lang="${lang}">`)
      .replace('<!--head-->', () => head)
      .replace('<!--page-->', () => page);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  for (const a of all) await write(a, path.join(dist, a, 'index.html'));
  await write('/missing/', path.join(dist, '404.html'));
  const open = all.filter((a) => !a.includes('/party/'));
  await writeFile(
    path.join(dist, 'robots.txt'),
    `User-agent: *\nAllow: /\n${site.address ? `Sitemap: ${site.address}/sitemap.xml\n` : ''}`,
  );
  if (site.address)
    await writeFile(
      path.join(dist, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${open
        .map((a) => `  <url><loc>${site.address}${a}</loc></url>`)
        .join('\n')}\n</urlset>\n`,
    );
  await rm(path.join(root, '.prerender'), { recursive: true, force: true });
  console.log(`${all.length} pages in website/dist`);
} else {
  const file = path.join(root, 'dist-private/index.html');
  const html = await readFile(file, 'utf8');
  const about =
    'A website for camera games played on a TV with body moves, to look at before it goes online. A dark first screen shows films of five games; below are a dance to try with the camera, four places to play, a party planner, a room photo tool, a game of the week, a party page and a teacher page, in English and Tamil.';
  await writeFile(
    file,
    html.replace(
      '<!--head-->',
      `<title>MotionPlay website</title>\n    <meta name="claude:search" content="${about}" />\n    <meta name="robots" content="noindex" />`,
    ),
  );
}
if (mine) console.log('The private copy is in website/dist-private');
