// Writes contracts/stars.json: the stars of the first weeks, so that the server can check its own
// copy of the rules against the page's.  node website/tools/stars.mjs
import { writeFile } from 'node:fs/promises';
import { starsOf, twistOf } from '../src/lib/week.ts';

const weeks = Object.fromEntries(
  [0, 1, 2, 3, 4, 5].map((week) => [week, { twist: twistOf(week), stars: starsOf(week) }]),
);
await writeFile(new URL('../contracts/stars.json', import.meta.url), JSON.stringify(weeks) + '\n');
