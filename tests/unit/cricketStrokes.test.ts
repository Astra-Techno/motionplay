import { describe, expect, it } from 'vitest';
import recorded from '../../apps/web/src/games/cricket/art/run.json';
import type { Build } from '../../apps/web/src/games/cricket/body';
import { Steady } from '../../apps/web/src/games/cricket/steady';
import {
  Batsman,
  batterFigure,
  downswingMs,
  strokeFor,
  sweetSpot,
  type P,
  type StrokeName,
} from '../../apps/web/src/games/cricket/strokes';

const names: readonly StrokeName[] = ['drive', 'pull', 'cut'];
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const build = recorded as unknown as Build;
/** What is seen of the batter: the bat in the game's directions, the hips to its right too. */
const seen = (b: Batsman, side: 'left' | 'right') => {
  const f = batterFigure(b.pose(), side, build, b.steps());
  return { grip: f.bat.at, bat: f.bat.dir, x: -f.hips[0], z: f.hips[2], turns: f.turns };
};
const blade = (f: { grip: P; bat: P }, down = sweetSpot): P => [
  f.grip[0] + f.bat[0] * down,
  f.grip[1] + f.bat[1] * down,
  f.grip[2] + f.bat[2] * down,
];
/** An early ball is still in front of him, a late one beside him. */
const balls: Readonly<Record<StrokeName, P>> = {
  drive: [0.6, 0.62, 0.5],
  pull: [0.68, 0.7, 0.72],
  cut: [0.68, 0.7, 0.2],
};

/** One ball: the bat goes up, comes down when told, and everything is back at the end. */
function play(name: StrokeName, inMs = 110, step = 10, side: 'left' | 'right' = 'right') {
  const b = new Batsman();
  const frames: { ms: number; f: ReturnType<typeof seen> }[] = [];
  for (let ms = -1500; ms < 2200; ms += step) {
    if (ms <= -inMs && ms + step > -inMs) b.play(name, -ms, balls[name]);
    b.advance(step, -ms - 100);
    frames.push({ ms: ms + step, f: seen(b, side) });
  }
  return frames;
}

describe("the batter's strokes", () => {
  it('meets the ball with the middle of the bat, and swings fastest there', () => {
    for (const name of names) {
      const frames = play(name);
      const at = frames.find((q) => q.ms === 0)!.f;
      expect(far(blade(at), balls[name]), name).toBeLessThan(0.12);
      let best = 0,
        when = 0;
      frames.forEach((q, i) => {
        const v = i ? far(blade(q.f), blade(frames[i - 1]!.f)) : 0;
        if (v > best) [best, when] = [v, q.ms];
      });
      expect(Math.abs(when), name).toBeLessThanOrEqual(downswingMs);
    }
  });

  it('keeps the bat up for a swing that is seen late, and then plays the whole stroke', () => {
    for (const side of ['left', 'right'] as const) {
      const b = new Batsman();
      const up: number[] = [];
      const after: number[] = [];
      let hit = 0;
      for (let ms = -1500; ms < 2400; ms += 40) {
        if (ms === 900) b.play('drive', 240, balls.drive);
        b.advance(40, -ms, 700);
        const f = seen(b, side);
        if (ms > -200 && ms < 860) up.push(blade(f, 0.8)[1]);
        if (ms === 1100) hit = Math.hypot(...blade(f).map((v, i) => (i ? v - balls.drive[i]! : 0)));
        if (ms > 1300 && ms < 1500) after.push(blade(f, 0.8)[1]);
      }
      expect(Math.min(...up), side).toBeGreaterThan(1.4);
      expect(hit, side).toBeLessThan(0.2);
      expect(Math.min(...after), side).toBeGreaterThan(1.2);
    }
  });

  it('lifts the bat behind him before the ball, and follows through after it', () => {
    const at = (name: StrokeName, ms: number) => blade(play(name).find((q) => q.ms === ms)!.f, 0.8);
    for (const name of names) {
      expect(at(name, -200)[1], name).toBeGreaterThan(1.4); // up
      expect(at(name, -200)[2], name).toBeLessThan(-0.4); // and back
      expect(at(name, 300)[1], name).toBeGreaterThan(1.4);
    }
    // A drive goes at the bowler, a pull round to the leg side, a cut to the off side.
    expect(at('drive', 80)[2]).toBeGreaterThan(1);
    expect(at('pull', 170)[0]).toBeLessThan(-0.6);
    expect(at('cut', 80)[0]).toBeGreaterThan(0.6);
  });

  it('stands still while he waits, and never jumps, whatever moment the swing comes', () => {
    const b = new Batsman();
    const first = seen(b, 'right');
    for (let i = 0; i < 400; i++) {
      b.advance(16);
      expect(far(seen(b, 'right').grip, first.grip)).toBeLessThan(0.01);
    }
    for (const name of names)
      for (const inMs of [110, 180, 330]) {
        const frames = play(name, inMs, 5);
        for (let i = 1; i < frames.length; i++) {
          const [p, q] = [frames[i - 1]!.f, frames[i]!.f];
          expect(far(p.grip, q.grip), `${name} ${inMs} hands`).toBeLessThan(0.09);
          expect(Math.hypot(p.x - q.x, p.z - q.z), `${name} ${inMs} feet`).toBeLessThan(0.02);
        }
      }
  });

  it('is the mirror image for a left-hander', () => {
    const right = play('cut'),
      left = play('cut', 110, 10, 'left');
    right.forEach(({ f }, i) => {
      const g = left[i]!.f;
      expect(g.grip[0]).toBeCloseTo(-f.grip[0], 6);
      expect(g.x).toBeCloseTo(-f.x, 6);
      // His right arm (bone 14) does what a right-hander's left arm (bone 6) does.
      const [a, c] = [f.turns[6]!, g.turns[14]!];
      expect([c[0], -c[1], -c[2], c[3]].map((v, k) => Math.abs(v - a[k]!) < 1e-6)).toEqual(
        Array(4).fill(true),
      );
      expect(g.bat[1]).toBeCloseTo(f.bat[1], 6);
    });
  });

  it('picks the stroke by the timing', () => {
    expect([-250, -40, 90, 200].map((off) => strokeFor(off, 110))).toEqual([
      'pull',
      'drive',
      'drive',
      'cut',
    ]);
  });
});

describe('a steady value', () => {
  it('ignores odd readings and follows a real change', () => {
    const s = new Steady<string>(900);
    expect(s.update('right', 16)).toBe('right');
    for (let i = 0; i < 300; i++)
      expect(s.update(i % 30 < 14 ? 'left' : 'right', 50)).toBe('right');
    s.update('right', 16);
    let ms = 0;
    while (s.update('left', 16) === 'right') ms += 16;
    expect(ms).toBeGreaterThan(800);
    expect(ms).toBeLessThan(1000);
  });
});
