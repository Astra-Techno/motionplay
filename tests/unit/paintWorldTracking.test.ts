/**
 * Paint Your World with a camera that is not perfect: made-up bodies with trembling, gaps, mixed-up
 * wrists, few pictures a second, children, and one arm. Everything is made by a seeded generator.
 */
import { describe, expect, it } from 'vitest';
import type { BodyState } from '@mp/game-kit';
import { createBodyTracking, type BodyDetection } from '@mp/motion-core';
import { StrokeSampler } from '../../apps/web/src/games/paint-your-world/core/sampler';
import { BLUE, RED, bodyOf, seeded, seen } from '../../packages/motion-core/test/fixtures/people';
import {
  CircleFinder,
  PenControl,
  type PenSettings,
} from '../../apps/web/src/games/paint-your-world/core/gestures';
import { forgetHands } from '../../apps/web/src/games/paint-your-world/core/newPainter';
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

/** What a brush makes of it: every line with its places, drawn 60 times a second. */
const linesOf = (ms: number, perSecond: number, body: (t: number) => BodyState | null) => {
  const reader = new HandsReader();
  const glide = new HandGlide();
  const lines: { x: number; y: number; t: number }[][] = [];
  let open: StrokeSampler | null = null;
  let now: BodyState | null = null;
  let read = -Infinity;
  for (let t = 0; t < ms; t += 1000 / 60) {
    if (t - read >= 1000 / perSecond - 1) {
      now = body(t) ?? now;
      read = t;
    }
    if (!now) continue;
    const { right, timestampMs } = reader.update(now, t);
    const goal = right.active ? { x: right.u * 8, y: right.v * 4.5 } : null;
    const at = glide.update(goal, timestampMs, 1000 / 60);
    if (!at) {
      open = null;
      continue;
    }
    if (!open) {
      open = new StrokeSampler();
      lines.push([]);
    }
    if (!open.add(at.x, at.y, 0, t)) open = null;
    else lines.at(-1)!.push({ ...at, t });
  }
  return lines;
};
const long = (line: readonly { x: number; y: number }[]): number =>
  Math.max(...line.map((p) => p.x)) - Math.min(...line.map((p) => p.x));

describe('no line that nobody painted', () => {
  it.each([30, 15, 7])('a wrist that is read far away once leaves no mark, %i a second', (rate) => {
    const step = 1000 / rate;
    const lines = linesOf(3000, rate, (t) =>
      body(t, {
        left: null,
        // Resting on the right; one reading is on the other side of the picture.
        right: t > 1500 && t < 1500 + step * 0.99 ? [-2.2, 0] : [0.7, 0.1],
      }),
    );
    expect(Math.max(...lines.filter((l) => l.length).map(long))).toBeLessThan(0.1);
  });

  it('a hand that is really somewhere else begins a new line there', () => {
    const lines = linesOf(3000, 30, (t) =>
      body(t, { left: null, right: t < 1500 ? [0.9, 0.1] : [-0.6, 0.1] }),
    ).filter((l) => l.length);
    expect(lines).toHaveLength(2);
    expect(Math.max(...lines.map(long))).toBeLessThan(0.1);
  });

  it('a quick sweep of the arm stays one line', () => {
    for (const rate of [30, 15]) {
      const lines = linesOf(2500, rate, (t) =>
        body(t, { left: null, right: [0.1 + 0.8 * Math.sin(t / 110), 0.1] }),
      ).filter((l) => l.length);
      expect(lines).toHaveLength(1);
    }
  });

  it.each([5, 2, 1.2])('a very slow computer, %s pictures a second, keeps its hands', (rate) => {
    const reader = new HandsReader();
    const out = play(reader, 20_000, rate, (t) => ({
      left: [-0.6 + 0.35 * Math.sin(t / 700), 0.25 * Math.cos(t / 540)],
      right: [0.6 + 0.35 * Math.sin(t / 700), -0.25 * Math.cos(t / 540)],
    })).filter((r) => r.t > 8000);
    expect(out.every((r) => r.hands.left.active && r.hands.right.active)).toBe(true);
  });

  it('joints that stay from before, because nobody is sure of the player, end the line', () => {
    const still = body(0, { left: null, right: [0.8, 0] });
    const after = (gap: number) =>
      linesOf(3000, 30, (t) =>
        t < 1000
          ? { ...still, joints: { ...still.joints! } }
          : t < 1000 + gap
            ? null
            : body(t, { left: null, right: [-0.3, 0] }),
      ).filter((l) => l.length);
    for (const gap of [300, 390, 1500]) {
      expect(after(gap)).toHaveLength(2);
      expect(Math.max(...after(gap).map(long))).toBeLessThan(0.1);
    }
  });

  it('somebody steps in front of the painter: nothing is painted for them, and no line joins the two', () => {
    const random = seeded(4);
    let deliver: (r: {
      detections: BodyDetection[];
      timestampMs: number;
      inferenceMs: number;
    }) => void = () => undefined;
    const tracking = createBodyTracking(null, {
      motion: { mirror: false },
      pipeline: {
        start: async () => undefined,
        stop: () => undefined,
        subscribe: (l: typeof deliver) => {
          deliver = l;
          return () => undefined;
        },
        getStats: () => ({ scheduler: null, fallbackReason: null }),
      } as never,
    });
    const ids = new Set<string | null | undefined>();
    tracking.subscribe((f) => void ids.add(f.playerId));
    const painter = { name: 'painter', x: -0.2, z: 2.6, height: 1.4, shirt: RED, handUp: false };
    let passing = 0;
    const lines = linesOf(8000, 15, (t) => {
      if (t > 1900 && !tracking.getPlayerLock().locked) tracking.lockPlayer();
      const people = [
        painter,
        ...(t > 3000 && t < 6000
          ? [
              {
                ...painter,
                name: 'passer',
                shirt: BLUE,
                z: 1.8,
                x: -1.6 + ((t - 3000) / 3000) * 3.2,
                handUp: true,
              },
            ]
          : []),
      ];
      const bodies = seen(people).map((p) => {
        const d = bodyOf(p, t, random);
        if (p.name === 'passer') passing++;
        // Both hold a hand out to the side, as painters do.
        const wrist = { ...d.landmarks[16]!, x: d.landmarks[12]!.x - 0.06, y: d.landmarks[12]!.y };
        return { ...d, landmarks: d.landmarks.map((l, i) => (i === 16 ? wrist : l)) };
      });
      deliver({ detections: bodies, timestampMs: t, inferenceMs: 20 });
      return tracking.tick(t);
    }).filter((l) => l.length > 3);
    expect(passing).toBeGreaterThan(20);
    expect([...ids].filter(Boolean)).toEqual(['p1']);
    expect(lines.length).toBeGreaterThan(0);
    // The painter's hand never moved, so nothing on the canvas may be longer than a dot.
    expect(Math.max(...lines.map(long))).toBeLessThan(0.6);
  });

  it("a new painter starts with the brush up, not on the last one's line", () => {
    const hands = {
      reader: new HandsReader(),
      pens: new PenControl(),
      glides: { left: new HandGlide(), right: new HandGlide() },
      circles: { left: new CircleFinder(), right: new CircleFinder() },
    };
    const gesture: PenSettings = {
      ...{ activation: 'gesture', hand: 'right', both: false, single: false },
    };
    // The first one raised the left hand once: since then the right one paints.
    const go = (from: number, ms: number, seen: (t: number) => Seen) => {
      let painted = false;
      let first: { x: number } | null = null;
      for (let t = from; t < from + ms; t += 33) {
        const h = hands.reader.update(body(t, seen(t)), t);
        painted = hands.pens.update(h, gesture, 33).right;
        const goal = h.right.active ? { x: h.right.u, y: h.right.v } : null;
        first ??= hands.glides.right.update(goal, t, 33);
      }
      return { painted, first };
    };
    go(0, 900, () => ({ left: [-0.3, -0.8], right: [0.6, 0] }));
    expect(go(900, 1200, () => ({ left: [-0.4, 1], right: [0.6, 0] })).painted).toBe(true);
    forgetHands(hands);
    // The next one is seen at once, with the hand somewhere else.
    const next = go(2100, 1500, () => ({ left: [-0.4, 1], right: [-0.1, 0] }));
    expect(next.painted).toBe(false);
    expect(next.first!.x).toBeLessThan(-0.2); // where their hand is, not on the way there
  });
});
