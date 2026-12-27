import { describe, expect, it } from 'vitest';
import {
  BODY,
  BodyMotion,
  PlayerLock,
  SwingReader,
  type BodyDetection,
  type BodyEvent,
  type BodySide,
  type Swing,
} from '../src';
import { batter, quiet, seeded, swings, type Batter, type Key } from './fixtures/batter';

/** Plays a path after 1.5 s of waiting in the stance; returns the swings, in the path's own time. */
function play(keys: readonly Key[], b: Batter = {}, hz = 21, seed = 5, start = 0) {
  const reader = new SwingReader();
  const rnd = seeded(seed);
  const found: Swing[] = [];
  for (let ms = -1500 + start; ms < 2200; ms += 1000 / hz) {
    const s = reader.update(batter(keys, Math.max(0, ms), ms + 5000, b, rnd), ms + 5000);
    if (s) found.push({ ...s, atMs: s.atMs - 5000 });
  }
  return { found, state: reader.getState() };
}
const sides: readonly BodySide[] = ['right', 'left'];

describe('two-handed swing', () => {
  for (const hz of [7, 8, 12, 21, 30])
    it(`sees every kind of swing once, for both hands, at ${hz} readings a second`, () => {
      for (const [name, keys] of Object.entries(swings))
        for (const side of sides)
          for (const size of [0.65, 1]) {
            const turned = name === 'frontOn' ? 0 : 0.9;
            const { found, state } = play(keys, { side, size, turned, noise: 1 }, hz, 11, 13);
            expect(found, `${name} ${side} ${size}`).toHaveLength(1);
            expect(found[0]!.side).toBe(side);
            expect(state.side).toBe(side);
          }
    });

  it('never takes the backlift, tapping the bat or standing for a swing', () => {
    for (const [name, keys] of Object.entries(quiet))
      for (let seed = 1; seed <= 20; seed++)
        for (const side of sides)
          for (const hz of [7, 21])
            expect(play(keys, { side, noise: 1.5 }, hz, seed * 77).found, name).toHaveLength(0);
  });

  it('times a swing the same whenever the camera happens to look', () => {
    const at: number[] = [];
    for (let start = 0; start < 48; start += 4)
      at.push(play(swings['drive']!, { noise: 1 }, 21, 3 + start, start).found[0]!.atMs);
    expect(Math.max(...at) - Math.min(...at)).toBeLessThan(60);
    // The bat is at the ball at about 1000 ms.
    for (const t of at) expect(Math.abs(t - 990)).toBeLessThan(60);
  });

  // A phone that plays alone: until 2026-12-27 nothing was ever seen from 0.42 s apart on.
  for (const hz of [2, 2.5, 3.3, 4.8])
    it(`still sees full swings, and little else, at ${hz} readings a second`, () => {
      let seen = 0,
        all = 0,
        wrong = 0,
        quietOnes = 0;
      for (let seed = 1; seed <= 10; seed++)
        for (const side of sides) {
          const start = (seed * 97) % (1000 / hz);
          for (const name of ['drive', 'pull', 'cut', 'loft']) {
            const { found } = play(swings[name]!, { side, noise: 1.5 }, hz, seed * 77, start);
            all++;
            if (found.length) seen++;
            for (const s of found.slice(0, 1))
              expect(Math.abs(s.atMs - 1000)).toBeLessThan(Math.max(300, 1000 / hz));
          }
          for (const keys of Object.values(quiet)) {
            quietOnes++;
            wrong += play(keys, { side, noise: 1.5 }, hz, seed * 77, start).found.length ? 1 : 0;
          }
        }
      expect(seen / all).toBeGreaterThan(0.9);
      expect(wrong / quietOnes).toBeLessThan(0.08);
    });

  it('tells a push from a full swing', () => {
    const soft = play(swings['push']!).state.swing!;
    const full = play(swings['drive']!).state.swing!;
    expect(soft.power).toBeLessThan(0.45);
    expect(full.power).toBeGreaterThan(0.7);
  });

  it('gives a full swing the same credit when the phone sends only 7 readings a second', () => {
    const power = (name: string, hz: number) => {
      const all = [0, 20, 40, 60, 80, 100, 120].map(
        (start) => play(swings[name]!, { noise: 1 }, hz, 3 + start, start).state.swing!.power,
      );
      return all.reduce((a, b) => a + b, 0) / all.length;
    };
    expect(power('drive', 7)).toBeGreaterThan(0.6);
    expect(power('push', 7)).toBeLessThan(0.5);
    expect(power('drive', 7) - power('push', 7)).toBeGreaterThan(0.25);
  });

  it('bridges hands lost to blur, and a hand hidden behind the other', () => {
    const blur = (ms: number) =>
      ms > 930 && ms < 1040 ? (['leftWrist', 'rightWrist'] as const) : [];
    expect(play(swings['drive']!, { hide: blur, noise: 1 }).found).toHaveLength(1);
    for (const side of sides) {
      const hide = () => [side === 'right' ? 'rightWrist' : 'leftWrist'] as const;
      expect(play(swings['drive']!, { side, hide, noise: 1 }).found).toHaveLength(1);
    }
  });

  it('asks for both hands on one bat, and says so in the readings', () => {
    const { found, state } = play(swings['drive']!, { apart: 0.8 });
    expect(found).toHaveLength(0);
    expect(state.hands).toBe('apart');
  });

  it('keeps what it saw: hidden hands, a lost player, and the speed of a swing', () => {
    const reader = new SwingReader();
    reader.update(null, 10);
    reader.update(batter(quiet['stand']!, 0, 50, { hide: () => ['leftWrist', 'rightWrist'] }), 50);
    expect(reader.getState().readings.map((r) => r.hands)).toEqual(['no_body', 'hidden']);
    const best = Math.max(...play(swings['drive']!).state.readings.map((r) => r.speed));
    expect(best).toBeGreaterThan(4);
  });

  it('uses the hand the player chose, whatever the stance says', () => {
    const reader = new SwingReader();
    reader.choose('left');
    for (let t = 0; t < 2000; t += 40) reader.update(batter(quiet['stand']!, 0, t), t);
    expect(reader.getState().side).toBe('left');
    reader.choose(null);
    expect(reader.getState().side).toBe('right');
  });
});

describe('batting in the body tracking', () => {
  const hidden = () => ['rightShoulder', 'rightHip', 'rightElbow'] as const;
  function run(batting: boolean, keys: readonly Key[], b: Batter) {
    const motion = new BodyMotion({ batting });
    const events: BodyEvent[] = [];
    const hints = new Set<string>();
    for (let ms = -2000; ms < 2200; ms += 40) {
      const f = motion.update(batter(keys, Math.max(0, ms), ms + 9000, b), ms + 9000);
      events.push(...f.events);
      if (ms > 0) hints.add(f.state.hint);
    }
    return { events: events.filter((e) => e.type === 'swing'), hints: [...hints], motion };
  }

  it('keeps a side-on player whose far shoulder and hip are hidden', () => {
    const r = run(true, swings['drive']!, { hide: hidden });
    expect(r.hints).toEqual(['ok']);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ type: 'swing', side: 'right' });
    expect(r.motion.getState().batting?.readings.length).toBeGreaterThan(40);
  });

  it('changes nothing for games without a bat', () => {
    expect(run(false, swings['drive']!, { hide: hidden }).hints).toEqual(['no_body']);
    const seen = run(false, swings['drive']!, {});
    expect(seen.events).toHaveLength(0);
    expect(seen.motion.getState().batting).toBeUndefined();
  });

  it('follows a side-on player in a crowd check that needs both shoulders otherwise', () => {
    const d: BodyDetection = batter(quiet['stand']!, 0, 0, { hide: hidden });
    expect(d.landmarks[BODY.rightShoulder]!.visibility).toBeLessThan(0.5);
    expect(new PlayerLock().pick([d], 0).detection).toBeNull();
    const lock = new PlayerLock({ sideOn: true });
    expect(lock.pick([d], 0).detection).toBe(d);
    lock.lock();
    // Turning from facing the camera to side-on keeps the same player.
    for (let i = 1; i < 20; i++) {
      const turned = i / 20;
      const next = batter(quiet['stand']!, 0, i * 40, {
        turned,
        ...(i > 10 ? { hide: hidden } : {}),
      });
      expect(lock.pick([next], i * 40)).toMatchObject({ detection: next, switched: false });
    }
  });
});
