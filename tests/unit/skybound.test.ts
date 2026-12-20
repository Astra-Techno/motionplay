import { describe, expect, it } from 'vitest';
import { GameRuntime, NO_BODY, seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  Run,
  fixedStep,
  type Hazard,
  type Effect,
  laneWidth,
  chargeGoal,
} from '../../apps/web/src/games/skybound/run';

function approach(kind: Hazard) {
  const r = new Run(seededRandom(42));
  r.objects.length = 0;
  r.objects.push({ kind, at: 6, x: 0, y: 0, taken: false });
  return r;
}
describe('Skybound course', () => {
  it('continues through a clear lane and leaves the stone wall in the world', () => {
    const r = approach('barrier');
    r.input('left');
    r.advance(0.77);
    expect(r.x).toBe(-laneWidth);
    expect(r.hit).toBeNull();
    expect(r.objects[0]?.at).toBe(6);
    expect(r.distance).toBeGreaterThan(9);
    expect(r.clears).toBe(1);
  });
  it('hits the near face even during an incomplete lane change, then stops and holds the crash', () => {
    const r = approach('barrier');
    r.advance(0.38);
    r.input('right');
    r.advance(0.08);
    expect(r.hit).toBe('barrier');
    const d = r.distance;
    expect(d).toBeGreaterThanOrEqual(4.98);
    expect(d).toBeLessThan(5.09);
    r.input('jump');
    r.advance(2);
    expect(r.distance).toBe(d);
    expect(r.done).toBe(true);
    expect(r.objects[0]?.taken).toBe(false);
  });
  it.each(['hurdle', 'overhang', 'gap'] as const)(
    'requires body clearance through the whole %s',
    (kind) => {
      const r = approach(kind);
      r.advance(0.1);
      r.input(kind === 'overhang' ? 'slide' : 'jump');
      r.advance(1);
      expect(r.hit).toBeNull();
      expect(r.clears).toBe(1);
      const collision = approach(kind);
      collision.advance(0.9);
      expect(collision.hit).toBe(kind);
      if (kind === 'gap') expect(collision.y).toBeLessThan(-1);
    },
  );
  it('accepts an airborne lane change but catches an early landing in a gap', () => {
    const r = approach('gap');
    r.input('jump');
    r.advance(0.25);
    r.input('right');
    r.advance(0.19);
    expect(r.x).toBe(laneWidth);
    r.input('slide');
    r.advance(0.19);
    expect(r.hit).toBe('gap');
  });
  it('reproduces the same trajectory at 30, 60 and 144 Hz', () => {
    const snapshots = [30, 60, 144].map((hz) => {
      const r = new Run(seededRandom(7));
      r.input('right');
      for (let i = 0; i < 4 * hz; i++) r.advance(1 / hz);
      return [r.distance, r.x, r.score, r.coins, r.hit];
    });
    expect(snapshots[0]).toEqual(snapshots[1]);
    expect(snapshots[0]).toEqual(snapshots[2]);
  });
  it('collects a coin once and only starts a magnetic rush after the full charge', () => {
    const log: Effect[] = [];
    const r = new Run(
      () => 0.6,
      (s) => log.push(s),
    );
    r.objects.length = 0;
    r.charge = chargeGoal - 1;
    for (const x of [2.25, 0, -2.25])
      r.objects.push({ kind: 'coin', at: 1, x, y: 0.9, taken: false });
    r.advance(0.29);
    expect(r.coins).toBe(3);
    expect(log.filter((k) => k === 'rush')).toHaveLength(1);
    expect(r.bonus).toBe(50);
    r.advance(6.1);
    expect(r.rush).toBe(0);
  });
  it('always leaves a playable route at top speed, with bounded pools', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const r = new Run(seededRandom(seed));
      let last = -1,
        max = 0;
      while (!r.hit && r.distance < 2200) {
        const next = r.objects.find((o) => o.kind !== 'coin' && !o.taken);
        if (!next) throw Error('empty stretch');
        const eta = (next.at - r.distance) / r.speed;
        if (
          last !== next.at &&
          eta < (next.kind === 'barrier' ? 0.57 : next.kind === 'overhang' ? 0.32 : 0.41)
        ) {
          if (next.kind === 'barrier') {
            const route = r.objects.find((o) => o.at === next.at && o.kind === 'coin')!;
            const move = route.x - r.x;
            if (Math.abs(move) > 1) r.input(move > 0 ? 'right' : 'left');
          } else r.input(next.kind === 'overhang' ? 'slide' : 'jump');
          last = next.at;
        }
        max = Math.max(max, r.objects.length);
        r.advance(2 * fixedStep);
      }
      expect(r.hit, 'seed ' + seed + ' at ' + r.distance).toBeNull();
      expect(max).toBeLessThan(110);
      expect(r.speed).toBeGreaterThanOrEqual(20.99);
    }
  });
  it('only skips the countdown in the keyboard fast-start mode', () => {
    const normal = new GameRuntime({});
    const fast = new GameRuntime({}, { instantKeyboard: true });
    const body = { ...NO_BODY, hint: 'ok' as const };
    normal.requestStart();
    fast.requestStart();
    expect(normal.tick(body, 17).phase).toBe('countdown');
    expect(fast.tick(body, 17).phase).toBe('playing');
    fast.addScore(80);
    expect(fast.tick(NO_BODY, 17).phase).toBe('paused');
    fast.requestStart();
    fast.tick(body, 17);
    expect(fast.score).toBe(80);
    fast.finish();
    fast.tick(body, 17);
    fast.requestStart();
    expect(fast.tick(body, 17).phase).toBe('playing');
    expect(fast.score).toBe(0);
  });
});
