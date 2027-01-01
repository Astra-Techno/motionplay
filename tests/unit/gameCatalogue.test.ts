import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import catalogue from '../../website/contracts/games.json';

it('the list of games that the server knows is the list of the app’s folders', () => {
  const folders = readdirSync('apps/web/src/games', { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`apps/web/src/games/${d.name}/info.ts`))
    .map((d) => d.name);
  expect([...catalogue.ids].sort()).toEqual(folders.sort());
});
