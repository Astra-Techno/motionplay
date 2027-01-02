// Puts together what goes onto the hosting, after `npm run build` in website/:
//   node website/server/bin/package.mjs            into website/dist-package
//   node website/server/bin/package.mjs /tmp/out   into another empty folder
// dist-package/public        the content of the public folder (public_html)
// dist-package/site-private  goes BESIDE the public folder, never into it
import { cp, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const website = path.resolve(server, '..');
const out = path.resolve(process.argv[2] ?? path.join(website, 'dist-package'));
const dist = path.join(website, 'dist');

if (existsSync(out) && (await readdir(out)).length) {
  console.error(`${out} is not empty. Empty it yourself, or name another folder.`);
  process.exit(1);
}
const to = path.join(out, 'public');
const own = path.join(out, 'site-private');
await mkdir(to, { recursive: true });
if (existsSync(dist)) await cp(dist, to, { recursive: true });
else console.warn('website/dist is missing (npm run build): only the server is packed.');
// Not over a file of the website: that would be a mistake in one of the two.
for (const one of await readdir(path.join(server, 'public')))
  await cp(path.join(server, 'public', one), path.join(to, one), {
    recursive: true,
    force: false,
    errorOnExist: true,
  });
// The rules for Apache name the website's own address (see there): it stands in the finished site map.
const map = await readFile(path.join(dist, 'sitemap.xml'), 'utf8').catch(() => '');
const site = /<loc>https:\/\/([^/<]+)\//.exec(map)?.[1] ?? 'movenwow.com';
const rules = path.join(to, '.htaccess');
await writeFile(
  rules,
  (await readFile(rules, 'utf8'))
    .replaceAll('{{DOMAIN}}', site.replaceAll('.', '\\.'))
    .replaceAll('{{SITE}}', site)
    .replace(/^ *# \{\{MOVED\}\}\n/m, ''),
);
for (const part of ['app', 'migrations', 'bin', 'config.sample.php', '.env.example', 'README.md'])
  await cp(path.join(server, part), path.join(own, part), {
    recursive: true,
    // What only a developer needs stays here.
    filter: (f) => !/(package\.mjs|dev-[a-z]+\.php)$/.test(f),
  });
await mkdir(path.join(own, 'contracts'), { recursive: true });
for (const one of await readdir(path.join(website, 'contracts')))
  if (one.endsWith('.json'))
    await cp(path.join(website, 'contracts', one), path.join(own, 'contracts', one));
// The website's list of its own pages is for the dashboard, not for the public (tools/seo/pages.mjs).
if (existsSync(path.join(to, 'seo-pages.json')))
  await rename(path.join(to, 'seo-pages.json'), path.join(own, 'contracts/seo-pages.json'));
await writeFile(path.join(own, '.htaccess'), await readFile(path.join(server, 'app/.htaccess')));

const all = await readdir(out, { recursive: true });
const secret = all.filter(
  (f) =>
    /(^|\/)(config\.php|\.env(\..+)?|.+\.(pem|key))$/.test(f) && !/(^|\/)\.env\.example$/.test(f),
);
if (secret.length) throw new Error('A private settings file got in: ' + secret.join(', '));
console.log(`${all.length} files and folders in ${out}`);
