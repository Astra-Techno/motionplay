#!/usr/bin/env node
// Starts everything that tests/accounts needs, on this computer only: an empty account server with its database, the
// pretended Google, the website, and the app's test build. Playwright starts it by itself; by hand:
//   TEST_DB_NAME=site_test TEST_DB_PASSWORD=... node tests/accounts/servers.mjs
// The database is EMPTIED, so its name has to end in _test (see website/server/tests/run.php for the names).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API, APP, APP_DIST, GOOGLE, OUT, ports } from './addresses.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const at = (...p) => path.join(root, ...p);
const folder = fileURLToPath(new URL('server/', OUT));
const app = fileURLToPath(APP_DIST);
const site = at('website/dist');
for (const [what, where] of [
  ['the app', app],
  ['the website', site],
])
  if (!existsSync(path.join(where, 'index.html'))) {
    console.error(`${where} is missing (${what}). First: node tests/accounts/build.mjs`);
    process.exit(1);
  }

rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
const env = { ...process.env, ACCOUNTS_APP: APP, ACCOUNTS_GOOGLE: GOOGLE };
const ready = spawnSync('php', [at('tests/accounts/server/prepare.php'), folder], {
  env,
  stdio: 'inherit',
});
if (ready.status !== 0) process.exit(1);

const log = openSync(path.join(folder, 'servers.log'), 'a');
const children = [];
function start(command, args, more = {}, cwd = root) {
  const child = spawn(command, args, {
    cwd,
    env: { ...env, ...more },
    stdio: ['ignore', log, log],
  });
  child.on('exit', (code) => {
    if (stopping) return;
    console.error(`${command} ${args.join(' ')} ended (${code}), see ${folder}servers.log`);
    stop(1);
  });
  children.push(child);
}
let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const c of children) c.kill('SIGTERM');
  process.exit(code);
}
process.on('SIGTERM', () => stop());
process.on('SIGINT', () => stop());

start('php', ['-S', `127.0.0.1:${ports.google}`, at('website/server/tests/google-server.php')], {
  GOOGLE_FOLDER: folder,
});
start(
  'php',
  [
    ...['-d', 'opcache.enable=0', '-S', `127.0.0.1:${ports.site}`],
    ...['-t', at('website/server/public'), at('website/server/dev-router.php')],
  ],
  {
    SITE_CONFIG: path.join(folder, 'config.php'),
    SITE_DIST: site,
    SITE_ALONE: '1',
    PHP_CLI_SERVER_WORKERS: '8',
  },
);
const vite = path.join(
  path.dirname(createRequire(at('apps/web/package.json')).resolve('vite/package.json')),
  'bin/vite.js',
);
start(
  process.execPath,
  [vite, 'preview', '--port', String(ports.app), '--outDir', app],
  {},
  at('apps/web'),
);

const wait = (ms) => new Promise((go) => setTimeout(go, ms));
for (const address of [`${API}/config`, `${GOOGLE}/certs`, `${APP}/`])
  for (let i = 0; ; i++) {
    const answer = await fetch(address).catch(() => null);
    if (answer?.ok) break;
    if (i === 100) {
      console.error(`${address} does not answer (${answer?.status}), see ${folder}servers.log`);
      stop(1);
    }
    await wait(200);
  }
// Only now: whoever waits for this address finds all the others there.
createServer((_, res) => res.end('ready')).listen(ports.ready, '127.0.0.1', () =>
  console.log(
    `The app: ${APP}\nThe website: ${API.replace('/api/v1', '')}\nPrivate files: ${folder}`,
  ),
);
