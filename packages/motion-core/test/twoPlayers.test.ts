import { describe, expect, it } from 'vitest';
import {
  NO_POINTS,
  PairMeter,
  TwoPlayers,
  addPoints,
  pairResult,
  type BodyDetection,
  type BodySide,
} from '../src';
import { playPair, type PairOutcome, type PairScene } from './fixtures/pairs';
import { BLUE, GREEN, RED, bodyOf, seeded, seen, walk, type Somebody } from './fixtures/people';

type Shirt = Somebody['shirt'];
const one = (x: number, more: Partial<Somebody> = {}): Somebody => ({
  name: 'one',
  x,
  z: 2.4,
  height: 1.35,
  ...more,
});
const two = (x: number, more: Partial<Somebody> = {}): Somebody => ({
  ...one(x, { z: 2.8, ...more }),
  name: 'two',
});
const wears = (shirt: Shirt) => (shirt ? { shirt } : {});
/** As people walk: slowly off, slowly to a stop. */
const stroll = (t: number, from: number, to: number, a: number, b: number): number => {
  const k = walk(t, from, to, 0, 1);
  return a + (b - a) * k * k * (3 - 2 * k);
};
const SPEEDS = [0.5, 1, 1.5, 2, 2.5];
const RATES = [7, 15, 30];
const RUNS = 8;

/** They walk past each other, `top` metres a second each in the middle. */
const cross = (top: number, a: Shirt, b: Shirt, after = 2500): PairScene => {
  const ms = (1500 * 1.4) / top;
  return {
    ms: 1500 + ms + after,
    at: (t) => [
      one(stroll(t, 1500, 1500 + ms, -0.7, 0.7), wears(a)),
      two(stroll(t, 1500, 1500 + ms, 0.7, -0.7), wears(b)),
    ],
  };
};
/** They walk up to each other, one before the other, and back again. */
const meet = (top: number, a: Shirt, b: Shirt): PairScene => {
  const ms = (1500 * 0.65) / top;
  const off = (t: number) =>
    t < 1500 + ms
      ? stroll(t, 1500, 1500 + ms, 0.7, 0.05)
      : stroll(t, 1500 + ms, 1500 + 2 * ms, 0.05, 0.7);
  return {
    ms: 3500 + 2 * ms,
    at: (t) => [one(-off(t), wears(a)), two(off(t), wears(b))],
  };
};
const runs = (scene: PairScene, hz: number, n = RUNS): PairOutcome[] =>
  Array.from({ length: n }, (_, i) => playPair(scene, hz, i + 1));

describe('who is who, two players in a locked round', () => {
  it.each([
    ['in different shirts', RED, BLUE],
    ['in the same shirt', RED, RED],
    ['without any colours', undefined, undefined],
  ] as const)('crossing at any speed never exchanges them: %s', (_, a, b) => {
    for (const top of SPEEDS)
      for (const hz of RATES)
        for (const o of runs(cross(top, a, b), hz)) {
          expect(o.swapped, `${top} m/s, ${hz}/s`).toBe(0);
          // Either they go on by themselves, or both wait. Never one without the other.
          if (a !== b) expect(o.ended, `${top} m/s, ${hz}/s`).toBe(true);
          else if (!o.ended) expect(o.asks).toBe(true);
          expect(o.ids).toEqual(['p1', 'p2']);
        }
  });

  it('two alike who meet and turn round are not taken for having crossed', () => {
    for (const shirt of [RED, undefined])
      for (const top of [0.5, 1, 1.5])
        for (const hz of RATES)
          for (const o of runs(meet(top, shirt, shirt), hz)) expect(o.swapped).toBe(0);
  });

  it('different shirts go on in under a second, without anybody doing anything', () => {
    for (const hz of RATES)
      for (const o of [...runs(cross(1, RED, BLUE), hz), ...runs(meet(1, RED, BLUE), hz)])
        expect(o.longestWaitMs).toBeLessThan(1000);
  });

  it('one stands behind the other for three seconds', () => {
    const scene = (a: Shirt, b: Shirt): PairScene => ({
      ms: 8000,
      at: (t) => [
        one(t < 4000 ? stroll(t, 1000, 2000, -0.7, 0.65) : stroll(t, 5000, 6000, 0.65, -0.7), {
          z: 3,
          ...wears(a),
        }),
        two(0.7, { z: 2.3, ...wears(b) }),
      ],
    });
    for (const hz of RATES) {
      for (const o of runs(scene(RED, BLUE), hz)) {
        expect(o.swapped).toBe(0);
        expect(o.ended).toBe(true);
      }
      for (const o of runs(scene(GREEN, GREEN), hz)) {
        expect(o.swapped).toBe(0);
        expect(o.bothRight).toBeGreaterThan(0);
        expect(o.asks).toBe(true);
      }
    }
  });

  it('alike after a crossing: both go to their own sides, hands up, and the ids are theirs again', () => {
    const back = (hands: boolean): PairScene => ({
      ms: 9000,
      at: (t) => [
        one(t < 4000 ? stroll(t, 1000, 2400, -0.7, 0.7) : stroll(t, 4000, 5400, 0.7, -0.7), {
          handUp: hands && t > 6000 && t < 7500,
        }),
        two(t < 4000 ? stroll(t, 1000, 2400, 0.7, -0.7) : stroll(t, 4000, 5400, -0.7, 0.7), {
          handUp: hands && t > 6000 && t < 7500,
        }),
      ],
    });
    for (const hz of RATES)
      for (const o of runs(back(true), hz)) {
        expect(o).toMatchObject({ swapped: 0, ended: true, ids: ['p1', 'p2'] });
        expect(o.sorted).toBe(2);
      }
    // Without hands nobody is guessed, however long it takes.
    for (const o of runs(back(false), 15)) expect(o).toMatchObject({ swapped: 0, ended: false });
  });

  it('standing side by side and missed by the model now and then: no pause without a reason', () => {
    const still: PairScene = {
      ms: 10_000,
      misses: 0.05,
      at: (t) => [one(-0.45 + 0.05 * Math.sin(t / 300)), two(0.45, { z: 2.4 })],
    };
    for (const hz of [15, 30]) for (const o of runs(still, hz)) expect(o.waits).toBe(0);
  });

  it('a third person is ignored, in front of them, beside them and waving', () => {
    const third = (shirt: Shirt, x: (t: number) => number, z: number, handUp = false) => ({
      ...one(0),
      name: 'three',
      z,
      handUp,
      x,
      shirt,
    });
    const scene = (t3: ReturnType<typeof third>, most: number): PairScene => ({
      ms: 9000,
      most,
      at: (t) => [
        one(-0.7, { shirt: RED }),
        two(0.7, { shirt: BLUE }),
        ...(t > 1000 && t < 6000 ? [{ ...t3, x: t3.x(t) } as Somebody] : []),
      ],
    });
    for (const most of [2, 3])
      for (const hz of RATES) {
        for (const o of [
          ...runs(
            scene(
              third(GREEN, (t) => walk(t, 1000, 6000, -2, 2), 1.9),
              most,
            ),
            hz,
          ),
          ...runs(
            scene(
              third(GREEN, () => 0, 2, true),
              most,
            ),
            hz,
          ),
          ...runs(
            scene(
              third(RED, () => 0.1, 2, true),
              most,
            ),
            hz,
          ),
        ]) {
          expect(o.stranger).toBe(0);
          expect(o.swapped).toBe(0);
          expect(o.ended).toBe(true);
        }
      }
  });

  it('one leaves: the other goes on being seen, and the one who comes back is known', () => {
    const scene = (a: Shirt, b: Shirt): PairScene => ({
      ms: 10_000,
      at: (t) => [
        one(t < 4000 ? stroll(t, 1000, 2000, -0.7, -3.5) : stroll(t, 5000, 6500, -3.5, -0.7), {
          ...wears(a),
          handUp: t > 7500,
        }),
        two(0.7, wears(b)),
      ],
    });
    for (const [a, b] of [
      [RED, BLUE],
      [RED, RED],
      [undefined, undefined],
    ] as const)
      for (const hz of RATES)
        for (const o of runs(scene(a, b), hz)) {
          expect(o.swapped).toBe(0);
          expect(o.right[1]).toBe(o.readings); // never punished for it
          expect(o.ended).toBe(true);
          expect(o.certainties).toContain('lost');
        }
  });

  it('the light changes for both at once: they stay who they are', () => {
    const warm = (s: readonly [number, number, number]) => [s[1], s[2], s[0]] as const;
    const o = playPair(
      {
        ms: 5000,
        at: (t) => [
          one(-0.7, { shirt: t < 2000 ? RED : warm(RED) }),
          two(0.7, { shirt: t < 2000 ? [230, 200, 20] : warm([230, 200, 20]) }),
        ],
      },
      15,
      3,
    );
    expect(o).toMatchObject({ swapped: 0, ended: true, waits: 0 });
  });
});

/** Both players over time, in front of the whole of `TwoPlayers`. */
class Room {
  readonly players = new TwoPlayers({ session: { countdownMs: 300 } });
  readonly moves: Record<BodySide, string[]> = { left: [], right: [] };
  readonly meter = new PairMeter();
  t = 0;
  private readonly random = seeded(5);

  /** `a` and `b` in metres on the screen: the left player has a negative x. */
  run(ms: number, people: (t: number) => readonly Somebody[], hz = 20): void {
    const end = this.t + ms;
    const from = this.t;
    for (; this.t < end; this.t += 1000 / hz) {
      const bodies: BodyDetection[] = seen(
        // The camera sees the room the other way round.
        people(this.t - from).map((p) => ({ ...p, x: -p.x })),
        3,
      ).map((p) => bodyOf(p, this.t, this.random));
      const frame = this.players.note(bodies, this.t);
      this.meter.note(
        [frame.picks.left, frame.picks.right],
        [this.players.lock.getIdentity(0), this.players.lock.getIdentity(1)],
        this.players.lock.people,
        this.t,
      );
      for (const e of frame.events) this.moves[e.seat].push(e.type);
      this.players.tick(this.t);
      this.players.update(1000 / hz);
    }
  }
  begin(): void {
    this.run(1500, () => [one(-0.7, { shirt: RED }), two(0.7, { shirt: BLUE })]);
    this.run(1700, () => [
      one(-0.7, { shirt: RED, handUp: true }),
      two(0.7, { shirt: BLUE, handUp: true }),
    ]);
  }
  get phase(): string {
    return this.players.getRound().phase;
  }
}
const jump = (t: number, at: number): number =>
  t > at && t < at + 500 ? 0.35 * Math.sin(((t - at) / 500) * Math.PI) : 0;

describe('TwoPlayers', () => {
  it('starts when both raise a hand, not for one alone', () => {
    const room = new Room();
    room.run(1500, () => [one(-0.7), two(0.7)]);
    room.run(2000, () => [one(-0.7, { handUp: true }), two(0.7)]);
    expect(room.phase).toBe('ready');
    room.run(1700, () => [one(-0.7, { handUp: true }), two(0.7, { handUp: true })]);
    expect(room.phase).toBe('playing');
    expect(room.players.getRound().active).toEqual(['left', 'right']);
    expect(room.players.lock.isLocked()).toBe(true);
  });

  it("gives every move to the one who made it, and keeps each one's joints in their own half", () => {
    const room = new Room();
    room.begin();
    room.run(2500, (t) => [
      one(-0.7, { shirt: RED, lift: jump(t, 500) }),
      two(0.7, { shirt: BLUE }),
    ]);
    expect(room.moves).toEqual({ left: ['jump'], right: [] });
    room.run(2500, (t) => [
      one(-0.7, { shirt: RED }),
      two(0.7, { shirt: BLUE, lift: jump(t, 500) }),
    ]);
    expect(room.moves).toEqual({ left: ['jump'], right: ['jump'] });
    const x = (side: BodySide) => room.players.getSeat(side).state.joints!.nose.x;
    expect(Math.abs(x('left') - 320)).toBeLessThan(40);
    expect(Math.abs(x('right') - 960)).toBeLessThan(40);
  });

  it('measures each on their own: standing in their own half is the right place', () => {
    const room = new Room();
    room.run(2500, () => [one(-0.7, { height: 1.1, shirt: RED }), two(0.7, { height: 1.75 })]);
    const [l, r] = (['left', 'right'] as const).map((s) => room.players.getCalibration(s));
    expect(l!.ready && r!.ready).toBe(true);
    expect(l!.items.position.level).toBe('ok');
    expect(r!.items.position.level).toBe('ok');
    expect(r!.items.height.value!).toBeGreaterThan(l!.items.height.value! * 1.2);
  });

  it('the seat stays with the person who walks over to the other side', () => {
    const room = new Room();
    room.begin();
    const ids = (['left', 'right'] as const).map((s) => room.players.getSeat(s).playerId);
    room.run(6000, (t) => [
      one(stroll(t, 300, 1700, -0.7, 0.7), { shirt: RED }),
      two(stroll(t, 300, 1700, 0.7, -0.7), { shirt: BLUE }),
    ]);
    expect((['left', 'right'] as const).map((s) => room.players.getSeat(s).playerId)).toEqual(ids);
    expect(room.phase).toBe('playing');
    room.moves.left.length = room.moves.right.length = 0;
    // Number one jumps on the right side of the room now: still the left player.
    room.run(2000, (t) => [
      one(0.7, { shirt: RED, lift: jump(t, 500) }),
      two(-0.7, { shirt: BLUE }),
    ]);
    expect(room.moves).toEqual({ left: ['jump'], right: [] });
    expect(room.meter.counts()).toMatchObject({ crossings: 1, suspected: 0, reported: 0 });
  });

  it('two alike who cross: the round stands still for both, and goes on after hands on both sides', () => {
    const room = new Room();
    room.run(1500, () => [one(-0.7), two(0.7)]);
    room.run(1700, () => [one(-0.7, { handUp: true }), two(0.7, { handUp: true })]);
    expect(room.phase).toBe('playing');
    room.moves.left.length = room.moves.right.length = 0;
    const left = room.players.getRound().remainingMs;
    room.run(4000, (t) => [
      one(stroll(t, 300, 1700, -0.7, 0.7), { lift: jump(t, 2500) }),
      two(stroll(t, 300, 1700, 0.7, -0.7)),
    ]);
    expect(room.players.getRound()).toMatchObject({
      phase: 'paused',
      waitFor: 'who',
      active: [],
    });
    expect(room.players.getRound().remainingMs).toBeGreaterThan(left - 1300);
    // A jump while nobody knows whose it is belongs to nobody.
    expect([...room.moves.left, ...room.moves.right]).not.toContain('jump');
    for (const s of ['left', 'right'] as const)
      expect(room.players.getSeat(s).raiseHand).toBe(true);
    const hands = { handUp: true };
    room.run(1500, () => [one(0.7, hands), two(-0.7, hands)]);
    room.run(1500, () => [one(0.7), two(-0.7)]);
    expect(room.phase).toBe('playing');
    expect(room.meter.counts()).toMatchObject({ uncertain: 1, sorted: 1 });
  });

  it('one leaves: that side stands still at once, the round after a moment; both back: a countdown', () => {
    const room = new Room();
    room.begin();
    const here = [one(-0.7, { shirt: RED }), two(0.7, { shirt: BLUE })];
    room.run(600, () => [here[1]!]);
    expect(room.players.getRound()).toMatchObject({
      phase: 'playing',
      waitFor: 'left',
      active: ['right'],
    });
    room.run(1500, () => [here[1]!]);
    const waiting = room.players.getRound();
    expect(waiting).toMatchObject({ phase: 'paused', waitFor: 'left' });
    room.run(5000, () => [here[1]!]);
    expect(room.players.getRound().remainingMs).toBe(waiting.remainingMs);
    const seenPhases = new Set<string>();
    for (let i = 0; i < 40; i++) {
      room.run(50, () => here);
      seenPhases.add(room.phase);
    }
    expect([...seenPhases]).toEqual(['paused', 'countdown', 'playing']);
  });

  it('before the round the side decides, and somebody who walks over takes their id along', () => {
    const room = new Room();
    room.run(1500, () => [one(-0.7, { shirt: RED }), two(0.7, { shirt: BLUE })]);
    const ids = () => (['left', 'right'] as const).map((s) => room.players.getSeat(s).playerId);
    const [a, b] = ids();
    room.run(4000, (t) => [
      one(stroll(t, 300, 1700, -0.7, 0.7), { shirt: RED }),
      two(stroll(t, 300, 1700, 0.7, -0.7), { shirt: BLUE }),
    ]);
    expect(ids()).toEqual([b, a]);
  });

  it('no readings at all: neither is sure, and the round waits', () => {
    const room = new Room();
    room.begin();
    for (let i = 0; i < 40; i++) {
      room.t += 50;
      room.players.tick(room.t);
      room.players.update(50);
    }
    expect(room.players.getRound()).toMatchObject({ phase: 'paused', waitFor: 'both', active: [] });
  });
});

describe('points for two', () => {
  it('together: one sum, and both have to bring their part', () => {
    const rules = { mode: 'together', goal: 10, each: 3 } as const;
    const alone = addPoints(NO_POINTS, 'left', 12);
    expect(pairResult(alone, rules)).toMatchObject({
      total: 12,
      reached: false,
      needs: ['right'],
      leader: null,
    });
    expect(pairResult(alone, rules).goalShare).toBeLessThan(1);
    expect(pairResult(addPoints(alone, 'right', 3), rules)).toMatchObject({
      reached: true,
      goalShare: 1,
      needs: [],
    });
  });
  it('against each other: a leader, or a draw; one side never costs the other anything', () => {
    const rules = { mode: 'against', drawWithin: 1 } as const;
    const score = addPoints(addPoints(NO_POINTS, 'left', 4), 'right', 3);
    expect(pairResult(score, rules).leader).toBeNull();
    expect(pairResult(addPoints(score, 'right', 4), rules).leader).toBe('right');
    expect(addPoints(score, 'left', -9)).toEqual({ left: 0, right: 3 });
  });
});
