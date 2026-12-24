import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const games = join(root, 'apps/web/src/games');

/**
 * The kit's stylesheet is global, a game's own overlay is styled by the game. A class both use gets
 * the rules of both: that once lifted Wall Volley's move cards over its menu.
 */
describe('class names in game overlays', () => {
  const kit = readFileSync(join(root, 'packages/game-kit/src/styles.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  // Classes the kit gives a place on the screen.
  const placed = new Set<string>();
  for (const [, selectors, rules] of kit.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (/position:\s*(absolute|fixed)/.test(rules!))
      for (const selector of selectors!.split(','))
        if (/^\.[\w-]+$/.test(selector.trim())) placed.add(selector.trim().slice(1));

  const overlays = readdirSync(games, { recursive: true, encoding: 'utf8' }).filter((f) =>
    f.endsWith('.vue'),
  );
  it.each(overlays)('%s', (file) => {
    const template = /<template>[\s\S]*<\/template>/.exec(
      readFileSync(join(games, file), 'utf8'),
    )![0];
    const used = [...template.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/));
    expect(placed.size).toBeGreaterThan(5);
    expect(used.filter((name) => placed.has(name))).toEqual([]);
  });
});
