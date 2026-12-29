import { describe, expect, it } from 'vitest';
import type { BatState } from '@mp/game-kit';
import { BatFollower, heldAs } from '../../apps/web/src/games/cricket/follow';
import bodies from '../../apps/web/src/games/cricket/art/bodies.json';
import type { Build } from '../../apps/web/src/games/cricket/body';
import { Batsman, batterFigure, type P } from '../../apps/web/src/games/cricket/strokes';
import { Over } from '../../apps/web/src/games/cricket/over';

const build = bodies.batter as unknown as Build;
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const seen = (deg: number, t = 0): BatState => ({
  look: 'seen',
  readings: [{ t, x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) }],
});

describe("the batter holds his bat as the player's", () => {
  it('gets there within half a second and never past it', () => {
    const f = new BatFollower();
    for (let i = 0; i < 60; i++) f.update(16, seen(-80), false);
    let top = -1;
    for (let i = 0; i < 32; i++) {
      f.update(16, seen(70), false);
      top = Math.max(top, f.direction[1]);
    }
    const [x, y] = heldAs(Math.cos((70 * Math.PI) / 180), Math.sin((70 * Math.PI) / 180));
    expect(Math.hypot(f.direction[0] - x, f.direction[1] - y)).toBeLessThan(0.08);
    expect(top).toBeLessThanOrEqual(y + 0.02);
  });

  it('stands still under a trembling reading and moves softly under few of them', () => {
    const b = new Batsman();
    const f = new BatFollower();
    let before: ReturnType<typeof batterFigure> | null = null;
    let most = 0;
    // Seven readings a second, each some degrees off, now and then none; then a slow lift.
    for (let ms = 0; ms < 8000; ms += 16) {
      const n = Math.floor(ms / 140);
      const deg = (ms < 5000 ? -80 : Math.min(70, -80 + (ms - 5000) * 0.15)) + ((n * 37) % 9) - 4;
      f.update(16, n % 11 === 5 ? { look: 'seen', readings: [] } : seen(deg, n), false);
      b.hold(f.direction, f.weight);
      b.advance(16);
      const now = batterFigure(b.pose(), 'right', build);
      if (before && ms > 1500) {
        const step = far(now.bat.dir, before.bat.dir);
        if (ms < 5000) expect(step).toBeLessThan(0.02);
        most = Math.max(most, step);
      }
      before = now;
    }
    // Never a jump: under 6 degrees a picture.
    expect(most).toBeLessThan(0.105);
    expect(before!.bat.dir[1]).toBeGreaterThan(0.5);
  });

  it('is the mirror image for a left-hander, and leaves without a bat', () => {
    const [r, l] = [new BatFollower(), new BatFollower()];
    for (let i = 0; i < 60; i++) {
      r.update(16, seen(20), false);
      l.update(16, seen(160), true);
    }
    expect(far(r.direction, l.direction)).toBeLessThan(1e-6);
    for (let i = 0; i < 60; i++) r.update(16, { look: 'none', readings: [] }, false);
    expect(r.weight).toBe(0);
  });
});

describe('the stroke of a real bat', () => {
  const ball = (stroke?: 'drive' | 'pull' | 'cut') => {
    const told: unknown[][] = [];
    const over = new Over({ delay: 0, pace: 'slow' }, { swing: (...a) => told.push(a) });
    while (over.clock < over.arrival || over.phase !== 'flight') over.advance(10);
    const at = over.arrival;
    over.swing({
      at,
      side: 'right',
      path: '',
      power: () => 1,
      ...(stroke ? { stroke: () => stroke } : {}),
    });
    while (!over.results.length) over.advance(10);
    return { told, result: over.results[0]! };
  };
  it('goes to the batter and into the results, and changes no runs', () => {
    const plain = ball();
    expect(plain.result.stroke).toBeNull();
    for (const s of ['drive', 'pull', 'cut'] as const) {
      const { told, result } = ball(s);
      expect(told.at(-1)![2]).toBe(s);
      expect(result.stroke).toBe(s);
      expect(result.runs).toBe(plain.result.runs);
    }
  });
});
