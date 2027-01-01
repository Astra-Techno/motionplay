#!/usr/bin/env node
// Builds what tests/accounts looks at:
//   node tests/accounts/build.mjs          the website, and the app with the test server's address
//   node tests/accounts/build.mjs app      only the app (or: site)
// The address goes in through VITE_ACCOUNTS_API, for this one build and into a folder of its own. config/accounts.json
// stays empty, and a build without that variable knows no address.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { API, APP_DIST } from './addresses.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const only = process.argv[2];
function run(command, folder, env = {}) {
  const r = spawnSync(command, {
    cwd: root + folder,
    env: { ...process.env, ...env },
    stdio: 'inherit',
    shell: true,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
if (only !== 'app') run('npm run build', 'website');
if (only !== 'site')
  run(
    `npx vite build --outDir "${fileURLToPath(APP_DIST)}" --emptyOutDir --logLevel error`,
    'apps/web',
    { VITE_ACCOUNTS_API: API },
  );
