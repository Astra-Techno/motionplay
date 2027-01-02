import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { chooseLanguage, withTamil } from '../../packages/game-kit/src/i18n';
import { tamil as cricket } from '../../apps/web/src/games/cricket/words';
import { tamil as dance } from '../../apps/web/src/games/dance-twin/words';
import {
  hairColours,
  hairStyles,
  outfits,
  skinColours,
} from '../../apps/web/src/games/dance-twin/twin/look';
import { tamil as volley } from '../../apps/web/src/games/wall-volley/words';

vi.mock('@mp/game-kit', () => import('../../packages/game-kit/src/i18n'));

/** Three games write their words in English where they stand; each needs its Tamil in the table. */
const GAMES = [
  ['cricket', 'cricket/CricketHUD.vue', cricket],
  ['dance-twin', 'dance-twin/DanceHUD.vue', dance],
  ['wall-volley', 'wall-volley/VolleyHUD.vue', volley],
] as const;

describe('a game on a Tamil screen', () => {
  it.each(GAMES)('%s: every word that is said has its Tamil', (_, file, table) => {
    const code = readFileSync(new URL(`../../apps/web/src/games/${file}`, import.meta.url), 'utf8');
    const said = [...code.matchAll(/\bsay\(\s*(?:[^()'"`]*\?\s*)?(['"])(.+?)\1/g)].map(
      (m) => m[2]!,
    );
    expect(said.length).toBeGreaterThan(5);
    expect(said.filter((words) => !(words in table))).toEqual([]);
  });

  it.each(GAMES)('%s: the Tamil is Tamil and keeps the places for numbers', (_, __, table) => {
    for (const [english, words] of Object.entries(table)) {
      expect(words, english).toMatch(/[\u0b80-\u0bff]/);
      expect(words.match(/\{\w+\}/g)?.sort() ?? []).toEqual(
        english.match(/\{\w+\}/g)?.sort() ?? [],
      );
    }
  });

  it('the names of what the twin wears are in the table too', () => {
    for (const { name } of [...outfits, ...hairStyles, ...hairColours, ...skinColours])
      expect(dance).toHaveProperty(name);
  });

  it('follows the language, fills in numbers, and leaves what it does not know', () => {
    const say = withTamil({ '{n} runs': '{n} ரன்' });
    chooseLanguage('ta');
    expect(say('{n} runs', { n: 4 })).toBe('4 ரன்');
    expect(say('Agni')).toBe('Agni');
    chooseLanguage('en');
    expect(say('{n} runs', { n: 4 })).toBe('4 runs');
  });
});
