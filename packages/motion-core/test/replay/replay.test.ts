import { describe, expect, it } from 'vitest';
import {
  BodyMotion,
  MAX_DRAW_AHEAD_MS,
  MotionRecorder,
  TRACKING_PROFILES,
  defaultBodyConfig,
  detectionOf,
  parseRecording,
} from '../../src';
import { QUIET, SCENES, SMALL, bodyOf, film, type Scene } from './moves';
import { RATES, cameraAt, drawnError, measure, replay, restShake } from './measure';

const scene = (name: string): Scene =>
  [...SCENES, ...SMALL, ...QUIET].find((s) => s.name.startsWith(name))!;

describe('recordings', () => {
  it('give the same moves after a trip through JSON', () => {
    const rec = film(scene('Punch'), cameraAt(15, 1));
    const again = parseRecording(JSON.stringify(rec))!;
    expect(again).toEqual(rec);
    const names = (r: typeof rec) =>
      replay(r, 'balanced').events.map((e) => [e.type, e.timestampMs]);
    expect(names(again)).toEqual(names(rec));
    expect(names(rec).length).toBe(12);
  });
  it('hold numbers only, and only the newest ones', () => {
    const r = new MotionRecorder(3);
    for (let i = 0; i < 5; i++) r.note(i === 3 ? null : bodyOf({}, i * 33), i * 33, i * 33 + 50);
    const rec = r.get();
    expect(rec.readings.map((x) => x.t)).toEqual([66, 99, 132]);
    expect(rec.readings[1]!.p).toBeNull();
    expect(detectionOf(rec, rec.readings[1]!)).toBeNull();
    expect(JSON.stringify(rec)).toMatch(/^[\d.,:{}[\]"a-z-]*$/);
  });
  it('refuse a file that is none', () => {
    expect(parseRecording('{')).toBeNull();
    expect(parseRecording('{"v":2,"readings":[]}')).toBeNull();
  });
});

describe('made-up movements, played through the tracking', () => {
  for (const hz of RATES)
    it(`finds every kind of move at ${hz} readings a second, and nothing else`, () => {
      for (const s of SCENES) {
        const row = measure(s, 'balanced', hz, 2);
        // At 7 a second a punch of a quarter of a second is two pictures at most.
        const least = hz === 7 && s.name.startsWith('Fast punch') ? 90 : 100;
        expect(row.foundPct, `${s.name} at ${hz}`).toBeGreaterThanOrEqual(least);
        expect(row.wrongPerMinute, `${s.name} at ${hz}`).toBe(0);
      }
    }, 30_000);

  it('a slow reach is not a punch, and standing is nothing', () => {
    expect(measure(scene('Arms down'), 'balanced', 30, 3).wrongPerMinute).toBeLessThan(3);
    for (const hz of RATES)
      for (const p of TRACKING_PROFILES)
        expect(measure(scene('Standing'), p, hz, 1).wrongPerMinute).toBe(0);
  }, 30_000);

  it('learns small movements after the first ones', () => {
    for (const s of SMALL) {
      expect(measure(s, 'balanced', 15, 2, 5).foundPct, s.name).toBe(100);
      expect(measure(s, 'balanced', 15, 2, 5).wrongPerMinute, s.name).toBe(0);
    }
    // Without the learning they stay below the usual levels.
    const s = scene('Small lean');
    const rec = film(s, cameraAt(15, 1));
    const alone = new BodyMotion();
    const found = rec.readings.flatMap((r) => alone.update(detectionOf(rec, r), r.t).events);
    expect(found.length).toBeLessThan(s.truth.length / 2);
  }, 30_000);

  it('running on the spot is not taken for small jumps', () => {
    const run: Scene = {
      name: 'Run',
      ms: 40_000,
      pose: (t) => ({ up: t < 2500 ? 0 : 0.14 * Math.abs(Math.sin(t / 110)) }),
      truth: [],
    };
    const { events } = replay(film(run, cameraAt(30, 1)), 'balanced');
    expect(events.filter((e) => e.type === 'jump').length).toBeLessThanOrEqual(1);
  }, 30_000);
});

describe('tracking profiles', () => {
  it('low delay is never later than balanced, and accuracy is the calmest', () => {
    for (const name of ['Jump', 'Lean', 'Squat']) {
      const delay = (p: (typeof TRACKING_PROFILES)[number]) =>
        measure(scene(name), p, 30, 2).delayMs!;
      expect(delay('low_latency')).toBeLessThanOrEqual(delay('balanced'));
      expect(delay('high_accuracy')).toBeGreaterThanOrEqual(delay('balanced'));
    }
    const rest = TRACKING_PROFILES.map((p) => [p, restShake(p, 30)] as const).sort(
      (a, b) => a[1] - b[1],
    );
    expect(rest[0]![0]).toBe('high_accuracy');
    expect(rest.at(-1)![1]).toBeLessThan(0.01); // under half a centimetre
  }, 30_000);

  it('a new profile counts at once, without measuring the player again', () => {
    const m = new BodyMotion();
    for (let t = 0; t < 1500; t += 33) m.update(bodyOf({}, t), t);
    m.setConfig({ dodgeEnter: 0.9, earlyTriggers: false });
    let moves = 0;
    for (let t = 1500; t < 2500; t += 33) {
      const f = m.update(bodyOf({ lean: Math.min(0.6, (t - 1500) / 500) }, t), t);
      expect(f.state.hint).toBe('ok');
      moves += f.events.length;
    }
    expect(moves).toBe(0);
  });

  it('the smoothing loosens with speed: a fast lean is hardly later than a still one is calm', () => {
    // What the filter adds to a lean at full speed, against the plain readings.
    const late = (cfg: object) => {
      const m = new BodyMotion({ config: { earlyTriggers: false, ...cfg } });
      for (let t = 0; t < 1500; t += 33) m.update(bodyOf({}, t), t);
      for (let t = 1500; ; t += 33)
        if (m.update(bodyOf({ lean: (t - 1500) / 300 }, t), t).state.sideways > 0.5) return t;
    };
    const plain = late({ signalSmoothing: { minCutoffHz: 1000, beta: 0, dCutoffHz: 1 } });
    expect(late({}) - plain).toBeLessThanOrEqual(33); // one reading at most
  });
});

describe('joints for drawing', () => {
  it('are nearer to the player than the plain ones while they move', () => {
    for (const hz of [15, 30] as const) {
      const e = drawnError('balanced', hz, 1);
      expect(e.drawn, `${hz}`).toBeLessThan(e.joints * 0.9);
    }
    const slow = drawnError('balanced', 7, 1);
    expect(slow.drawn).toBeLessThanOrEqual(slow.joints);
  }, 30_000);

  it('look ahead for 60 ms at most, and not at all when somebody is still', () => {
    const m = new BodyMotion({ config: { drawAheadMs: 500 } });
    for (let t = 0; t < 1500; t += 33) m.update(bodyOf({}, t), t, 300);
    const still = m.getState();
    expect(still.drawn!.rightWrist).toEqual(still.joints!.rightWrist);
    let most = 0;
    for (let t = 1500; t < 2000; t += 33) {
      const s = m.update(bodyOf({ side: (t - 1500) / 250 }, t), t, 300).state;
      most = Math.max(most, s.drawn!.rightWrist.x - s.joints!.rightWrist.x);
    }
    const speed = (1000 / 250) * defaultBodyConfig.pxPerUnit; // px a second
    expect(most).toBeGreaterThan(10);
    expect(most).toBeLessThanOrEqual(((speed * MAX_DRAW_AHEAD_MS) / 1000) * 1.05);
  });

  it('never change what the moves are made of', () => {
    const rec = film(scene('Lean'), cameraAt(15, 1));
    const play = (drawAheadMs: number) => {
      const m = new BodyMotion({ config: { drawAheadMs } });
      return rec.readings.map((r) => {
        const { state, events } = m.update(detectionOf(rec, r), r.t, 80);
        return [state.sideways, state.joints, events];
      });
    };
    expect(play(60)).toEqual(play(0));
  });
});
