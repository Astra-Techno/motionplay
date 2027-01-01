/**
 * Paint Your World with a camera that is not perfect: made-up bodies with trembling, gaps, mixed-up
 * wrists, few pictures a second, children, and one arm. Everything is made by a seeded generator.
 */
import { describe, expect, it } from 'vitest';
import type { BodyState } from '@mp/game-kit';
import { HandGlide } from '../../apps/web/src/games/paint-your-world/core/follow';
import {
  HandsReader,
  PX,
  ReachFinder,
  type HandsReading,
} from '../../apps/web/src/games/paint-your-world/core/hands';

type At = readonly [number, number];
interface Seen {
  left?: At | null;
  right?: At | null;
  confidence?: number;
  shake?: number;
  person?: boolean;
}
let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const body = (t: number, s: Seen): BodyState => {
  const shake = () => (random() - 0.5) * 2 * (s.shake ?? 0);
  const joint = (at: At | null | undefined, rest: At) => {
    const [x, y] = at ?? rest;
    return { x: 640 + (x + shake()) * PX, y: 245 + (y + shake()) * PX, visible: at !== null };
  };
  const joints = {
    nose: joint([0, -0.42], [0, 0]),
    leftShoulder: joint([-0.32, 0], [0, 0]),
    rightShoulder: joint([0.32, 0], [0, 0]),
    leftWrist: joint(s.left, [-0.45, 1.1]),
    rightWrist: joint(s.right, [0.45, 1.1]),
  };
  const here = s.person !== false;
  return {
    ...{ hint: here ? 'ok' : 'no_body', joints: here ? joints : null, timestampMs: t },
    confidence: s.confidence ?? 0.95,
  } as unknown as BodyState;
};
/** Plays readings at a rate and gives back what the game saw. */
const play = (
  reader: HandsReader,
  ms: number,
  perSecond: number,
  at: (t: number) => Seen,
  from = 0,
) => {
  const out: { t: number; hands: HandsReading }[] = [];
  for (let t = from; t < from + ms; t += 1000 / perSecond)
    out.push({ t, hands: reader.update(body(t, at(t)), t) });
  return out;
};
const wave = (t: number): Seen => ({
  left: [-0.6 + 0.3 * Math.cos(t / 400), 0.1 + 0.35 * Math.sin(t / 500)],
  right: [0.6 + 0.3 * Math.sin(t / 450), 0.1 + 0.35 * Math.cos(t / 520)],
});

describe('Paint Your World with an imperfect camera', () => {
  it.each([30, 15, 7])('sees both hands at %i readings a second', (rate) => {
    const seen = play(new HandsReader(), 3000, rate, wave).filter((r) => r.t > 400);
    expect(seen.every((r) => r.hands.left.active && r.hands.right.active)).toBe(true);
  });

  it('a trembling camera makes a still hand tremble less than a fingertip on the canvas', () => {
    const reader = new HandsReader();
    const glide = new HandGlide();
    const places: number[] = [];
    let last = { x: 0, y: 0 };
    let read = 0;
    for (let t = 0; t < 4000; t += 1000 / 60) {
      if (t - read > 33) {
        const h = reader.update(body(t, { left: null, right: [0.5, 0], shake: 0.012 }), t).right;
        last = { x: h.u, y: h.v };
        read = t;
      }
      const p = glide.update(last, read, 1000 / 60);
      if (p && t > 800) places.push(p.x);
    }
    const middle = places.reduce((a, b) => a + b, 0) / places.length;
    expect(Math.max(...places.map((u) => Math.abs(u - middle)))).toBeLessThan(0.04);
  });

  it('bridges a blink of the tracking, and lifts the brush for a real loss', () => {
    const reader = new HandsReader();
    play(reader, 1000, 30, wave);
    const blink = play(reader, 100, 30, (t) => ({ ...wave(t), right: null }), 1000);
    expect(blink.every((r) => r.hands.right.bx !== 0)).toBe(true); // still known where it was
    expect(blink.some((r) => r.hands.right.active)).toBe(false); // but nothing is painted unseen
    play(reader, 800, 30, (t) => ({ ...wave(t), right: null }), 1100);
    expect(reader.now.right.seen).toBe(false);
    expect(reader.now.left.active).toBe(true); // the other hand paints on
    play(reader, 400, 30, wave, 1900);
    expect(reader.now.right.active).toBe(true);
  });

  it('keeps left left when the model mixes the wrists up for a moment', () => {
    const reader = new HandsReader();
    play(reader, 1000, 30, () => ({ left: [-0.7, 0], right: [0.7, 0] }));
    const mixed = play(reader, 200, 30, () => ({ left: [0.7, 0], right: [-0.7, 0] }), 1000);
    expect(mixed.every((r) => r.hands.left.bx < 0 && r.hands.right.bx > 0)).toBe(true);
  });

  it('lets hands cross that really cross', () => {
    const reader = new HandsReader();
    const crossing = play(reader, 3000, 30, (t) => {
      const k = Math.min(1, t / 2000);
      return { left: [-0.7 + 1.4 * k, -0.2], right: [0.7 - 1.4 * k, 0.3] };
    });
    expect(crossing.at(-1)!.hands.left.bx).toBeGreaterThan(0.5);
    expect(crossing.at(-1)!.hands.right.bx).toBeLessThan(-0.5);
  });

  it('paints nothing while it is unsure, with nobody there, or with hands at rest', () => {
    const cases: Seen[] = [
      { ...wave(0), confidence: 0.2 },
      { person: false },
      { left: [-0.4, 1.1], right: [0.4, 1.1] },
    ];
    for (const seen of cases) {
      const reader = new HandsReader();
      const out = play(reader, 2000, 30, () => seen);
      expect(out.some((r) => r.hands.left.active || r.hands.right.active)).toBe(false);
    }
  });

  it('broken numbers from the model never reach the canvas', () => {
    const reader = new HandsReader();
    play(reader, 600, 30, wave);
    const out = play(reader, 600, 30, (t) => ({ ...wave(t), right: [NaN, 0.1] }), 600);
    for (const { hands } of out)
      for (const v of [hands.left.u, hands.left.v, hands.right.u, hands.right.v])
        expect(Number.isFinite(v)).toBe(true);
    expect(reader.now.left.active).toBe(true);
  });

  it('someone who comes back after a break paints again within half a second', () => {
    const reader = new HandsReader();
    play(reader, 1000, 30, wave);
    play(reader, 20_000, 30, () => ({ person: false }), 1000);
    const back = play(reader, 1000, 30, wave, 21_000);
    expect(back.find((r) => r.hands.left.active)!.t - 21_000).toBeLessThan(500);
  });

  it.each([
    ['a wide reach', 1.15, 0.7],
    ['a small child', 0.75, 0.5],
    ['little movement, sitting', 0.5, 0.32],
  ])('reaches every corner after measuring: %s', (_, out, high) => {
    const move = (t: number): Seen => ({
      left: [-out * (0.5 + 0.5 * Math.cos(t / 370)), -0.05 + high * Math.sin(t / 430)],
      right: [out * (0.5 + 0.5 * Math.cos(t / 350)), -0.05 + high * Math.cos(t / 410)],
    });
    const reader = new HandsReader();
    const finder = new ReachFinder(4000);
    for (const { hands } of play(reader, 5000, 30, move)) finder.add(hands, 1000 / 30);
    const box = finder.box();
    expect(box).not.toBeNull();
    reader.box = box!;
    const after = play(reader, 6000, 30, move, 6000).map((r) => r.hands.right);
    expect(Math.max(...after.map((h) => h.u))).toBeGreaterThan(0.9);
    expect(Math.max(...after.map((h) => h.v))).toBeGreaterThan(0.85);
    expect(Math.min(...after.map((h) => h.v))).toBeLessThan(-0.85);
  });

  it('one arm is enough: the other one missing for good changes nothing', () => {
    const reader = new HandsReader();
    const out = play(reader, 3000, 30, (t) => ({ left: null, right: wave(t).right! }));
    expect(out.filter((r) => r.t > 300).every((r) => r.hands.right.active)).toBe(true);
    expect(out.some((r) => r.hands.together)).toBe(false);
  });
});
