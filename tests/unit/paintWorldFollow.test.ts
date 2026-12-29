import { describe, expect, it } from 'vitest';
import { HandGlide } from '../../apps/web/src/games/paint-your-world/core/follow';
import { StrokeSampler } from '../../apps/web/src/games/paint-your-world/core/sampler';

/** A hand on a circle of 2.4 units, once around in `turn` seconds. */
const hand = (ms: number, turn = 2.4) => {
  const a = (ms / 1000 / turn) * 2 * Math.PI;
  return { x: 2.4 * Math.cos(a), y: 2.4 * Math.sin(a) };
};
function follow(perSecond: number, frameMs: number, seconds = 6) {
  const glide = new HandGlide();
  const path: { x: number; y: number; ms: number }[] = [];
  let read = -1;
  for (let ms = 0; ms < seconds * 1000; ms += frameMs) {
    const n = Math.floor((ms * perSecond) / 1000);
    read = (n * 1000) / perSecond;
    const at = glide.update(hand(read), read + 1, frameMs)!;
    path.push({ ...at, ms });
  }
  return path;
}

describe('Paint Your World: the brush follows the hand', () => {
  for (const perSecond of [7, 12, 15, 30])
    for (const frameMs of [16.7, 33, 100])
      it(`never turns back on itself at ${perSecond} readings and ${Math.round(1000 / frameMs)} frames a second`, () => {
        const path = follow(perSecond, frameMs).slice(Math.ceil(1000 / frameMs));
        for (let i = 2; i < path.length; i++) {
          const [a, b, c] = [path[i - 2]!, path[i - 1]!, path[i]!];
          const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
          const long = Math.hypot(ux, uy) * Math.hypot(vx, vy);
          if (long > 1e-6) expect((ux * vx + uy * vy) / long).toBeGreaterThan(0.2);
          // On the circle, not across it.
          expect(Math.hypot(c.x, c.y)).toBeGreaterThan(1.85);
          expect(Math.hypot(c.x, c.y)).toBeLessThan(2.45);
        }
      });

  it('stays close behind: under 90 ms at 30 readings a second', () => {
    const path = follow(30, 16.7);
    const { x, y, ms } = path.at(-1)!;
    const late =
      (Math.atan2(hand(ms).y, hand(ms).x) - Math.atan2(y, x) + 4 * Math.PI) % (2 * Math.PI);
    expect((late / (2 * Math.PI)) * 2400).toBeLessThan(90);
  });

  it('makes one unbroken line of it, and a lost hand none across the gap', () => {
    const sampler = new StrokeSampler();
    for (const p of follow(12, 16.7)) expect(sampler.add(p.x, p.y, 0, p.ms)).toBe(true);
    const glide = new HandGlide();
    glide.update({ x: 0, y: 0 }, 1, 16);
    expect(glide.update(null, 2, 16)).toBeNull();
    expect(glide.update({ x: 5, y: 1 }, 3, 16)).toEqual({ x: 5, y: 1 });
  });
});
