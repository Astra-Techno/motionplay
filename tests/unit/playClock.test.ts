/** The time of one group: what counts, what it never does, and how it outlives a page. */
import { describe, expect, it } from 'vitest';
import { calmMoment, GRACE_MS, PlayClock } from '../../packages/game-kit/src/venue/clock';
import {
  CLOCK_KEY,
  createGroupClock,
  SAME_GROUP_MS,
} from '../../packages/game-kit/src/venue/playClock';

const play = (c: { tick(dt: number, on: boolean): void }, seconds: number, on = true): void => {
  for (let i = 0; i < seconds * 10; i++) c.tick(100, on);
};
const memory = () => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

describe('play clock', () => {
  it('runs only while they play', () => {
    const c = new PlayClock();
    play(c, 5); // nobody has it yet
    c.start(60_000);
    expect(c.remainingMs).toBe(60_000);
    play(c, 10);
    play(c, 30, false);
    expect(c.remainingMs).toBe(50_000);
    c.tick(3_600_000, true); // the computer slept for an hour
    expect(c.remainingMs).toBe(49_000);
  });

  it('stands still until every reason to wait has gone', () => {
    const c = new PlayClock();
    c.start(60_000);
    c.pause('organiser');
    c.pause('payment');
    c.resume('payment');
    play(c, 5);
    expect(c.pausedBy).toEqual(['organiser']);
    expect(c.remainingMs).toBe(60_000);
    c.resume('organiser');
    play(c, 5);
    expect(c.remainingMs).toBe(55_000);
  });

  it('is closing at zero, and overdue only much later', () => {
    const c = new PlayClock();
    c.start(10_000);
    play(c, 9.9);
    expect([c.closing, c.overdue]).toEqual([false, false]);
    play(c, 0.1);
    expect([c.closing, c.overdue, c.remainingMs]).toEqual([true, false, 0]);
    play(c, GRACE_MS / 1000 - 0.1);
    expect(c.overdue).toBe(false);
    play(c, 0.1);
    expect(c.overdue).toBe(true);
  });

  it('can be given more time, also after the end', () => {
    const c = new PlayClock();
    c.start(10_000);
    play(c, 15);
    c.extend(60_000);
    expect([c.closing, c.remainingMs]).toEqual([false, 60_000]);
    c.extend(-20_000);
    expect(c.remainingMs).toBe(40_000);
  });

  it('without a budget never closes', () => {
    const c = new PlayClock();
    c.start(null);
    play(c, 3000);
    c.extend(1000);
    expect([c.remainingMs, c.closing, c.overdue]).toEqual([null, false, false]);
  });

  it('numbers its groups, so that two are never taken for one', () => {
    const c = new PlayClock();
    c.start(1000);
    const first = c.session;
    c.stop();
    c.start(1000);
    expect(c.session).toBe(first + 1);
    expect(c.playedMs).toBe(0);
  });
});

describe('the clock of this device', () => {
  it('goes on after a reload, without giving the time again', () => {
    const store = memory();
    let now = 1_000_000;
    const before = createGroupClock(store, () => now);
    before.start(180_000);
    play(before, 100);
    now += 20_000;
    const after = createGroupClock(store, () => now);
    expect(after.clock.running).toBe(true);
    expect(after.clock.remainingMs).toBeGreaterThanOrEqual(80_000);
    expect(after.clock.remainingMs).toBeLessThanOrEqual(82_000);
    expect(after.clock.session).toBe(before.clock.session);
  });

  it('forgets a group of long ago, and a damaged record', () => {
    const store = memory();
    createGroupClock(store, () => 0).start(180_000);
    expect(createGroupClock(store, () => SAME_GROUP_MS + 1).clock.running).toBe(false);
    store.setItem(CLOCK_KEY, '{"running":true,"playedMs":"x"');
    expect(createGroupClock(store, () => 0).clock.running).toBe(false);
  });

  it('works without a storage', () => {
    const c = createGroupClock(null, () => 0);
    c.start(5000);
    play(c, 5);
    expect(c.clock.closing).toBe(true);
  });
});

describe('a calm moment', () => {
  const still = { timestampMs: 9000, airborne: false, ducking: false, dodging: null };
  it('is never in the middle of a movement', () => {
    expect(calmMoment(still)).toBe(true);
    expect(calmMoment({ ...still, airborne: true })).toBe(false);
    expect(calmMoment({ ...still, ducking: true })).toBe(false);
    expect(calmMoment({ ...still, dodging: 'left' })).toBe(false);
    expect(calmMoment({ ...still, batting: { swing: { atMs: 8500 } } })).toBe(false);
    expect(calmMoment({ ...still, batting: { swing: { atMs: 2000 } } })).toBe(true);
  });
});
