import { describe, expect, it } from 'vitest';
import {
  loadSave,
  recordMatch,
  storeSave,
} from '../../apps/web/src/games/motion-warriors/persistence';
import { RANKS } from '../../apps/web/src/games/motion-warriors/career';
import { RIVALS } from '../../apps/web/src/games/ring-rivals/rivals';
import { KEYS } from '../../packages/game-kit/src/account/keys';
import { ACHIEVEMENTS, reached } from '../../packages/game-kit/src/account/progress/achievements';
import { ADAPTERS } from '../../packages/game-kit/src/account/progress/adapters';
import { join, total, type Doc } from '../../packages/game-kit/src/account/progress/document';
import { GUEST, HALL, createLocker } from '../../packages/game-kit/src/account/progress/locker';
import { achievementNames } from '../../packages/game-kit/src/account/words';
import games from '../../website/contracts/games.json';
import { memory } from './helpers/accountStore';

const ANU = '11111111-1111-4111-8111-111111111111';
const RAVI = '22222222-2222-4222-8222-222222222222';

function device(name: string, store = memory()) {
  const opened = new Set<string>();
  let hour = 10;
  const open = () =>
    createLocker({
      store,
      adapters: ADAPTERS,
      stamp: () => `2027-01-02T${hour++}:00:00Z`,
      newName: () => name,
      opened: () => opened,
    });
  return {
    store,
    opened,
    /** A new page on the same device. */
    open,
    locker: open(),
    fight(xpOf = 1) {
      let save = loadSave(store);
      for (let i = 0; i < xpOf; i++)
        save = recordMatch(save, {
          won: true,
          accuracy: 0,
          perfectDodges: 0,
          bestCombo: 0,
          difficulty: 'normal',
        });
      storeSave(save, store);
      return save.career.xp;
    },
    xp: () => loadSave(store).career.xp,
    wins: () => loadSave(store).career.wins,
    run: (metres: number) => store.setItem('skybound.distance.v1', String(metres)),
    metres: () => Number(store.getItem('skybound.distance.v1') ?? 0),
  };
}
/** The server's side: one document for each player and game. */
function cloud() {
  const docs = new Map<string, Doc>();
  return {
    docs,
    sync(d: ReturnType<typeof device>, player: string) {
      for (const { game, data } of d.locker.due(player)) {
        const joined = join(docs.get(player + game) ?? {}, data);
        docs.set(player + game, joined);
        d.locker.sent(player, game, data, joined);
      }
      for (const [key, doc] of docs)
        if (key.startsWith(player)) d.locker.take(player, key.slice(player.length), doc);
      d.locker.bring();
    },
  };
}
const WARRIORS = 'motion-warriors';

describe('whose records the games have', () => {
  it('a device without players is left alone', () => {
    const d = device('tv');
    d.run(50);
    d.locker.collect();
    d.locker.bring();
    expect(d.locker.switchTo(GUEST)).toBe(false);
    expect([...d.store.data.keys()]).toEqual(['skybound.distance.v1']);
    expect(d.locker.owner()).toBeNull();
  });

  it('puts one player’s records away and brings the other’s', () => {
    const d = device('tv');
    d.run(500);
    expect(d.locker.switchTo(ANU)).toBe(true);
    expect(d.metres()).toBe(0); // the guest's are the guest's
    d.run(120);
    d.fight(2);
    d.locker.switchTo(RAVI);
    expect([d.metres(), d.wins()]).toEqual([0, 0]);
    d.run(90);
    d.locker.switchTo(ANU);
    expect([d.metres(), d.wins()]).toEqual([120, 2]);
    d.locker.switchTo(GUEST);
    expect([d.metres(), d.wins()]).toEqual([500, 0]);
  });

  it('counters of two devices add up, and what the cloud brings is never counted again', () => {
    const [tv, phone, server] = [device('tv'), device('phone'), cloud()];
    tv.locker.switchTo(ANU);
    phone.locker.switchTo(ANU);
    tv.fight(3);
    phone.fight(2);
    for (let i = 0; i < 4; i++)
      for (const d of [tv, phone]) {
        d.locker.collect();
        server.sync(d, ANU);
      }
    expect([tv.wins(), phone.wins()]).toEqual([5, 5]);
    tv.fight(1); // on top of a total that holds the phone's two
    for (let i = 0; i < 4; i++)
      for (const d of [tv, phone]) {
        d.locker.collect();
        server.sync(d, ANU);
      }
    expect([tv.wins(), phone.wins()]).toEqual([6, 6]);
    expect(server.docs.get(ANU + WARRIORS)!.count!['wins']).toEqual({ phone: 2, tv: 4 });
    expect(tv.xp()).toBe(300);
  });

  it('a new page on the same device changes nothing', () => {
    const [tv, server] = [device('tv'), cloud()];
    tv.locker.switchTo(ANU);
    server.docs.set(ANU + WARRIORS, { count: { wins: { phone: 7 } } });
    server.sync(tv, ANU);
    expect(tv.wins()).toBe(7);
    tv.fight(1);
    for (let i = 0; i < 3; i++) {
      tv.locker = tv.open();
      tv.locker.collect();
      tv.locker.bring();
      server.sync(tv, ANU);
    }
    expect(tv.wins()).toBe(8);
    expect(total(server.docs.get(ANU + WARRIORS)!, 'wins')).toBe(8);
  });

  it('never changes a game that is already in memory', () => {
    const [tv, server] = [device('tv'), cloud()];
    tv.locker.switchTo(ANU);
    tv.fight(1);
    tv.locker.collect();
    tv.opened.add(WARRIORS);
    server.docs.set(ANU + WARRIORS, { count: { wins: { phone: 10 } } });
    server.sync(tv, ANU);
    expect(tv.wins()).toBe(1); // the game would write its own number over it
    tv.fight(1);
    tv.locker.collect();
    server.sync(tv, ANU);
    tv.opened.clear(); // the page is loaded again
    tv.locker = tv.open();
    tv.locker.bring();
    expect(tv.wins()).toBe(12);
    expect(server.docs.get(ANU + WARRIORS)!.count!['wins']).toEqual({ phone: 10, tv: 2 });
  });

  it('a setting that was simply there never beats a real choice from another device', () => {
    const [tv, server] = [device('tv'), cloud()];
    tv.locker.switchTo(ANU);
    tv.fight(1); // writes the game's own default, "beginner"
    tv.locker.collect();
    server.docs.set(ANU + WARRIORS, {
      prefs: { difficulty: { v: 'hard', at: '2026-12-01T00:00:00Z' } },
    });
    server.sync(tv, ANU);
    expect(loadSave(tv.store).settings.difficulty).toBe('hard');
    const save = loadSave(tv.store);
    storeSave({ ...save, settings: { ...save.settings, difficulty: 'master' } }, tv.store);
    tv.locker.collect();
    server.sync(tv, ANU);
    expect(server.docs.get(ANU + WARRIORS)!.prefs!['difficulty']!.v).toBe('master');
  });

  it('asks once about a guest’s progress, and adds it to a player without losing anything', () => {
    const [tv, server] = [device('tv'), cloud()];
    tv.fight(2);
    tv.run(300);
    expect(tv.locker.hasQuestion()).toBe(true);
    expect(tv.locker.owner()).toBeNull(); // asking keeps nothing
    server.docs.set(`${ANU}skybound`, { best: { distance: 900 } });
    tv.locker.answer(ANU);
    expect(tv.locker.hasQuestion()).toBe(false);
    expect([tv.wins(), tv.metres()]).toEqual([0, 0]); // the guest begins anew
    tv.locker.switchTo(ANU);
    server.sync(tv, ANU);
    expect([tv.wins(), tv.metres()]).toEqual([2, 900]);
    // More by a guest later: nobody asks again.
    tv.locker.switchTo(GUEST);
    tv.run(10);
    expect(tv.locker.hasQuestion()).toBe(false);
  });

  it('the guest’s counts add to what the player had already on the same device', () => {
    const tv = device('tv');
    tv.locker.switchTo(ANU);
    tv.fight(3);
    tv.locker.switchTo(GUEST);
    tv.fight(2);
    tv.locker.answer(ANU);
    tv.locker.switchTo(ANU);
    expect(tv.wins()).toBe(5);
  });

  it('"leave it with the guest" changes nothing', () => {
    const tv = device('tv');
    tv.fight(2);
    tv.locker.answer(null);
    expect(tv.locker.hasQuestion()).toBe(false);
    expect(tv.wins()).toBe(2);
    tv.locker.switchTo(ANU);
    expect(tv.wins()).toBe(0);
    expect(tv.locker.due(ANU)).toEqual([]);
  });

  it('a hall has records of its own, which never go anywhere', () => {
    const tv = device('tv');
    tv.locker.switchTo(ANU);
    tv.fight(1);
    tv.locker.switchTo(HALL);
    tv.run(5000);
    tv.fight(30);
    tv.locker.switchTo(ANU);
    expect([tv.wins(), tv.metres()]).toEqual([1, 0]);
    expect(tv.locker.due(HALL)).toEqual([]);
    expect(tv.locker.due(ANU).map((d) => d.game)).toEqual([WARRIORS]);
  });

  it('every game has a best score and a number of rounds', () => {
    const tv = device('tv');
    tv.locker.switchTo(ANU);
    for (const score of [40, 90, 60, 0]) tv.locker.noteScore('cricket', score);
    expect(tv.locker.docs(ANU)['cricket']).toEqual({
      best: { score: 90 },
      count: { rounds: { tv: 4 } },
    });
  });

  it('a player who is gone leaves the device', () => {
    const tv = device('tv');
    tv.run(70);
    tv.locker.switchTo(ANU);
    tv.run(300);
    tv.locker.collect();
    tv.locker.keepOnly([RAVI]);
    expect(tv.locker.owner()).toBe(GUEST);
    expect(tv.metres()).toBe(70);
    expect(tv.store.data.get(KEYS.records)).not.toContain(ANU);
  });

  it('when the account is deleted, the active player’s records stay as the guest’s', () => {
    const [tv, server] = [device('tv'), cloud()];
    tv.run(70);
    tv.fight(1);
    tv.locker.switchTo(ANU);
    server.docs.set(ANU + WARRIORS, { count: { wins: { phone: 4 } } });
    server.sync(tv, ANU);
    tv.run(300);
    tv.locker.stayHere();
    expect([tv.metres(), tv.wins()]).toEqual([300, 5]);
    expect(tv.store.data.get(KEYS.records)).not.toContain(ANU);
  });

  it('another tab that changed the player is noticed', () => {
    const tv = device('tv');
    tv.locker.switchTo(ANU);
    const other = tv.open();
    other.switchTo(RAVI);
    tv.run(999);
    expect(tv.locker.collect()).toBe(false);
    tv.locker.noteScore('cricket', 5);
    expect(tv.locker.docs(ANU)).toEqual({});
  });

  it('something broken in the storage is a fresh start, not an error', () => {
    for (const text of [
      '{nope',
      '[]',
      '{"owner":5}',
      '{"owner":"guest","me":"x","docs":7,"due":{"a":"b"}}',
    ]) {
      const tv = device('tv', memory({ [KEYS.records]: text }));
      tv.run(20);
      tv.locker.switchTo(ANU);
      tv.locker.switchTo(GUEST);
      expect(tv.metres()).toBe(20);
    }
  });
});

describe('achievements', () => {
  const codes = (l: ReturnType<typeof device>['locker'], owner: string) =>
    l.marks(owner).map((m) => m.code);

  it('are those of the games themselves, each with a name the server takes', () => {
    const all = Object.entries(ACHIEVEMENTS).flatMap(([game, rules]) => {
      expect(games.ids).toContain(game);
      return rules.map((r) => r.code as string);
    });
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual(Object.keys(achievementNames).sort());
    for (const code of all) expect(code).toMatch(/^[a-z0-9][a-z0-9_-]{0,39}$/); // Progress.php
    const xp = (n: number): Doc => ({ count: { xp: { tv: n } } });
    const warrior = RANKS.find((r) => r.id === 'warrior')!.xp;
    expect(reached('motion-warriors', xp(warrior - 1))).toEqual([]);
    expect(reached('motion-warriors', xp(warrior))).toEqual(['warrior-rank']);
    expect(reached('ring-rivals', { set: { beaten: [...RIVALS] } })).toHaveLength(3);
    expect(reached('ring-rivals', { set: { beaten: RIVALS.slice(0, 3) } })).toEqual([
      'first-robot',
    ]);
    expect(reached('cricket', { best: { score: 99 } })).toEqual([]);
    expect(reached('toString', {})).toEqual([]);
  });

  it('two devices together reach what neither has alone, and the earlier day counts', () => {
    const [tv, phone] = [device('tv'), device('phone')];
    for (const d of [tv, phone]) {
      d.locker.switchTo(ANU);
      d.fight(4); // four wins, 200 points
      d.locker.collect();
      expect(codes(d.locker, ANU)).toEqual(['first-win']);
    }
    tv.locker.sent(ANU, 'motion-warriors', {}, phone.locker.docs(ANU)['motion-warriors']!);
    expect(codes(tv.locker, ANU)).toEqual(['first-win', 'warrior-rank']);
    expect(tv.locker.due(ANU).map((i) => i.game)).toEqual(['motion-warriors']);
    const mark = { game: 'motion-warriors', code: 'warrior-rank' };
    const at = () => tv.locker.marks(ANU).find((m) => m.code === 'warrior-rank')!.at;
    const before = at();
    tv.locker.takeMarks(ANU, [{ ...mark, at: '2027-06-01T00:00:00Z' }]);
    expect(at()).toBe(before);
    tv.locker.takeMarks(ANU, [{ ...mark, at: '2026-12-31T00:00:00Z' }]);
    expect(at()).toBe('2026-12-31T00:00:00Z');
  });

  it('a guest’s go along to the player they are given to; a hall has none', () => {
    const tv = device('tv');
    tv.locker.noteScore('cricket', 1);
    tv.fight();
    tv.locker.collect();
    const day = tv.locker.marks(GUEST)[0]!.at;
    tv.locker.answer(RAVI);
    expect(tv.locker.marks(RAVI)).toEqual([
      { game: 'motion-warriors', code: 'first-win', at: day },
    ]);
    expect(tv.locker.marks(GUEST)).toEqual([]);
    tv.locker.switchTo(RAVI);
    tv.locker.stayHere(); // the account is deleted
    expect(tv.locker.marks(GUEST)).toHaveLength(1);
    expect(tv.locker.marks(RAVI)).toEqual([]);
    const hall = device('hall');
    hall.locker.switchTo(ANU);
    hall.locker.switchTo(HALL);
    hall.fight();
    hall.locker.collect();
    expect(hall.locker.marks(HALL)).toEqual([]);
    hall.locker.keepOnly([]);
    expect(hall.locker.marks(ANU)).toEqual([]);
  });
});
