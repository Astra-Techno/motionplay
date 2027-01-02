import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import contract from '../../website/contracts/games.json';
import { counted, games, modes, released } from '../../website/src/catalogue';
import { titleOf } from '../../website/src/head';
import { inLang, langs } from '../../website/src/i18n';
import { addresses } from '../../website/src/router';
import { closed, indexed, robotsOf } from '../../website/src/seo/indexing';
import { inScript } from '../../website/src/seo/schema';

const info = (id: string) =>
  readFileSync(new URL(`../../apps/web/src/games/${id}/info.ts`, import.meta.url), 'utf8');

describe('the catalogue of the website', () => {
  it('holds the games of the app, under the names that the app shows', () => {
    expect(games.map((g) => g.id).sort()).toEqual([...contract.ids].sort());
    for (const g of games) expect(info(g.id)).toContain(`title: '${g.name}'`);
  });
  it('counts a mode never as a game', () => {
    for (const m of modes) {
      expect(contract.ids).not.toContain(m.id);
      expect(contract.ids).toContain(m.of);
    }
  });
  it('writes the number of games into the words', () => {
    expect(released.length).toBe(8);
    expect(counted('{Games} games, {games} names', 'en')).toBe('Eight games, eight names');
    expect(counted('{games} விளையாட்டுகள்', 'ta')).toBe('எட்டு விளையாட்டுகள்');
  });
  it('has a page for every game and mode, and each in every language has its own title', () => {
    for (const g of [...games, ...modes]) {
      expect(addresses).toContain(g.path);
      for (const l of langs) expect(titleOf(inLang(g.path, l))).toContain(g.name);
    }
  });
});

describe('what robots are told', () => {
  it('hides only pages about one visitor or one event, in every language', () => {
    const shut = addresses.filter((a) => !indexed(a));
    expect(shut.sort()).toEqual(['/account/', '/demos/party-page/']);
    for (const a of shut) {
      expect(indexed(inLang(a, 'ta'))).toBe(false);
      expect(robotsOf(a)).toContain('noindex');
      // Shut in robots.txt as well, nobody would ever read the "noindex".
      for (const c of closed) expect(a.startsWith(c)).toBe(false);
    }
    expect(robotsOf('/')).toMatch(/^index, follow/);
    expect(robotsOf('/no-such-page/', false)).toContain('noindex');
  });
  it('lets no text end the block of structured data', () => {
    expect(inScript([{ '@type': 'Thing', name: '</script><b>' }])).not.toContain('</script>');
  });
});
