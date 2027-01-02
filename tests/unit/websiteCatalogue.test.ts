import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import contract from '../../website/contracts/games.json';
import { counted, games, modes, released } from '../../website/src/catalogue';
import {
  factRows,
  factWords,
  gameFacts,
  playersOf,
  related,
} from '../../website/src/content/game-facts';
import { experienceIds, experiencePath, gameIdOf } from '../../website/src/experiences';
import { structured, titleOf } from '../../website/src/head';
import { inLang, langs } from '../../website/src/i18n';
import { addresses } from '../../website/src/router';
import { closed, indexed, robotsOf } from '../../website/src/seo/indexing';
import { inScript } from '../../website/src/seo/schema';
import { versioned } from '../../website/src/seo/version';
import { ui } from '../../website/src/words/ui';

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

describe('the pages of the games', () => {
  const types = (path: string) => structured(path).flatMap((n) => n['@type']);
  it('are those of the catalogue, in its order, with a mode after its game', () => {
    const order = games.flatMap((g) => [g, ...modes.filter((m) => m.of === g.id)]);
    expect(experienceIds).toEqual(order.map((g) => g.id));
    expect(experienceIds.map(experiencePath)).toEqual(order.map((g) => g.path));
    for (const l of langs)
      expect(experienceIds.map((id) => ui[l].experience[id].name)).toEqual(
        order.map((g) => g.name),
      );
  });
  it('say for whom, on what and how far it is tried, and ask questions of their own', () => {
    for (const l of langs) {
      const asked = experienceIds.flatMap((id) => gameFacts[l][id].faq.map((f) => f.q));
      expect(new Set(asked).size).toBe(asked.length);
      const t = factWords[l];
      for (const id of experienceIds) {
        const rows = new Map(factRows(id, l));
        const game = games.find((g) => g.id === gameIdOf(id))!;
        // An age stands only where the game itself has age groups.
        expect(rows.has(t.rows.ages), id).toBe('ages' in game);
        expect(rows.get(t.rows.position)).toBe(game.seated ? t.seated : t.standing);
        for (const name of ['level', 'languages', 'devices', 'camera', 'safety', 'state'] as const)
          expect(rows.get(t.rows[name])?.length, `${id} ${name}`).toBeGreaterThan(8);
        expect(playersOf(id, l)).not.toBe('');
        expect(gameFacts[l][id].faq.length).toBeGreaterThanOrEqual(3);
        expect(gameFacts[l][id].faq.length).toBeLessThanOrEqual(5);
        expect(related[id]).not.toContain(id);
      }
    }
  });
  it('give search engines every game once, and the studio never as a game', () => {
    for (const l of langs) {
      for (const g of games)
        expect(types(inLang(g.path, l)).filter((t) => t === 'VideoGame')).toHaveLength(1);
      for (const m of modes) expect(types(inLang(m.path, l))).not.toContain('VideoGame');
    }
  });
  it('write the version of the app into its own part only, and only once', () => {
    const text = inScript(structured('/download/'));
    expect(text).not.toContain('softwareVersion');
    const now = versioned(text, '1.10', 57094215)!;
    const graph = (JSON.parse(now) as { '@graph': Record<string, unknown>[] })['@graph'];
    expect(graph.filter((n) => n.softwareVersion)).toEqual([
      expect.objectContaining({ softwareVersion: '1.10', fileSize: '54 MB' }),
    ]);
    expect(graph).toHaveLength(structured('/download/').length);
    expect(versioned(now, '1.10', 57094215)).toBeUndefined();
    expect(versioned(inScript(structured('/about/')), '1.10', 1)).toBeUndefined();
    expect(versioned('{', '1.10', 1)).toBeUndefined();
  });
});

describe('what robots are told', () => {
  it('hides only pages about one visitor or one event, in every language', () => {
    const shut = addresses.filter((a) => !indexed(a));
    expect(shut.sort()).toEqual(['/account/', '/app/', '/app/tv-test/', '/demos/party-page/']);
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
