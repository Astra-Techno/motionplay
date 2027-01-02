import { describe, expect, it } from 'vitest';
import { GameRuntime, NO_BODY, seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  Run,
  fixedStep,
  type Hazard,
  type Effect,
  laneWidth,
  chargeGoal,
  laneFor,
  maxLate,
  practiceDistance,
  easyDistance,
  easySpacing,
  easySpeed,
  easyMaxLate,
  cameraDelay,
} from '../../apps/web/src/games/skybound/run';

function approach(kind: Hazard, body = false) {
  const r = new Run(seededRandom(42), undefined, body);
  r.objects.length = 0;
  r.objects.push({ kind, at: 6, x: 0, y: 0, taken: false });
  return r;
}
describe('Skybound course', () => {
  it('holds the course through a crossing, resumes in place and pauses on longer loss', () => {
    const runtime = new GameRuntime({ roundSeconds: 90 }, { instantKeyboard: true });
    const body = { ...NO_BODY, hint: 'ok' as const };
    let frames = 0;
    runtime.onFrame(() => frames++);
    runtime.requestStart();
    const started = runtime.tick(body, 20);
    expect(started.phase).toBe('playing');
    const before = frames;
    for (let i = 0; i < 5; i++) expect(runtime.tick(body, 100, true)).toEqual(started);
    expect(frames).toBe(before);
    expect(runtime.tick(body, 100).remainingMs).toBe(started.remainingMs - 100);
    expect(frames).toBe(before + 1);
    for (let i = 0; i < 12; i++) runtime.tick(body, 100, true);
    expect(runtime.getView()).toMatchObject({
      phase: 'paused',
      round: started.round,
      remainingMs: started.remainingMs - 100,
    });
    expect(frames).toBe(before + 1);
  });

  it('uses the detector time as a floor for delayed jumps without adding it to camera age', () => {
    expect(cameraDelay(1000, 953, 144)).toBe(0.144);
    expect(cameraDelay(1000, 810, 144)).toBe(0.19);
    expect(cameraDelay(1000, 975)).toBe(0.025);
    const run = new Run(seededRandom(42), undefined, true, false, true);
    run.input('jump', cameraDelay(1000, 953, 144));
    expect(run.y).toBeGreaterThan(1);
  });
  it.each([0, easyMaxLate])(
    'can finish Easy by following the cues with %ss camera delay',
    (late) => {
      for (const seed of [42, 120, 2345]) {
        const run = new Run(seededRandom(seed), undefined, true, false, true);
        const steps = new Set<string>();
        while (!run.done && run.time < 90) {
          const cue = run.cue;
          if (cue?.timing === 'now') {
            expect(steps.has(cue.action)).toBe(true);
            steps.clear();
            if (late) run.advance(late);
            if (cue.action === 'left' || cue.action === 'right') {
              run.steer(run.lane === 0 ? (cue.action === 'left' ? -0.4 : 0.4) : 0);
            } else run.input(cue.action, late);
          } else if (cue) steps.add(cue.action);
          run.advance(1 / 30);
        }
        expect(run.stumbles).toBe(0);
        expect(run.distance).toBeGreaterThanOrEqual(easyDistance);
        expect(run.cue).toBeNull();
      }
    },
  );
  it('only cues a wall if the current lane is blocked', () => {
    const run = new Run(seededRandom(42), undefined, true, false, true);
    // The first wall is in a side lane: nothing to do in the middle.
    run.advance(5);
    expect(run.cue).toBeNull();
    run.advance(3.6);
    const action = run.cue!.action;
    expect(run.cue).toEqual({ action: expect.stringMatching(/left|right/), timing: 'soon' });
    run.steer(-0.4);
    expect(run.cue).toBeNull();
    run.steer(0);
    run.advance(0.8);
    expect(run.cue).toEqual({ action, timing: 'now' });
    run.advance(1.6);
    expect(run.cue).toBeNull();
  });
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

describe('Skybound practice', () => {
  it('lays the course without obstacles, keeps the guiding coins and ends by itself', () => {
    for (const body of [false, true]) {
      const r = new Run(seededRandom(5), undefined, body, true);
      const coins = { side: 0, high: 0 };
      let fastest = 0;
      while (!r.done && r.time < 120) {
        expect(r.objects.every((o) => o.kind === 'coin')).toBe(true);
        for (const o of r.objects) {
          if (o.x !== 0) coins.side++;
          if (o.y > 2) coins.high++;
        }
        r.advance(0.5);
        fastest = Math.max(fastest, r.speed);
      }
      expect(r.hit).toBeNull();
      expect(r.done).toBe(true);
      expect(r.distance).toBeGreaterThanOrEqual(practiceDistance);
      expect(r.distance).toBeLessThan(practiceDistance + 1);
      // The trail still asks for lane changes and jumps, at the starting pace.
      expect(coins.side).toBeGreaterThan(0);
      expect(coins.high).toBeGreaterThan(0);
      // Starting speed 12 plus at most the coin rush's 2; a normal run nears 17 by 600 m.
      expect(fastest).toBeLessThanOrEqual(14.0001);
    }
  });
  it('keeps the normal course and its record rules when practice is off', () => {
    const r = new Run(seededRandom(5));
    r.advance(1);
    expect(r.practice).toBe(false);
    expect(r.objects.some((o) => o.kind !== 'coin')).toBe(true);
  });
});

/** Plays a run the simple way a child would: step out of a blocked lane, jump logs, duck gates. */
function autopilot(r: Run, seconds: number) {
  for (let t = 0; t < seconds && !r.done; t += fixedStep) {
    const near = r.objects.filter((o) => o.kind !== 'coin' && !o.taken && o.at > r.distance);
    const next = near.sort((a, b) => a.at - b.at)[0];
    if (next) {
      const ahead = next.at - r.distance;
      if (next.kind === 'barrier' && ahead < 8 && Math.abs(next.x - r.lane * laneWidth) < 0.1) {
        r.input(r.lane === 1 ? 'left' : 'right');
      } else if (next.kind === 'hurdle' && ahead < 2.2 && r.y === 0) r.input('jump');
      else if (next.kind === 'overhang' && ahead < 3 && !r.slide) r.input('slide');
    }
    r.advance(fixedStep);
  }
}
function hazards(r: Run) {
  return r.objects.filter((o) => o.kind !== 'coin');
}

describe('Skybound easy', () => {
  it('keeps the camera pace predictable during a magnetic rush and preserves the keyboard boost', () => {
    for (const body of [false, true]) {
      const r = new Run(seededRandom(42), undefined, body, false, true);
      r.objects.length = 0;
      r.charge = chargeGoal - 1;
      r.objects.push(
        { kind: 'coin', at: 1, x: 0, y: 0.9, taken: false },
        { kind: 'coin', at: 4, x: laneWidth, y: 0.9, taken: false },
      );
      r.advance(1);
      expect(r.rush).toBeGreaterThan(0);
      expect(r.coins).toBe(2);
      expect(r.bonus).toBe(30);
      if (body) expect(r.speed).toBe(easySpeed);
      else expect(r.speed).toBeGreaterThan(easySpeed);
    }
  });
  it('lays only simple, single, well-spaced obstacles at a slow steady pace and finishes', () => {
    for (const seed of [1, 5, 9, 23]) {
      for (const body of [false, true]) {
        const r = new Run(seededRandom(seed), undefined, body, false, true);
        expect(r.easy).toBe(true);
        expect(r.speed).toBe(easySpeed);
        const seen = new Map<number, string>();
        let fastest = 0;
        while (!r.done && r.time < 200) {
          const rows = new Set<number>();
          for (const o of hazards(r)) {
            expect(['barrier', 'hurdle', 'overhang']).toContain(o.kind);
            // One obstacle per row: never a double wall.
            expect(rows.has(o.at)).toBe(false);
            rows.add(o.at);
            seen.set(o.at, o.kind);
          }
          autopilot(r, 0.5);
          fastest = Math.max(fastest, r.speed);
        }
        expect(r.stumbles).toBe(0);
        expect(r.done).toBe(true);
        expect(r.distance).toBeGreaterThanOrEqual(easyDistance);
        expect(r.distance).toBeLessThan(easyDistance + 1);
        expect(r.clears).toBeGreaterThan(10);
        // Steady easy pace, plus at most the coin rush's 2.
        expect(fastest).toBeLessThanOrEqual(easySpeed + 2.0001);
        const rows = [...seen.keys()].sort((a, b) => a - b);
        for (let i = 1; i < rows.length; i++) {
          expect(rows[i]! - rows[i - 1]!).toBeGreaterThanOrEqual(easySpacing);
        }
        expect(new Set(seen.values())).toEqual(new Set(['barrier', 'hurdle', 'overhang']));
      }
    }
  });
  it('opens with walls to step around before the first log', () => {
    const r = new Run(seededRandom(3), undefined, false, false, true);
    r.advance(4);
    const first = hazards(r)
      .sort((a, b) => a.at - b.at)
      .slice(0, 3)
      .map((o) => o.kind);
    expect(first).toEqual(['barrier', 'barrier', 'hurdle']);
  });
  it('forgives a late jump, a late step and a late duck that end a normal run', () => {
    const cases: [Hazard, (r: Run) => void, number][] = [
      // Metres before the obstacle: too late for the full game, still in time for easy.
      ['hurdle', (r) => r.input('jump'), 1.6],
      ['barrier', (r) => r.input('left'), 1.8],
      ['overhang', (r) => r.input('slide'), 1.2],
    ];
    for (const [kind, move, ahead] of cases) {
      const results = [false, true].map((easy) => {
        const r = new Run(seededRandom(42), undefined, false, false, easy);
        r.objects.length = 0;
        r.objects.push({ kind, at: 20, x: 0, y: 0, taken: false });
        while (!r.hit && 20 - r.distance > ahead) r.advance(fixedStep);
        move(r);
        r.advance(1);
        return r.hit;
      });
      expect(results).toEqual([kind, null]);
    }
  });
  it('counts a camera move from further back than the full game does', () => {
    const late = easyMaxLate;
    expect(late).toBeGreaterThan(maxLate);
    for (const easy of [false, true]) {
      const r = new Run(seededRandom(42), undefined, true, false, easy);
      r.input('jump', 1);
      const expected = easy ? easyMaxLate : maxLate;
      expect(r.y).toBeCloseTo(9.9 * expected - 12 * expected * expected, 5);
    }
  });
  it('costs time at a collision instead of ending the run', () => {
    const r = new Run(seededRandom(42), undefined, false, false, true);
    r.objects.length = 0;
    r.objects.push({ kind: 'barrier', at: 6, x: 0, y: 0, taken: false });
    r.advance(1);
    expect(r.hit).toBe('barrier');
    expect(r.done).toBe(false);
    r.advance(2);
    expect(r.hit).toBeNull();
    expect(r.stumbles).toBe(1);
    expect(r.distance).toBeGreaterThan(7);
  });
  it('lets a visitor who does nothing see a wall go by first, and reach the finish all the same', () => {
    for (const seed of [1, 7, 42]) {
      const r = new Run(seededRandom(seed), undefined, true, false, true);
      const first = hazards(r).sort((a, b) => a.at - b.at)[0]!;
      expect(first.kind).toBe('barrier');
      expect(Math.abs(first.x)).toBe(laneWidth);
      let crashedAt = 0;
      while (!r.done && r.time < 300) {
        r.advance(1 / 30);
        if (r.hit && !crashedAt) crashedAt = r.time;
      }
      expect(crashedAt).toBeGreaterThan(8);
      expect(r.stumbles).toBeGreaterThan(1);
      expect(r.distance).toBeGreaterThanOrEqual(easyDistance);
      expect(r.time).toBeLessThan(150);
    }
  });
  it('leaves practice as it is when both are asked for', () => {
    const r = new Run(seededRandom(5), undefined, false, true, true);
    expect(r.practice).toBe(true);
    expect(r.easy).toBe(false);
    r.advance(1);
    expect(hazards(r)).toEqual([]);
  });
});

describe('Skybound with a camera', () => {
  it('puts the runner in the lane where the player stands, with hysteresis', () => {
    expect(laneFor(0, 0)).toBe(0);
    expect(laneFor(0.3, 0)).toBe(1);
    expect(laneFor(0.2, 1)).toBe(1); // still near the edge: stays
    expect(laneFor(0.2, 0)).toBe(0); // not far enough yet
    expect(laneFor(0.1, 1)).toBe(0);
    expect(laneFor(-0.3, 1)).toBe(-1);
    expect(laneFor(Number.NaN, -1)).toBe(-1);
  });
  it('returns to the middle lane when the player steps back to the middle', () => {
    const r = new Run(seededRandom(3), undefined, true);
    r.objects.length = 0;
    r.steer(0.35);
    r.advance(0.3);
    expect(r.x).toBe(laneWidth);
    r.steer(0.02);
    r.advance(0.3);
    expect(r.x).toBe(0);
    r.steer(-0.4);
    r.advance(0.3);
    expect(r.x).toBe(-laneWidth);
  });
  it('holds a noisy lane boundary only in Easy camera play and reacts on the first clear step', () => {
    const effects: Effect[] = [];
    const r = new Run(seededRandom(42), (s) => effects.push(s), true, false, true);
    for (const side of [1, -1]) {
      // Jitter around the guide, both on the way out and on the way back.
      for (const lane of [0, side]) {
        for (const offset of [0.26, 0.12, 0.25, 0.17, 0.13]) {
          r.steer(side * offset);
          r.advance(1 / 30);
          expect(r.lane).toBe(lane);
        }
        r.steer(side * (lane ? 0.11 : 0.27));
        expect(r.lane).toBe(lane ? 0 : side);
        const prev = r.x;
        r.advance(fixedStep);
        expect(Math.sign(r.x - prev)).toBe(lane ? -side : side);
      }
    }
    expect(effects.filter((s) => s === 'dodge')).toHaveLength(4);
    for (const practice of [false, true]) {
      const normal = new Run(seededRandom(42), undefined, true, practice);
      normal.steer(0.24);
      expect(normal.lane).toBe(1);
      normal.steer(0.14);
      expect(normal.lane).toBe(0);
    }
  });
  it.each([false, true])('times the wind-up at camera capture despite delays (Easy=%s)', (easy) => {
    const cap = easy ? easyMaxLate : maxLate;
    for (const [duckAge, gap, jumpAge] of [
      [cap, 0.075, cap],
      [cap, 0.175, cap],
      // The jump frame arrives further behind than the crouch. Its capture was 200 ms later.
      [0.05, 0.15 + cap, cap],
    ] as const) {
      const effects: Effect[] = [];
      const r = new Run(seededRandom(42), (s) => effects.push(s), true, false, easy);
      r.objects.length = 0;
      r.input('slide', duckAge);
      r.advance(gap);
      r.objects.push({
        kind: 'hurdle',
        at: r.distance + (easy ? 1 : 1.95),
        x: 0,
        y: 0,
        taken: false,
      });
      r.input('jump', jumpAge);
      expect(r.y).toBeCloseTo(9.9 * jumpAge - 12 * jumpAge ** 2);
      expect(r.slide).toBe(0);
      r.advance(1);
      expect(r.hit).toBeNull();
      expect(effects.filter((s) => s === 'launch')).toHaveLength(1);
    }
  });
  it('buffers a jump outside the wind-up window until a deliberate slide can release', () => {
    const effects: Effect[] = [];
    const r = new Run(seededRandom(42), (s) => effects.push(s), true, false, true);
    r.input('slide', 0.1);
    r.advance(0.175);
    r.input('jump', 0.01); // 265 ms between captures, past the 250 ms wind-up window
    r.advance(2 * fixedStep);
    expect(r.y).toBe(0);
    r.advance(0.05);
    expect(r.y).toBeGreaterThan(0);
    r.advance(1);
    expect(effects.filter((s) => s === 'launch')).toHaveLength(1);
  });
  it('queues at most one next jump until touchdown and never launches in mid-air', () => {
    const effects: Effect[] = [];
    const r = new Run(seededRandom(42), (s) => effects.push(s), true, false, true);
    r.input('jump', 0.2);
    r.advance(0.56);
    r.input('jump', 0.03);
    r.input('jump', 0.03);
    expect(r.vy).toBeLessThan(0);
    r.advance(1.1);
    expect(effects.filter((s) => s === 'launch' || s === 'land')).toEqual([
      'launch',
      'land',
      'launch',
      'land',
    ]);
  });
  it('keeps a jump when the crouch before it was read as a duck', () => {
    for (const gapMs of [0, 100, 150, 240]) {
      const lag = gapMs / 1000;
      const body = new Run(() => 0.5, undefined, true);
      const keys = new Run(() => 0.5);
      for (const r of [body, keys]) {
        r.objects.length = 0;
        r.objects.push({ kind: 'gap', at: 12 * (lag + 0.3), x: 0, y: 0, taken: false });
        if (lag) r.input('slide');
        r.advance(lag);
        r.input('jump');
        r.advance(1.5);
      }
      expect(body.hit, 'body ' + gapMs).toBeNull();
      // The keyboard keeps its own rules: a jump in the first moments of a slide waits.
      if (gapMs === 100) expect(keys.hit).toBe('gap');
    }
  });
  it('never slams the runner down from a squat in the air, but slides on landing', () => {
    const r = approach('gap', true);
    r.input('jump');
    r.advance(0.35);
    r.input('slide'); // knees bending after a real landing, while the runner is still high
    r.advance(1.2);
    expect(r.hit).toBeNull();
    expect(r.slide).toBe(0);

    const late = new Run(() => 0.5, undefined, true);
    late.objects.length = 0;
    late.input('jump');
    late.advance(0.7);
    late.input('slide'); // just before touchdown
    late.advance(0.3);
    expect(late.y).toBe(0);
    expect(late.slide).toBeGreaterThan(0.9);
  });
  it('counts a jump from when the camera saw it, up to the limit', () => {
    // The runner is 0.1 s from a hurdle that needs about 0.15 s of warning.
    const setup = (body: boolean) => {
      const r = new Run(() => 0.5, undefined, body);
      r.objects.length = 0;
      r.objects.push({ kind: 'hurdle', at: 12 * 0.16, x: 0, y: 0, taken: false });
      r.advance(0.06);
      return r;
    };
    const keys = setup(false);
    keys.input('jump', 0.08);
    keys.advance(1);
    expect(keys.hit).toBe('hurdle');
    const body = setup(true);
    body.input('jump', 0.08);
    expect(body.y).toBeGreaterThan(0.6);
    body.advance(1);
    expect(body.hit).toBeNull();
    const capped = new Run(() => 0.5, undefined, true);
    capped.objects.length = 0;
    capped.input('jump', 5);
    expect(capped.vy).toBeCloseTo(9.9 - 24 * maxLate, 6);
  });
  it('ignores dodge-style lane steps and late times with the keyboard', () => {
    const r = new Run(() => 0.5);
    r.objects.length = 0;
    r.input('slide', 0.09);
    expect(r.slide).toBe(0);
    r.input('right');
    r.advance(0.3);
    expect(r.x).toBe(laneWidth);
  });
});
