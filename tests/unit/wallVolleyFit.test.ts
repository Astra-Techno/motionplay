/** Wall Volley follows the player: the body check, the ball's speed, and what is remembered. */
import { describe, expect, it } from 'vitest';
import {
  BodyCheck,
  holdMs,
  stepMs,
  type CheckStep,
} from '../../apps/web/src/games/wall-volley/bodyCheck';
import { Pace, fastest, firstPace, slowest } from '../../apps/web/src/games/wall-volley/pace';
import { usualFit, type Measures } from '../../apps/web/src/games/wall-volley/poses';
import {
  fitOf,
  loadProfiles,
  maxProfiles,
  profileOf,
  saveProfiles,
  withProfile,
  type Profiles,
} from '../../apps/web/src/games/wall-volley/profiles';
import { Rally, perfectShot } from '../../apps/web/src/games/wall-volley/rally';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';

const still: Measures = { handsUp: -1, handsApart: null, drop: 0 };
function checking() {
  const log: string[] = [];
  const check = new BodyCheck({
    show: (step, first) => log.push((first ? 'first ' : '') + step),
    good: (step) => log.push('good ' + step),
  });
  const run = (ms: number, m: Partial<Measures>) => {
    for (let t = 0; t < ms; t += 20) check.advance(20, { ...still, ...m });
  };
  return { check, log, run };
}

describe('body check', () => {
  it('measures three held poses and asks for an easier part of each', () => {
    const { check, log, run } = checking();
    run(1500, { handsUp: 0.5 });
    run(1500, { handsApart: 0.3 });
    run(1500, { drop: 0.3 });
    expect(check.done).toBe(true);
    expect(check.measured).toBe(3);
    expect(log).toEqual([
      'first up',
      'good up',
      'together',
      'good together',
      'squat',
      'good squat',
    ]);
    expect(check.fit.setAbove).toBeCloseTo(0.3);
    expect(check.fit.bumpApart).toBeCloseTo(0.55);
    expect(check.fit.digDrop).toBeCloseTo(0.18);
  });
  it('never asks for less than a real pose or more than a tall adult needs', () => {
    const low = checking();
    low.run(1500, { handsUp: 0.16 });
    low.run(1500, { handsApart: 0.84 });
    low.run(1500, { drop: 0.17 });
    expect(low.check.fit).toEqual({ setAbove: 0.15, bumpApart: 0.9, digDrop: 0.15 });
    const high = checking();
    high.run(1500, { handsUp: 1.3 });
    high.run(1500, { handsApart: 0 });
    high.run(1500, { drop: 1 });
    expect(high.check.fit).toEqual({ setAbove: 0.5, bumpApart: 0.5, digDrop: 0.34 });
  });
  it('measures what is held, not a short wave or the way up', () => {
    const { check, run } = checking();
    run(800, {});
    run(300, { handsUp: 0.9 }); // too short
    run(100, {});
    expect(check.step).toBe('up' satisfies CheckStep);
    run(200, { handsUp: 0.2 }); // on the way up
    run(holdMs + 40, { handsUp: 0.8 });
    expect(check.step).toBe('together');
    expect(check.fit.setAbove).toBeCloseTo(0.48);
  });
  it('keeps the usual limits for a step that does not work out, and never waits forever', () => {
    const { check, run } = checking();
    run(stepMs * 3 + 100, {});
    expect(check.done).toBe(true);
    expect(check.measured).toBe(0);
    expect(check.fit).toEqual(usualFit);
  });
  it('can be skipped', () => {
    const { check } = checking();
    check.skip();
    expect(check.done).toBe(true);
  });
});

describe('ball speed that follows the player', () => {
  it('rises with hits, falls faster with misses, and stays in bounds', () => {
    const p = new Pace();
    expect(p.tempo).toBe(firstPace);
    p.hit(false);
    const up = p.tempo;
    expect(up).toBeGreaterThan(firstPace);
    p.miss();
    expect(up - p.tempo).toBeGreaterThan(0.05);
    const once = p.tempo;
    p.miss();
    expect(once - p.tempo).toBeGreaterThan(0.1);
    for (let i = 0; i < 20; i++) p.miss();
    expect(p.tempo).toBe(slowest);
    for (let i = 0; i < 200; i++) p.hit(true);
    expect(p.tempo).toBe(fastest);
    expect(p.next).toBeLessThan(fastest);
    expect(new Pace(NaN).tempo).toBe(firstPace);
  });

  /** A player who needs this long from the throw to the hit; returns how long the rallies got. */
  function play(needs: number, follow: boolean) {
    const pace = new Pace();
    let misses = 0;
    let thrown = 0;
    const r: Rally = new Rally(seededRandom(5), (e) => {
      if (e === 'throw') {
        thrown = 0;
        if (follow) r.tempo = pace.tempo;
      } else if (e === 'miss') {
        misses++;
        pace.miss();
      } else if (e === 'hit' || e === 'perfect') pace.hit(e === 'perfect');
    });
    let hits = 0;
    for (let i = 0; i < 60 * 240; i++) {
      r.lives = 3;
      thrown += 1 / 60;
      r.steer(r.arrival.x);
      if (r.phase === 'incoming' && thrown >= needs) r.show(perfectShot[r.height]);
      r.advance(1 / 60);
      hits = r.hits;
    }
    return { hits, misses, tempo: pace.tempo };
  }
  it('keeps a slow player in the game', () => {
    const fixed = play(2.3, false);
    const followed = play(2.3, true);
    expect(followed.misses).toBeLessThan(fixed.misses / 2);
    expect(followed.hits).toBeGreaterThan(fixed.hits);
    expect(followed.tempo).toBeLessThan(1);
  });
  it('speeds up for a quick one', () => {
    expect(play(0.5, true).tempo).toBeGreaterThan(1.2);
  });
});

describe('what is remembered of each player', () => {
  const store = () => {
    const kept = new Map<string, string>();
    return {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      kept,
    };
  };
  const fit = { setAbove: 0.3, bumpApart: 0.7, digDrop: 0.2 };
  const day = 86_400_000;
  it('comes back by name, whatever the capitals', () => {
    const s = store();
    saveProfiles(s, withProfile(withProfile({}, 'Anu', { fit }, day), 'anu', { pace: 0.8 }, day));
    const all = loadProfiles(s, 2 * day);
    expect(fitOf(all, 'ANU')).toEqual(fit);
    expect(profileOf(all, 'Anu').pace).toBe(0.8);
    expect(fitOf(all, 'Ravi')).toEqual(usualFit);
  });
  it('forgets old measurements and ignores broken data', () => {
    const s = store();
    saveProfiles(s, withProfile({}, 'Anu', { fit, pace: 0.8 }, day));
    expect(fitOf(loadProfiles(s, 40 * day), 'Anu')).toEqual(usualFit);
    for (const bad of ['{', 'null', '[]', '{"p:anu":{"at":5,"fit":{"setAbove":9},"pace":"x"}}']) {
      s.setItem('wallvolley.profiles.v1', bad);
      expect(profileOf(loadProfiles(s, day), 'anu')).toMatchObject({ fit: null, pace: firstPace });
    }
    expect(loadProfiles(null, day)).toEqual({});
  });
  it('makes room for new players', () => {
    let all: Profiles = {};
    for (let i = 0; i <= maxProfiles; i++) all = withProfile(all, 'P' + i, { pace: 1 }, i + 1);
    expect(Object.keys(all)).toHaveLength(maxProfiles);
    expect(profileOf(all, 'P0').at).toBe(0);
  });
});
