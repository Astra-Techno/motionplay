import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  loadSave,
  parseSave,
  recordMatch,
  storeSave,
  updateSettings,
} from '../../apps/web/src/games/motion-warriors/persistence';
import { readRecords } from '../../apps/web/src/games/ring-rivals/store';
import { RIVALS } from '../../apps/web/src/games/ring-rivals/rivals';
import { ADAPTERS, type Records } from '../../packages/game-kit/src/account/progress/adapters';
import games from '../../website/contracts/games.json';
import { memory } from './helpers/accountStore';

const of = (game: string) => ADAPTERS.find((a) => a.game === game)!;
const source = (path: string) => readFileSync(`apps/web/src/games/${path}`, 'utf8');
const fight = {
  won: true,
  accuracy: 0.5,
  perfectDodges: 2,
  bestCombo: 4,
  difficulty: 'normal',
  punchesThrown: 20,
  punchesLanded: 10,
  attacksFaced: 9,
  attacksDefended: 3,
} as const;

describe('what the games keep, read and written from outside', () => {
  it('has games of this app only, each once', () => {
    const ids = ADAPTERS.map((a) => a.game);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(games.ids).toContain(id);
  });

  it('an empty device has nothing, and stays empty', () => {
    const store = memory();
    for (const a of ADAPTERS) {
      expect(a.read(store)).toBeNull();
      a.write(store, {});
      expect(a.read(store)).toBeNull();
    }
    expect(store.data.size).toBe(0);
  });

  it('Motion Warriors: career and ways to play go over; rank and unlocks follow by themselves', () => {
    const store = memory();
    let save = updateSettings(loadSave(store), {
      difficulty: 'hard',
      seated: true,
      language: 'ta',
    });
    for (let i = 0; i < 9; i++) save = recordMatch(save, { ...fight, date: '2027-01-01' });
    storeSave(save, store);
    const records = of('motion-warriors').read(store)!;
    expect(records.total).toMatchObject({
      xp: save.career.xp,
      wins: 9,
      matches: 9,
      punchesLanded: 90,
    });
    expect(records.best).toEqual({ bestCombo: 4 });
    expect(records.prefs).toEqual({
      difficulty: 'hard',
      seated: true,
      reducedFlash: false,
      reducedMotion: false,
    });

    const other = memory();
    of('motion-warriors').write(other, records);
    const there = loadSave(other);
    expect(there.career).toEqual(save.career);
    expect(there.stats).toEqual(save.stats);
    expect(there.settings.difficulty).toBe('hard');
    expect(there.settings.language).toBe('en'); // the room's, not the player's
    expect(there.venue.leaderboard).toEqual([]);
  });

  it('Motion Warriors: writing another player keeps the hall’s board and the loudness', () => {
    const store = memory();
    storeSave(
      updateSettings(recordMatch(loadSave(store), { ...fight, score: 1234, date: '2027-01-01' }), {
        musicVolume: 0.3,
      }),
      store,
    );
    of('motion-warriors').write(store, {});
    const save = loadSave(store);
    expect(save.career.xp).toBe(0);
    expect(save.stats.matches).toBe(0);
    expect(save.settings.musicVolume).toBe(0.3);
    expect(save.venue.leaderboard).toEqual([{ score: 1234, date: '2027-01-01' }]);
  });

  it('Motion Warriors: broken or very old saves are left to the game', () => {
    for (const text of ['{nope', '[]', '{"version":1,"xp":5}'])
      expect(of('motion-warriors').read(memory({ [SAVE_KEY]: text }))).toBeNull();
    expect(parseSave('{"version":1,"xp":5}').career.xp).toBe(5);
  });

  it('Ring Rivals: the best against every robot, and who was beaten', () => {
    const store = memory({
      'motionplay.ring-rivals': '{"best":{"tinker":320,"crown":"x"},"beaten":["tinker","nobody"]}',
    });
    const records = of('ring-rivals').read(store)!;
    expect(records).toEqual({ best: { tinker: 320 }, set: { beaten: ['tinker'] } });
    of('ring-rivals').write(store, { best: { volt: 9 }, set: { beaten: ['volt', 'tinker'] } });
    expect(readRecords(store.getItem('motionplay.ring-rivals'))).toEqual({
      best: { volt: 9 },
      beaten: ['tinker', 'volt'],
    });
    const all: Records = { best: Object.fromEntries(RIVALS.map((r, i) => [r, i + 1])) };
    of('ring-rivals').write(store, all);
    expect(of('ring-rivals').read(store)).toEqual(all);
    of('ring-rivals').write(store, {});
    expect(store.data.size).toBe(0);
  });

  it('Skybound and Wall Volley: single numbers, and who runs', () => {
    const store = memory({
      'skybound.distance.v1': '812',
      'skybound.easy.v1': 'NaN',
      'skybound.runner': 'woman',
      'wallvolley.rally.v1': '17',
    });
    expect(of('skybound').read(store)).toEqual({
      best: { distance: 812 },
      prefs: { runner: 'woman' },
    });
    expect(of('wall-volley').read(store)).toEqual({ best: { rally: 17 } });
    of('skybound').write(store, { best: { easy: 40 } });
    of('wall-volley').write(store, {});
    expect(Object.fromEntries(store.data)).toEqual({
      'skybound.easy.v1': '40',
      'skybound.runner': 'woman',
    });
  });

  it('uses the names that the games use themselves', () => {
    expect(source('skybound/bests.ts')).toContain("'skybound.distance.v1'");
    expect(source('skybound/bests.ts')).toContain("'skybound.easy.v1'");
    expect(source('skybound/mode.ts')).toContain("'skybound.runner'");
    expect(source('wall-volley/play.ts')).toContain("'wallvolley.rally.v1'");
    expect(source('ring-rivals/store.ts')).toContain("'motionplay.ring-rivals'");
    expect(SAVE_KEY).toBe('motion-warriors.save');
  });
});
