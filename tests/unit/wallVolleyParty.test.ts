import { describe, expect, it } from 'vitest';
import type { BodyState } from '@mp/game-kit';
import { NO_BODY } from '../../packages/game-kit/src/game/runtime';
import {
  Dance,
  danceSeconds,
  mirrored,
  type DanceMark,
} from '../../apps/web/src/games/wall-volley/dance';
import {
  checkWear,
  dye,
  freshWear,
  rgb,
  shirts,
  soloWear,
  type Wear,
} from '../../apps/web/src/games/wall-volley/shirts';
import {
  changeShirt,
  join,
  loadTurns,
  maxPlayers,
  noTurns,
  turnsKey,
} from '../../apps/web/src/games/wall-volley/turns';

import {
  addRound,
  isOver,
  loadBattle,
  newBattle,
  roundOf,
  saveBattle,
  teamsKey,
  teamUp,
  totals,
  winner,
} from '../../apps/web/src/games/wall-volley/teams';

describe('Wall Volley shirts', () => {
  const line = () => {
    let t = noTurns;
    for (let i = 0; i < maxPlayers; i++) t = join(t, 'P' + i);
    return t;
  };
  it('gives every player a colour and a number nobody else has', () => {
    const wears = line().players.map((p) => p.wear);
    expect(new Set(wears.map((w) => w.shirt)).size).toBe(maxPlayers);
    expect(new Set(wears.map((w) => w.number)).size).toBe(maxPlayers);
    expect(wears[0]).toEqual(soloWear);
  });
  it('changes to the next free shirt and keeps the number', () => {
    const two = join(join(noTurns, 'Anu'), 'Ravi');
    const t = changeShirt(two, 'Anu');
    expect(t.players[0]!.wear).toEqual({ shirt: 2, number: 7 });
    expect(t.players[1]).toEqual(two.players[1]);
    // With all shirts taken there is only their own.
    expect(changeShirt(line(), 'P3').players[3]!.wear.shirt).toBe(3);
    expect(changeShirt(two, 'Nobody')).toBe(two);
  });
  it('keeps stored shirts and replaces broken or doubled ones', () => {
    const at = (wear: unknown, name: string) => ({
      name,
      rally: 1,
      score: 1,
      rounds: 1,
      at: 1,
      wear,
    });
    const raw = JSON.stringify({
      players: [
        at({ shirt: 4, number: 9 }, 'Anu'),
        at({ shirt: 4, number: 5 }, 'Ravi'),
        at({ shirt: 99, number: 'x' }, 'Amma'),
      ],
    });
    const store = {
      getItem: (k: string) => (k === turnsKey ? raw : null),
      setItem: () => undefined,
    };
    const wears: Wear[] = loadTurns(store, 2).players.map((p) => p.wear);
    expect(wears[0]).toEqual({ shirt: 4, number: 9 });
    expect(new Set(wears.map((w) => w.shirt)).size).toBe(3);
    expect(checkWear({}, [])).toEqual(freshWear([]));
  });
  it('dyes only the shirt’s own colours', () => {
    const skin = [0.7, 0.45, 0.3, 1];
    const from = new Float32Array([
      ...rgb(shirts[0]!.main),
      1,
      ...skin,
      ...rgb(shirts[0]!.trim),
      1,
    ]);
    const out = dye(from, shirts[1]!);
    expect([...out.slice(0, 3)].map((v) => v.toFixed(3))).toEqual(
      rgb(shirts[1]!.main).map((v) => v.toFixed(3)),
    );
    expect([...out.slice(4, 8)]).toEqual([...from.slice(4, 8)]);
    expect(out[8]).toBeCloseTo(rgb(shirts[1]!.trim)[0]);
    expect(from[0]).toBeCloseTo(1);
  });
});

describe('Wall Volley team battle', () => {
  const play = (...scores: number[]) =>
    scores.reduce((b, s, i) => addRound(b, s, 1000 + i), newBattle);
  it('alternates the teams, adds up their scores and names the winner', () => {
    let b = newBattle;
    const up: number[] = [];
    for (const s of [100, 50, 200, 400.4, 10, 0]) {
      expect(winner(b)).toBeNull();
      up.push(teamUp(b));
      b = addRound(b, s, 1);
    }
    expect(up).toEqual([0, 1, 0, 1, 0, 1]);
    expect(totals(b)).toEqual([310, 450]);
    expect(isOver(b)).toBe(true);
    expect(winner(b)).toBe(1);
    expect(addRound(b, 999, 2)).toBe(b);
    expect(winner(play(1, 1, 2, 2, 3, 3))).toBe('draw');
  });
  it('counts the rounds', () => {
    expect(
      [[], [1], [1, 1], [1, 1, 1, 1], [1, 1, 1, 1, 1, 1]].map((s) => roundOf(play(...s))),
    ).toEqual([1, 1, 2, 3, 3]);
  });
  it('goes on after a restart the same night only', () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    const b = play(100, 50, 70);
    saveBattle(store, b);
    expect(loadBattle(store, 2000)).toEqual(b);
    expect(loadBattle(store, 2000 + 13 * 3600_000)).toEqual(newBattle);
    for (const bad of [
      'oops',
      '{"at":1,"scores":[[1],[2,3]]}',
      '{"at":1,"scores":[["x"],[]]}',
      '{"at":1}',
    ]) {
      map.set(teamsKey, bad);
      expect(loadBattle(store, 2)).toEqual(newBattle);
    }
  });
});

describe('Wall Volley dance', () => {
  const at = (x: number, y: number) => ({ x, y, visible: true });
  const player = (swing: number): BodyState =>
    ({
      ...NO_BODY,
      hint: 'ok',
      joints: { leftWrist: at(500, 300 + swing), rightWrist: at(780, 300 - swing) },
    }) as unknown as BodyState;
  function perform(swing: (t: number) => number, seconds = danceSeconds) {
    const marks: DanceMark[] = [];
    const d = new Dance({ mark: (m) => marks.push(m) });
    for (let t = 0; t < seconds * 1000 && !d.done; t += 33) d.advance(33, player(swing(t / 1000)));
    return { d, marks };
  }
  it('fills the bar for a lively dancer and not for one who stands', () => {
    const lively = perform((t) => Math.sin(t * 9) * 170, 9);
    expect(lively.marks).toEqual(['nice', 'wow', 'star']);
    expect(lively.d.done).toBe(false);
    const still = perform((t) => Math.sin(t * 50) * 2, 11);
    expect(still.d.power).toBeLessThan(0.15);
    expect(still.marks).toEqual([]);
    expect(still.d.done).toBe(true);
  });
  it('does not count a joint that the camera loses and finds elsewhere', () => {
    let far = false;
    const jumping = perform(() => {
      far = !far;
      return far ? 300 : -300;
    }, 5);
    expect(jumping.d.power).toBe(0);
  });
  it('mirrors the player: sides swap and x turns round', () => {
    const joint = (x: number) => ({ x, y: 1, z: 0.2, visible: true });
    const p = {
      ...player(50),
      skeleton: {
        joints: { leftWrist: joint(-0.5), rightWrist: joint(0.3), nose: joint(0.1) },
        face: { x: 0.2, y: 0, z: 1 },
      },
    } as unknown as BodyState;
    const m = mirrored(p);
    expect(m.skeleton!.joints.rightWrist).toMatchObject({ x: 0.5, z: 0.2 });
    expect(m.skeleton!.joints.leftWrist.x).toBeCloseTo(-0.3);
    expect(m.skeleton!.face!.x).toBeCloseTo(-0.2);
    expect(m.joints!.rightWrist).toMatchObject({ x: 780, y: 350 });
    expect(mirrored(m)).toEqual(p);
  });
});
