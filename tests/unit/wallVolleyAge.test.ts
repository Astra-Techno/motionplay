import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { ReadingAge, mostExtra } from '../../apps/web/src/games/wall-volley/age';
import { Rally } from '../../apps/web/src/games/wall-volley/rally';

function camera(age: number, every: number) {
  const a = new ReadingAge();
  for (let t = 1000; t < 6000; t += 16) {
    const taken = Math.floor((t - age) / every) * every;
    a.update(taken, t);
  }
  return a;
}
describe('the age of a reading (G12)', () => {
  it('asks for no extra time with a quick camera, more with a slow phone, and has a limit', () => {
    expect(camera(40, 33).extra).toBe(0);
    expect(camera(200, 66).extra).toBeGreaterThan(0.12);
    expect(camera(450, 120).extra).toBe(mostExtra);
    expect(new ReadingAge().extra).toBe(0);
  });
  it('leaves out a hitch and a pause', () => {
    const a = new ReadingAge();
    for (let t = 1000; t < 3000; t += 40) a.update(t - 30, t);
    a.update(3000, 3600);
    a.update(9000, 9030);
    expect(a.extra).toBe(0);
  });
  it('counts a smash that was made in time and heard of late, at any ball speed', () => {
    const late = (age: number, extra: number, tempo: number) => {
      // advance() takes at most 0.1 s at once.
      const r = new Rally(seededRandom(3));
      r.tempo = tempo;
      r.extraLate = extra;
      while (r.phase !== 'incoming') r.advance(1 / 60);
      r.x = r.goal = r.arrival.x;
      while (r.timeToContact > 0) r.advance(1 / 120);
      for (let t = 0; t < age; t += 1 / 120) r.advance(1 / 120);
      r.show('smash');
      for (let i = 0; i < 30; i++) r.advance(1 / 60);
      return r.hits === 1;
    };
    for (const tempo of [0.9, 1, 1.25]) {
      expect(late(0.45, 0, tempo)).toBe(false);
      expect(late(0.45, 0.3, tempo)).toBe(true);
      expect(late(0.75, 0.3, tempo)).toBe(false);
    }
  });
});
