// Asks a real Apache that serves website/dist-package/public what its .htaccess makes of each kind of address. A fault in
// that file stops the whole website, so it is tried before it goes online (.github/workflows/website-discovery.yml).
//   node website/tools/seo/rules.mjs 127.0.0.1:80 movenwow.com
import { request } from 'node:http';

const [at = '127.0.0.1:80', site = 'movenwow.com'] = process.argv.slice(2);
const [host, port] = at.split(':');
const ask = (path, { name = site, https = true, agent = 'Mozilla/5.0 (X11; Linux x86_64)' } = {}) =>
  new Promise((done, fail) => {
    const r = request(
      {
        host,
        port,
        path,
        headers: {
          Host: name,
          'User-Agent': agent,
          ...(https ? { 'X-Forwarded-Proto': 'https' } : {}),
        },
      },
      (a) => {
        let text = '';
        a.setEncoding('utf8');
        a.on('data', (d) => (text += d));
        a.on('end', () =>
          done({ status: a.statusCode, to: a.headers.location, head: a.headers, text }),
        );
      },
    );
    r.on('error', fail);
    r.end();
  });

const tv = 'Mozilla/5.0 (Linux; Android 12; BRAVIA 4K) AppleWebKit/537.36';
const home = `https://${site}`;
/** what, asked how, expected status, where it leads (only for 3xx) */
const cases = [
  ['/', {}, 200],
  ['/ta/', {}, 200],
  ['/guides/what-is-motion-gaming/', {}, 200],
  ['/robots.txt', {}, 200],
  ['/sitemap.xml', {}, 200],
  ['/llms.txt', {}, 200],
  ['/favicon.ico', {}, 200],
  // One address for each page, in one step.
  ['/technology/', { name: `www.${site}` }, 301, `${home}/technology/`],
  ['/technology/', { https: false }, 301, `${home}/technology/`],
  ['/', { name: `www.${site}`, https: false }, 301, `${home}/`],
  ['/technology/index.html', { name: `www.${site}`, https: false }, 301, `${home}/technology/`],
  ['/index.html', {}, 301, '/'],
  ['/technology/index.html', {}, 301, '/technology/'],
  ['//technology/', {}, 301, '/technology/'],
  ['/technology/?a=1', { name: `www.${site}` }, 301, `${home}/technology/?a=1`],
  ['/en/', {}, 301, '/'],
  ['/en/hardware/', {}, 301, '/hardware/'],
  ['/games/', {}, 301, '/experiences/'],
  ['/ta/games/skybound/', {}, 301, '/ta/experiences/skybound/'],
  // The app's address: the file for Android, the page for everybody else.
  // Apache adds the missing slash to a folder before any rule is asked; the file comes one step later.
  ['/app', { agent: tv }, 301, '/app/'],
  ['/app/', { agent: tv }, 200, undefined, 'apk'],
  ['/app/', {}, 200],
  ['/app/?page=1', { agent: tv }, 200],
  // What is not there says so, and what is private stays shut.
  ['/no-such-page/', {}, 404],
  ['/ta/no-such-page/', {}, 404],
  ['/no-such-picture.webp', {}, 404],
  ['/.env', {}, 403],
  ['/.git/config', {}, 403],
  ['/find.php', {}, 403],
  ['/seo-pages.json', {}, [403, 404]],
  ['/site-private/config.php', {}, [403, 404]],
];
let bad = 0;
const say = (good, what, is) => {
  if (!good) bad++;
  console.log(`${good ? 'right' : 'WRONG'}  ${what}  ${is}`);
};
for (const [path, how, status, to, kind] of cases) {
  const a = await ask(path, how);
  const wants = [status].flat();
  // Apache writes the whole address where the rule names only the path.
  const leads = a.to?.replace(/^https?:\/\/[^/]+(?::\d+)?(?=\/)/, (m) =>
    to?.startsWith('http') ? m : '',
  );
  const good =
    wants.includes(a.status) &&
    (to === undefined || leads === to) &&
    (kind !== 'apk' || /filename=MoveNWow\.apk/.test(a.head['content-disposition'] ?? '')) &&
    (a.status !== 404 || /\.(webp|json|php)$/.test(path) || a.text.includes('</html>'));
  say(
    good,
    `${how.https === false ? 'http' : 'https'}://${how.name ?? site}${path}${how.agent ? ' (Android)' : ''}`,
    `${a.status}${a.to ? ` to ${a.to}` : ''}`,
  );
}
for (const path of ['/', '/no-such-page/']) {
  const { head } = await ask(path);
  for (const name of [
    'content-security-policy',
    'x-content-type-options',
    'referrer-policy',
    'strict-transport-security',
    'permissions-policy',
  ])
    say(!!head[name], `${path} has ${name}`, head[name] ? 'yes' : 'no');
}
console.log(bad ? `\n${bad} wrong` : '\nAll right.');
process.exitCode = bad ? 1 : 0;
