import { describe, expect, it } from 'vitest';
import type { SwingReading } from '@mp/game-kit';
import { defaultSwingConfig } from '../../packages/motion-core/src/body/swing';
import { PaceMeter } from '../../apps/web/src/games/cricket/pace';
import {
  Over,
  strikeMs,
  ballsInTest,
  contactMs,
  slowStrikeMs,
  flightMs,
  perfectMs,
  type BallResult,
  type OverEvents,
} from '../../apps/web/src/games/cricket/over';
import {
  ballRadius,
  contactAt,
  delivery,
  releaseAt,
  shotAt,
} from '../../apps/web/src/games/cricket/flight';
import { advice, explain, recordText } from '../../apps/web/src/games/cricket/explain';

/** Bowls until six balls are done; `off` gives each swing's distance from the right moment. */
function bowl(
  offs: readonly (number | null)[],
  options: { delay?: number; lag?: number; side?: 'left' | 'right' } = {},
  events: OverEvents = {},
) {
  const { delay = 0, lag = 60, side = 'right' } = options;
  const over = new Over({ delay, side, pace: 'medium' }, events);
  const sent = new Set<number>();
  for (let i = 0; i < 6000 && over.phase !== 'done'; i++) {
    over.advance(16);
    const off = offs[over.number - 1];
    const at = over.arrival + (off ?? 0);
    // The swing arrives a little after it was made.
    if (
      off !== null &&
      off !== undefined &&
      over.phase === 'flight' &&
      !sent.has(over.number) &&
      over.clock >= at + lag
    ) {
      sent.add(over.number);
      over.swing({ at, side, path: 'down', power: () => 0.8 });
    }
  }
  return over;
}

describe('the ball', () => {
  it('leaves the hand, bounces once, and is at the bat on time', () => {
    for (const ms of Object.values(flightMs)) {
      const start = delivery(-ms, ms, 'right');
      expect(start.z).toBeCloseTo(releaseAt.z, 1);
      expect(start.y).toBeCloseTo(releaseAt.y, 1);
      const bat = delivery(0, ms, 'right');
      expect(bat.z).toBeCloseTo(contactAt.z, 5);
      expect(bat.y).toBeCloseTo(contactAt.y, 5);
      let last = Infinity;
      let floor = Infinity;
      for (let t = -ms; t < 900; t += 8) {
        const p = delivery(t, ms, 'right');
        expect(p.z).toBeLessThan(last); // always towards the batter, never back
        expect(last === Infinity ? 0 : last - p.z).toBeLessThan(0.25); // and without a jump
        expect(p.y).toBeGreaterThanOrEqual(ballRadius - 1e-9);
        last = p.z;
        floor = Math.min(floor, p.y);
        expect(delivery(t, ms, 'left')).toEqual({ ...p, x: -p.x });
      }
      expect(floor).toBeLessThan(ballRadius + 0.1);
    }
  });
  it('flies from the bat and comes down where it should', () => {
    const from = { x: 0, y: 1, z: 1 };
    const six = { from, turn: 0, loft: 36, far: 62 };
    expect(shotAt(six, 0)).toEqual(from);
    expect(shotAt(six, 1).y).toBeGreaterThan(4);
    const roll = { from, turn: 90, loft: 6, far: 20 };
    expect(shotAt(roll, 9).x).toBeCloseTo(20, 3);
    expect(shotAt(roll, 9).y).toBeCloseTo(ballRadius, 3);
  });
});

describe('six balls', () => {
  it('calls each one by when the bat met it', () => {
    const over = bowl([0, -200, 210, null, -700, 40]);
    expect(over.results.map((r) => r.verdict)).toEqual([
      'perfect',
      'early',
      'late',
      'missed',
      'missed',
      'perfect',
    ]);
    expect(over.results).toHaveLength(ballsInTest);
    expect(over.results[0]!.runs).toBe(6);
    expect(over.results[3]).toMatchObject({ raw: null, off: null, runs: 0 });
    expect(over.results[4]!.off).toBeLessThan(-contactMs);
    expect(over.runs).toBe(over.results.reduce((n, r) => n + r.runs, 0));
  });
  it('sends an early ball to the leg side and a late one to the off side, mirrored for a left-hander', () => {
    for (const side of ['right', 'left'] as const) {
      const turns: number[] = [];
      const m = side === 'right' ? 1 : -1;
      const events: OverEvents = {};
      const seen: Over[] = [];
      events.hit = () => turns.push(seen[0]!.shot!.turn * m);
      const over = new Over({ delay: 0, side, pace: 'fast' }, events);
      seen.push(over);
      for (const off of [-200, 200]) {
        while (over.phase !== 'flight') over.advance(16);
        over.swing({ at: over.arrival + off, side, path: '', power: () => 0.5 });
        while (over.phase === 'flight') over.advance(16);
      }
      expect(turns[0]).toBeLessThan(-20);
      expect(turns[1]).toBeGreaterThan(20);
    }
  });
  it('lets a too early swing be followed by a good one', () => {
    const over = new Over({ delay: 0, pace: 'slow' });
    while (over.phase !== 'flight') over.advance(16);
    over.swing({ at: over.arrival - 900, side: 'right', path: '', power: () => 0.5 });
    expect(over.phase).toBe('flight');
    over.swing({ at: over.arrival + 10, side: 'right', path: '', power: () => 0.5 });
    while (over.phase === 'flight') over.advance(16);
    expect(over.results[0]!.verdict).toBe('perfect');
  });
  it('calls a swing after the ball has gone too late, not missing', () => {
    const over = new Over({ delay: 0, pace: 'slow' });
    while (over.phase !== 'past') over.advance(16);
    expect(over.results[0]!.raw).toBeNull();
    over.swing({ at: over.arrival + 600, side: 'right', path: 'down', power: () => 0.5 });
    expect(over.results[0]).toMatchObject({ verdict: 'missed', raw: 600, runs: 0 });
    // The next one, long after, is not about this ball.
    over.swing({ at: over.arrival + 1500, side: 'right', path: 'down', power: () => 0.5 });
    expect(over.results[0]!.raw).toBe(600);
    expect(explain(over.results[0]!, { readings: [] }).why).toBe('tooLate');
  });
  it('gives the bat time to come down, and says when it will meet the ball', () => {
    const told: unknown[][] = [];
    const over = new Over({ delay: 0, pace: 'slow' }, { swing: (...a) => told.push(a) });
    while (over.phase !== 'flight') over.advance(16);
    over.swing({ at: over.arrival - 900, side: 'right', path: '', power: () => 0.5 });
    while (over.clock < over.arrival + 40) over.advance(10);
    over.swing({ at: over.arrival + 10, side: 'right', path: '', power: () => 0.5 });
    expect(told).toEqual([
      [-900, null, null],
      [10, strikeMs, null],
    ]);
    const from = over.clock;
    while (over.phase === 'flight') over.advance(1);
    expect(over.clock - from).toBeCloseTo(strikeMs, 0);
  });
  it('learns the delay of the camera and the TV from the swings', () => {
    // Every swing is seen 230 ms after the ball: after a few balls that is on time.
    const over = bowl(Array(6).fill(230), { delay: 90 });
    expect(over.results[0]!.verdict).toBe('late');
    expect(over.results.slice(2).every((r) => r.verdict === 'perfect')).toBe(true);
    expect(over.delay).toBeGreaterThan(190);
    // Swings that are all over the place do not run away with it.
    expect(Math.abs(bowl([-280, 280, -250, 260, -270, 250]).delay)).toBeLessThan(120);
  });
  it('bowls the same ball again after a pause, and counts swings between balls apart', () => {
    const over = new Over({ delay: 0 });
    over.swing({ at: 0, side: 'right', path: '', power: () => 1 });
    expect(over.spare).toBe(1);
    while (over.phase !== 'flight') over.advance(16);
    over.advance(400);
    over.restart();
    expect(over.phase).toBe('wait');
    expect(over.results).toHaveLength(0);
    expect(over.number).toBe(1);
  });
});

describe('why a ball was missed', () => {
  it('knows how fast a swing has to be', () => {
    const speeds = readings('ok', defaultSwingConfig.minSpeed * 0.41);
    expect(why(speeds)).toBe('tooSoft');
    expect(why(readings('ok', defaultSwingConfig.minSpeed * 0.39))).toBe('noSwing');
  });
  const ball = (r: Partial<BallResult>): BallResult => ({
    n: 1,
    verdict: 'missed',
    off: null,
    raw: null,
    power: 0,
    path: '',
    stroke: null,
    runs: 0,
    arrival: 0,
    delay: 0,
    ...r,
  });
  const readings = (hands: SwingReading['hands'], speed = 0, every = 45): SwingReading[] =>
    Array.from({ length: Math.floor(1400 / every) }, (_, i) => ({
      t: -800 + i * every,
      hands,
      speed,
      travel: speed / 4,
    }));
  const why = (list: SwingReading[], r: Partial<BallResult> = {}) =>
    explain(ball(r), { readings: list }).why;

  it('names the one thing that went wrong', () => {
    expect(why(readings('ok'))).toBe('noSwing');
    expect(why(readings('ok', 1.8))).toBe('tooSoft');
    expect(why(readings('hidden'))).toBe('handsHidden');
    expect(why(readings('no_body'))).toBe('playerLost');
    expect(why([])).toBe('playerLost');
    expect(why(readings('apart', 5))).toBe('handsApart');
    expect(why(readings('ok', 1.8, 140))).toBe('fewReadings');
    expect(why(readings('ok', 0, 140))).toBe('noSwing');
    expect(why(readings('ok'), { off: -500, raw: -500 })).toBe('tooEarly');
    expect(why(readings('ok'), { off: 450, raw: 450 })).toBe('tooLate');
    expect(explain(ball({}), null).why).toBe('keyboard');
  });
  it('says how far off a hit was', () => {
    expect(
      explain(ball({ verdict: 'late', off: 163, raw: 200 }), { readings: readings('ok', 6) }),
    ).toMatchObject({ why: 'hit', text: '160 ms too late', rate: 22, best: 6 });
    expect(perfectMs).toBeLessThan(contactMs);
  });
  it('writes the whole test as short text for a QR code', () => {
    const balls = Array.from({ length: 6 }, (_, i) => {
      const result = ball({ n: i + 1, off: -123.4, raw: 20.1, path: 'across', power: 0.5 });
      return { result, said: explain(result, { readings: readings('ok', 3) }) };
    });
    const text = recordText({
      when: '2026-12-25 12:00 UTC',
      side: 'right (stance)',
      turned: 0.83,
      pace: 'slow',
      delay: 143.6,
      spare: 2,
      runs: 14,
      fps: 31,
      modelMs: 120,
      balls,
    });
    expect(text.split('\n')).toHaveLength(7);
    expect(text).toContain('turned 83%');
    expect(text).toContain('tv 31fps|model 120ms');
    expect(text).toContain('-123/+20 p0.5 across');
    expect(text.length).toBeLessThan(480);
    expect(advice(balls)).toContain('early');
  });
});

describe('a slow camera', () => {
  const slow = { ageMs: 900, everyMs: 450 };
  const bowl = (camera?: typeof slow) => {
    const over = new Over({ delay: 0, pace: 'slow' });
    if (camera) over.camera = camera;
    while (over.phase !== 'flight') over.advance(16);
    return over;
  };
  it('is waited for: the ball takes its time beside the bat, without a jump', () => {
    const over = bowl(slow);
    let before = over.ball!;
    while (over.phase === 'flight') {
      over.advance(10);
      const now = over.ball!;
      if (over.clock - over.arrival > 0) expect(before.z - now.z).toBeLessThan(0.12);
      expect(now.z).toBeLessThanOrEqual(before.z);
      before = now;
    }
    expect(over.clock - over.arrival).toBeGreaterThan(1000);
    const quick = bowl({ ageMs: 290, everyMs: 143 });
    while (quick.phase === 'flight') quick.advance(10);
    expect(quick.clock - quick.arrival).toBeLessThan(540);
  });
  it('counts a swing that is seen a second later, and forgives what it cannot know', () => {
    const over = bowl(slow);
    while (over.clock < over.arrival + 950) over.advance(10);
    over.swing({ at: over.arrival + 230, side: 'right', path: '', power: () => 1 });
    while (!over.results.length) over.advance(10);
    expect(over.results[0]).toMatchObject({ verdict: 'perfect', runs: 6 });
    // The bar with the marker says the same as the word above it.
    expect(Math.abs(over.results[0]!.off!)).toBeLessThanOrEqual(perfectMs);
    expect(over.results[0]!.raw).toBe(230);
  });
  it('has the ball hang in front of the bat until then, with time for a whole stroke', () => {
    for (const side of ['left', 'right'] as const) {
      let stroke: { off: number; inMs: number } | null = null;
      const over = new Over(
        { delay: 0, pace: 'slow', side },
        { swing: (off, inMs) => (stroke = { off: off!, inMs: inMs! }) },
      );
      over.camera = slow;
      while (over.phase !== 'flight') over.advance(16);
      while (over.clock < over.arrival + 900) over.advance(10);
      expect(over.ball!.z).toBeGreaterThan(0.6);
      over.swing({ at: over.arrival + 230, side, path: '', power: () => 1 });
      expect(stroke!.inMs).toBe(slowStrikeMs);
      expect(Math.abs(stroke!.off)).toBeLessThanOrEqual(perfectMs); // drawn as a drive, not a cut
      expect(over.ballIn(stroke!.inMs).z).toBeGreaterThan(0.5); // he hits it in front of him
    }
  });
  it('is measured from the readings, and a quick one changes nothing', () => {
    const read = (every: number, age: number, n = 12) => {
      const m = new PaceMeter();
      for (let i = 0; i < n; i++) for (const k of [0, 16]) m.update(i * every, i * every + age + k);
      return m.read();
    };
    expect(read(47, 110)).toEqual({ ageMs: 157, everyMs: 47 });
    expect(read(480, 450)).toEqual({ ageMs: 930, everyMs: 480 });
    expect(read(480, 450, 3)).toEqual({ ageMs: 0, everyMs: 0 });
  });
  it('is not good enough to copy a bat from', () => {
    const m = new PaceMeter();
    let t = 0;
    const feed = (every: number) => {
      for (let i = 0; i < 25; i++) m.update((t += every), t + 100);
      return m.slow;
    };
    expect(feed(143)).toBe(false); // the phone as the TV's camera, in a dark room
    expect(feed(300)).toBe(true);
    expect(feed(175)).toBe(true); // no flipping back and forth in between
    expect(feed(100)).toBe(false);
    for (let i = 0; i < 4; i++)
      for (const gap of [60, 90, 520, 70, 80, 640]) m.update((t += gap), t);
    expect(m.slow).toBe(true); // quick ones in bunches
  });
});
