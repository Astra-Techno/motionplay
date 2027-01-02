import { describe, expect, it } from 'vitest';
import type { BodyState } from '@mp/motion-core';
import { HandPointer, handBox, type PointerView } from '../../packages/game-kit/src/hands/pointer';
import { PAUSE_HOLD_MS, PauseSign, armsCrossed } from '../../packages/game-kit/src/hands/pauseSign';
import { handBody, tremble, type Hands } from './helpers/handBody';

const FRAME = 50; // twenty readings a second

/** Replays a path; `way` says where the hands are at a time. */
function replay(
  way: (t: number) => Hands,
  ms: number,
  more: {
    p?: HandPointer;
    from?: number;
    hand?: 'auto' | 'left' | 'right';
    player?: string | null;
    body?: (t: number) => Partial<BodyState>;
    each?: (v: PointerView, t: number) => void;
  } = {},
): HandPointer {
  const p = more.p ?? new HandPointer();
  for (let t = more.from ?? 0; t < (more.from ?? 0) + ms; t += FRAME) {
    const v = p.update({
      body: handBody(way(t), t, more.body?.(t)),
      sure: true,
      playerId: more.player === undefined ? 'p1' : more.player,
      hand: more.hand ?? 'auto',
      nowMs: t,
    });
    more.each?.(v, t);
  }
  return p;
}
const right = (x: number, y: number) => (): Hands => ({ right: [x, y] });

describe('the cursor of a hand in the air', () => {
  it('reaches every corner with a comfortable arm, left and right alike', () => {
    for (const side of ['left', 'right'] as const) {
      const s = side === 'left' ? -1 : 1;
      const box = handBox(side, { arm: null, seated: false, nose: null });
      // Never straight up, never stretched: well inside an arm's length of 1.05.
      for (const x of [box.left, box.right]) expect(Math.abs(x - s * 0.36)).toBeLessThan(0.7);
      const corners: [number, number, number, number][] = [
        [box.left, box.top, 0, 0],
        [box.right, box.bottom, 1280, 720],
      ];
      for (const [x, y, sx, sy] of corners) {
        const p = replay(() => ({ [side]: [x, y] }), 1500);
        expect(p.now).toMatchObject({ active: true, hand: side });
        expect(p.now.x).toBeCloseTo(sx, 0);
        expect(p.now.y).toBeCloseTo(sy, 0);
      }
    }
  });

  it('a raised hand is the start of a round and never points', () => {
    expect(replay(right(0.4, -0.75), 1000).now.active).toBe(false);
    // The highest place of the box is still below the nose.
    expect(handBox('right', { arm: 1.4, seated: false, nose: -0.42 }).top).toBeGreaterThan(-0.42);
  });

  it('is smaller for short arms, and smaller and lower for somebody who sits', () => {
    const of = (arm: number, seated: boolean) => handBox('right', { arm, seated, nose: -0.42 });
    const wide = (b: ReturnType<typeof of>) => b.right - b.left;
    expect(wide(of(0.85, false))).toBeLessThan(wide(of(1.05, false)) * 0.85);
    expect(wide(of(1.05, true))).toBeLessThan(wide(of(1.05, false)) * 0.9);
    expect(of(1.05, true).top).toBeGreaterThan(of(1.05, false).top + 0.05);
  });

  it('a hand that hangs, rests on a hip or lies in the lap points at nothing', () => {
    expect(replay(() => ({}), 1000).now.active).toBe(false);
    const hips: Hands = {
      left: [-0.35, 0.9],
      right: [0.35, 0.9],
      elbowLeft: [-0.75, 0.5],
      elbowRight: [0.75, 0.5],
    };
    expect(replay(() => hips, 1000).now.active).toBe(false);
    const lap: Hands = { left: [-0.15, 0.85], right: [0.15, 0.85], seated: true };
    expect(replay(() => lap, 1000).now.active).toBe(false);
    // Arms folded in front of the chest: the forearms lie flat.
    const folded: Hands = {
      left: [0.22, 0.42],
      right: [-0.22, 0.46],
      elbowLeft: [-0.45, 0.45],
      elbowRight: [0.45, 0.45],
    };
    expect(replay(() => folded, 1000).now.active).toBe(false);
  });

  it('a hand that scratches the head, and hands that hold a phone together, choose nothing', () => {
    expect(replay(right(0.12, -0.5), 1000).now.idle).toBe(true);
    expect(replay(right(0.15, -0.66), 1000).now.active).toBe(false);
    const phone: Hands = { left: [-0.1, 0.15], right: [0.1, 0.15] };
    expect(replay(() => phone, 1000).now).toMatchObject({ idle: true });
  });

  it('a trembling hand gives a calm cursor, and a quick one is followed at once', () => {
    const seen: number[] = [];
    const size = 0.03; // the hand itself and the model's own doubt, five centimetres from end to end
    const shaking = (t: number): Hands => ({
      right: [0.3 + tremble(t, size), tremble(t + 9, size)],
    });
    const p = replay(shaking, 4000, { each: (v, t) => void (t > 1000 && seen.push(v.x)) });
    const spread = Math.max(...seen) - Math.min(...seen);
    const unfiltered = ((2 * size) / 1.2) * 1280;
    expect(spread).toBeLessThan(unfiltered * 0.6);
    expect(spread).toBeLessThan(40); // well inside the smallest target of 96

    const from = p.now.x;
    const to = handBox('right', { arm: null, seated: false, nose: null }).right - 0.1;
    replay(right(to, 0), 300, { p, from: 4000 });
    expect(p.now.x - from).toBeGreaterThan(450 * 0.85);
  });

  it('keeps the hand that points, and changes only when it is clearly down', () => {
    const p = replay(right(0.3, 0), 800);
    replay(() => ({ left: [-0.3, 0], right: [0.5, 0.1] }), 2000, { p, from: 800 });
    expect(p.now.hand).toBe('right');
    // Two lost readings are no change.
    replay(() => ({ left: [-0.3, 0], right: null }), 100, { p, from: 2800 });
    expect(p.now).toMatchObject({ active: true, hand: 'right' });
    replay(() => ({ left: [-0.3, 0] }), 300, { p, from: 2900 });
    expect(p.now.active).toBe(false);
    replay(() => ({ left: [-0.3, 0] }), 700, { p, from: 3200 });
    expect(p.now).toMatchObject({ active: true, hand: 'left' });
  });

  it("the player's own choice of hand comes first; the other one works when it is alone", () => {
    const both = (): Hands => ({ left: [-0.3, 0], right: [0.3, 0] });
    expect(replay(both, 800, { hand: 'left' }).now.hand).toBe('left');
    const p = replay(right(0.3, 0), 500, { hand: 'left' });
    expect(p.now.active).toBe(false);
    replay(right(0.3, 0), 800, { p, from: 500, hand: 'left' });
    expect(p.now).toMatchObject({ active: true, hand: 'right' });
    replay(both, 400, { p, from: 1300, hand: 'left' });
    expect(p.now.hand).toBe('left');
  });

  it('another person begins anew, and nobody has no cursor', () => {
    const p = replay(right(0.3, 0), 800);
    const { since } = p.now;
    replay(right(0.3, 0), 100, { p, from: 800, player: 'p2' });
    expect(p.now.active).toBe(false);
    replay(right(0.3, 0), 400, { p, from: 900, player: 'p2' });
    expect(p.now.active).toBe(true);
    expect(p.now.since).toBeGreaterThan(since);
    replay(right(0.3, 0), 500, { p, from: 1300, player: 'p2', body: () => ({ hint: 'no_body' }) });
    expect(p.now.active).toBe(false);
  });

  it('a page that stood still is no hand that went down and came back', () => {
    const p = replay(right(0.3, 0), 800);
    const { since } = p.now;
    // After half a second without a picture the first look finds the camera not ready yet.
    replay(right(0.3, 0), 100, { p, from: 1300, body: () => ({ hint: 'no_body' }) });
    expect(p.now).toMatchObject({ active: true, idle: true });
    replay(right(0.3, 0), 200, { p, from: 1400 });
    expect(p.now).toMatchObject({ active: true, idle: false, since });
  });
  it('a hand that came up just before the page stood still was not held up yet', () => {
    const p = replay(right(0.3, 0), 50);
    replay(right(0.3, 0), 50, { p, from: 900 });
    expect(p.now.active).toBe(false);
  });
});

describe('arms crossed for a pause', () => {
  const crossed: Hands = {
    left: [0.16, -0.02],
    right: [-0.16, 0],
    elbowLeft: [-0.3, 0.42],
    elbowRight: [0.3, 0.42],
  };
  function hold(h: Hands | ((t: number) => Hands), ms: number, more: Partial<BodyState> = {}) {
    const sign = new PauseSign();
    let fired = 0;
    for (let t = 0; t < ms; t += FRAME) {
      const hands = typeof h === 'function' ? h(t) : h;
      if (sign.update(handBody(hands, t, more), FRAME)) fired++;
    }
    return fired;
  }

  it('counts once when it is held, and not when it is short', () => {
    expect(hold(crossed, PAUSE_HOLD_MS - 200)).toBe(0);
    expect(hold(crossed, PAUSE_HOLD_MS + 200)).toBe(1);
    expect(hold(crossed, 8000)).toBe(1);
    const shaking = (t: number): Hands => ({
      ...crossed,
      left: [0.16 + tremble(t, 0.02), tremble(t + 3, 0.02)],
    });
    expect(hold(shaking, 2500)).toBe(1);
  });

  it('rests for a moment after a round began', () => {
    const sign = new PauseSign();
    sign.reset(2000);
    let at = 0;
    for (let t = 0; t < 6000 && !at; t += FRAME)
      if (sign.update(handBody(crossed, t), FRAME)) at = t;
    expect(at).toBeGreaterThan(3300);
  });

  it("none of the games' own moves is one", () => {
    const moves: Record<string, [Hands, Partial<BodyState>?]> = {
      'Wall Volley: set, both hands up': [{ left: [-0.15, -0.8], right: [0.15, -0.8] }],
      'Wall Volley: set with crossed wrists': [
        { ...crossed, left: [0.15, -0.8], right: [-0.15, -0.8] },
      ],
      'Wall Volley: bump, forearms together and low': [
        {
          left: [0.05, 0.75],
          right: [-0.05, 0.75],
          elbowLeft: [-0.25, 0.4],
          elbowRight: [0.25, 0.4],
        },
      ],
      'Motion Warriors: guard, both hands at the face': [
        {
          left: [-0.14, -0.3],
          right: [0.14, -0.3],
          elbowLeft: [-0.3, 0.3],
          elbowRight: [0.3, 0.3],
        },
      ],
      'Motion Warriors: charge': [{ left: [-0.3, -0.9], right: [0.3, -0.9] }, { bothRaised: true }],
      'Brain Jump: both hands for the middle': [{ left: [-0.3, -0.7], right: [0.3, -0.7] }],
      'a jab that stays out': [{ left: [0.2, -0.05], right: [0.25, 0], elbowLeft: [-0.3, 0.3] }],
      'a bat held in front, side on': [
        { ...crossed, width: 0.2, left: [0.05, 0.1], right: [-0.02, 0.2] },
      ],
      'hands on a bat, facing': [
        {
          left: [0.03, 0.2],
          right: [-0.03, 0.34],
          elbowLeft: [-0.4, 0.5],
          elbowRight: [0.4, 0.55],
        },
      ],
      'arms folded': [
        {
          left: [0.25, 0.4],
          right: [-0.25, 0.44],
          elbowLeft: [-0.42, 0.45],
          elbowRight: [0.42, 0.45],
        },
      ],
      'left and right mixed up by the camera': [
        { left: [0.3, 0], right: [-0.3, 0], elbowLeft: [0.45, 0.4], elbowRight: [-0.45, 0.4] },
      ],
    };
    for (const [name, [hands, more]] of Object.entries(moves)) {
      expect(armsCrossed(handBody(hands, 0, more)), name).toBe(false);
      expect(hold(hands, 3000, more), name).toBe(0);
    }
    // Waving crossed arms about is no sign either.
    const waving = (t: number): Hands => {
      const s = Math.sin(t / 110) * 0.4;
      return { ...crossed, left: [0.16 + s, 0], right: [-0.16 + s, 0] };
    };
    expect(hold(waving, 4000)).toBe(0);
  });
});
