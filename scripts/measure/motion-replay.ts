/**
 * Plays the made-up movements through the tracking with every profile and writes the tables into
 * docs/commercial-edition/PERFORMANCE_REPORT.md: `node scripts/measure/motion-replay.ts`.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const run = spawnSync(
  'npx',
  [
    'vitest',
    'run',
    'packages/motion-core/test/replay/report.test.ts',
    '--disable-console-intercept',
  ],
  {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: { ...process.env, REPORT: '1' },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  },
);
process.exit(run.status ?? 1);
