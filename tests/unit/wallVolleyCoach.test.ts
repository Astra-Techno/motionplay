/** A new player's first balls in Wall Volley, and how the game learns how far their moves go. */
import { describe, expect, it } from 'vitest';
import {
  Rally,
  gentleTempo,
  heights,
  startLives,
  type Shot,
} from '../../apps/web/src/games/wall-volley/rally';
import {
  Coach,
  allMoves,
  firstBalls,
  freeMisses,
  type Move,
} from '../../apps/web/src/games/wall-volley/coach';
import { Fitting, easyFit } from '../../apps/web/src/games/wall-volley/fitting';
import { usualFit, type Measures } from '../../apps/web/src/games/wall-volley/poses';
import {
  loadProfiles,
  profileOf,
  profilesKey,
} from '../../apps/web/src/games/wall-volley/profiles';

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

interface Ball {
  hint: Move | null;
  height: string;
  gentle: boolean;
  tempo: number;
}
/** Plays a round; `play` shows a shot (or nothing) in every frame. */
function round(play: (r: Rally, hint: Move | null) => Shot | null, known: Move[] = [], s = 60) {
  const balls: Ball[] = [];
  let coach: Coach | null = null;
  const struggling: Shot[] = [];
  const r: Rally = new Rally(seeded(7), (e) => {
    coach?.signal(e);
    if (e === 'throw') {
      balls.push({
        hint: coach?.hint ?? null,
        height: r.height,
        gentle: r.gentle,
        tempo: r.arrivalTime / r.timeToContact,
      });
    }
  });
  coach = new Coach(r, known, (shot) => struggling.push(shot));
  const atStart = { hint: coach.hint, phase: r.phase };
  for (let t = 0; t < s && !r.done; t += 1 / 60) {
    const shot = play(r, coach.hint);
    if (shot) r.show(shot);
    r.advance(1 / 60);
  }
  return { r, coach, balls, struggling, atStart };
}
/** Does what the ball needs, and runs to it. */
const able = (r: Rally): Shot => {
  r.steer(r.arrival.x);
  return r.cue?.shot ?? 'bump';
};

describe('the first balls', () => {
  it('come at once in the real round, slowly, one move after the other', () => {
    const { r, balls, coach, atStart } = round(able);
    expect(atStart).toEqual({ hint: 'bump', phase: 'serve' });
    expect(balls.slice(0, 4).map((b) => b.hint)).toEqual(firstBalls.map((b) => b.move));
    expect(balls.slice(0, 5).map((b) => b.gentle)).toEqual([true, true, true, true, false]);
    for (const b of balls.slice(0, 4)) expect(b.tempo).toBeCloseTo(gentleTempo, 1);
    // They count like any other ball.
    expect(r.score).toBeGreaterThan(0);
    expect(r.hits).toBeGreaterThan(4);
    expect(coach.known).toEqual(expect.arrayContaining(['bump', 'set', 'dig', 'step']));
  });

  it('are over for good for a player who has done every move', () => {
    const { balls } = round(able, [...allMoves]);
    expect(balls.length).toBeGreaterThan(5);
    expect(balls.every((b) => b.hint === null && !b.gentle)).toBe(true);
  });

  it('give one tip about the smash, until the player smashes', () => {
    const { balls } = round((r, hint) => (hint === 'smash' ? 'smash' : able(r)));
    const tips = balls.filter((b) => b.hint === 'smash');
    expect(tips).toHaveLength(1);
    expect(balls.indexOf(tips[0]!)).toBeGreaterThanOrEqual(4);
    // Nobody who never smashes is told for ever.
    expect(round(able).balls.filter((b) => b.hint === 'smash')).toHaveLength(2);
  });

  it('cost no life when missed, but not without end', () => {
    const { r, balls } = round(() => null, [], 90);
    expect(balls.filter((b) => b.gentle)).toHaveLength(freeMisses);
    expect(balls).toHaveLength(freeMisses + startLives);
    expect(r.done).toBe(true);
  });

  it('come again after a miss', () => {
    let tries = 0;
    const { balls } = round((r) => {
      if (r.height === 'high' && r.gentle && tries < 1) {
        if (r.phase === 'missed') tries++;
        return null;
      }
      return able(r);
    });
    expect(balls.slice(0, 5).map((b) => b.hint)).toEqual(['bump', 'set', 'set', 'dig', 'step']);
    expect(balls[1]!.height).toBe('high');
    expect(heights.high).toBeGreaterThan(heights.mid);
  });

  it('bring a hint back after two misses in a row, and make the move easier', () => {
    const { balls, struggling } = round(
      (r) => {
        r.steer(r.arrival.x);
        return r.height === 'high' ? null : (r.cue?.shot ?? null);
      },
      [...allMoves],
      300,
    );
    const high = balls.filter((b) => b.height === 'high').map((b) => b.hint);
    expect(high).toEqual([null, null, 'set']);
    expect(struggling[0]).toBe('set');
  });
});

describe('learning the limits from play', () => {
  const still: Measures = { handsUp: -1, handsApart: null, drop: 0 };
  function hold(f: Fitting, m: Partial<Measures>, ms = 500) {
    for (let t = 0; t < ms; t += 16) f.read(16, { ...still, ...m });
  }

  it('counts a small child’s moves from the first ball', () => {
    const f = new Fitting(null, []);
    expect(f.fit).toEqual(easyFit);
    expect(easyFit.setAbove).toBeLessThan(usualFit.setAbove);
    hold(f, { handsUp: 0.4 }); // not enough for the usual limit
    f.played('set');
    expect(f.fit.setAbove).toBeCloseTo(0.24);
    hold(f, { drop: 0.26 });
    f.played('dig');
    expect(f.fit.digDrop).toBeCloseTo(0.156);
    hold(f, { handsApart: 0.5 });
    f.played('bump');
    expect(f.fit.bumpApart).toBeCloseTo(0.75);
  });

  it('is never harder than the usual limits, whatever a tall player reaches', () => {
    const f = new Fitting(null, []);
    hold(f, { handsUp: 1.4, drop: 0.9 });
    f.played('set');
    f.played('dig');
    hold(f, { handsApart: 0.05 });
    f.played('bump');
    expect(f.fit).toEqual(usualFit);
    // Learned once; a lazy one later changes nothing.
    hold(f, { handsUp: 0.3 });
    f.played('set');
    expect(f.fit.setAbove).toBe(usualFit.setAbove);
  });

  it('starts from what is known, and counts early again when a move does not work', () => {
    const start = { setAbove: 0.45, bumpApart: 0.6, digDrop: 0.28 };
    const f = new Fitting(start, ['set', 'bump']);
    expect(f.fit).toEqual({ ...start, digDrop: easyFit.digDrop });
    f.reopen('set');
    expect(f.fit.setAbove).toBe(easyFit.setAbove);
    f.reopen('smash');
    expect(f.fit.bumpApart).toBe(0.6);
  });
});

describe('what is remembered', () => {
  it('knows players from before there were hints, and forgets with the limits', () => {
    const at = Date.UTC(2026, 11, 28);
    const kept = (p: object) => ({
      getItem: (k: string) => (k === profilesKey ? JSON.stringify({ 'p:': p }) : null),
      setItem: () => undefined,
    });
    const of = (p: object, now = at) => profileOf(loadProfiles(kept(p), now), '').moves;
    expect(of({ fit: usualFit, pace: 1, at })).toEqual(allMoves);
    expect(of({ fit: null, pace: 1, at })).toEqual([]);
    expect(of({ fit: usualFit, pace: 1, at, moves: ['set', 'fly'] })).toEqual(['set']);
    expect(of({ fit: usualFit, pace: 1, at }, at + 40 * 86_400_000)).toEqual([]);
  });
});
