import { describe, expect, it } from 'vitest';
import { Run, GAP, FINISH, distanceAt } from '../../apps/web/src/games/jungle-guardians/runner';
describe('Jungle runner', () => {
  it('bounds side steps and scores each fruit once', () => {
    const r = new Run(() => 0.1);
    r.act('left');
    r.act('left');
    r.tick(3000);
    expect(r.x).toBeCloseTo(-GAP);
    expect([r.score, r.chain, r.fruit]).toEqual([60, 4, 4]);
    expect(r.tick(500)).toEqual([]);
    r.act('right');
    r.tick(2600);
    expect(r.stumble).toBeGreaterThan(0);
    expect(r.chain).toBe(0);
    expect(r.score).toBe(60);
  });
  it('takes both gates by position', () => {
    const r = new Run(() => 0.5);
    r.act('left');
    r.tick(30000);
    expect(r.path).toBe('crystal-cave');
    r.act('right');
    r.act('right');
    r.tick(30000);
    expect(r.path).toBe('splash-lagoon');
  });
  it('keeps the trail bounded and stops at the hatch', () => {
    const r = new Run(() => 0.42);
    for (let i = 0; i < 87; i++) {
      r.tick(1000);
      expect(r.items.length).toBeLessThan(68);
    }
    expect(r.distance).toBe(FINISH);
    expect(r.hatch).toBeTruthy();
    r.tick(5000);
    expect(r.ms).toBe(90000);
    expect(new Run(() => 0.42).score).toBe(0);
  });
  it('agrees across frame rates', () => {
    const simulate = (step: number) => {
      const r = new Run(() => 0.33);
      r.act('right');
      for (let t = 0; t < 90000; t += step) r.tick(step);
      return [r.score, r.fruit, r.hatch, r.path, r.chain];
    };
    expect(simulate(50)).toEqual(simulate(10));
    expect(distanceAt(81) - distanceAt(80)).toBeGreaterThan(distanceAt(1));
  });
});

describe('camera steering', () => {
  it('starts moving below the old dodge threshold and snaps into a lane within 60ms', () => {
    const r = new Run(() => 0.42);
    r.steer(0.08);
    r.tick(100);
    expect(r.x).toBe(0);
    r.steer(0.18);
    r.tick(16);
    expect(r.x).toBeGreaterThan(0);
    r.steer(0.26);
    r.tick(60);
    expect(r.x).toBeGreaterThan(GAP * 0.9);
    expect(r.lane).toBe(1);
  });
  it('holds through jitter, switches directly and follows a return to center', () => {
    const r = new Run(() => 0.42);
    r.steer(-0.26);
    r.tick(3000);
    expect(r.score).toBe(60);
    r.steer(-0.19);
    r.tick(200);
    expect(r.x).toBeCloseTo(-GAP);
    r.steer(0.31);
    r.tick(80);
    expect(r.x).toBeGreaterThan(0.9 * GAP);
    r.steer(0);
    r.tick(60);
    expect(Math.abs(r.x)).toBeLessThan(0.1 * GAP);
    expect(r.lane).toBe(0);
  });
});
it('accepts a late camera jump once but still registers a missed log', () => {
  for (const jump of [true, false]) {
    const r = new Run(() => 0.42);
    r.steer(0);
    r.items = [{ kind: 'log', id: 999, at: distanceAt(0.5), lane: 0, done: false }];
    expect(r.tick(525)).toHaveLength(0);
    if (jump) r.act('jump');
    expect(r.tick(150).map((e) => e.miss)).toEqual([!jump]);
  }
});
