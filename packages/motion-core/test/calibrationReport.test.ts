import { describe, expect, it } from 'vitest';
import {
  BodyMotion,
  CalibrationReader,
  ComfortLearner,
  LEAST_SCALE,
  ProfilePicker,
  StaleGate,
  WarmUp,
  brightness,
  createBodyTracking,
  profileOptions,
  TRACKING_PROFILES,
  type BodyDetection,
  type BodyState,
  type CameraConditions,
  type DetectionFrame,
  type PlayerCalibration,
} from '../src';
import { RED, BLUE, shirtOf } from './fixtures/people';
import { bodyOf, type Pose } from './replay/moves';

const good: CameraConditions = { light: 0.5, readingsPerSecond: 25, readingAgeMs: 20 };

/** The whole tracking with made-up readings. */
class Camera {
  t = 0;
  private send!: (f: DetectionFrame<BodyDetection>) => void;
  readonly tracking;
  state!: BodyState;
  constructor(steering = false) {
    this.tracking = createBodyTracking(null, {
      motion: steering ? { config: { asideHoldMaxMs: Infinity } } : {},
      pipeline: {
        start: () => Promise.resolve(),
        stop: () => undefined,
        subscribe: (l) => {
          this.send = l;
          return () => undefined;
        },
        getStats: () => ({ scheduler: null, fallbackReason: null }),
      },
    });
    this.tracking.subscribe((f) => (this.state = f.state));
  }
  see(detections: BodyDetection[]): void {
    this.t += 33;
    this.send({
      frameId: this.t,
      sourceId: 'x',
      timestampMs: this.t,
      arrivedMs: this.t,
      inferenceMs: 20,
      detections: detections.map((d) => ({ ...d, timestampMs: this.t })),
    });
  }
  /** Frames until the player is measured, or `most`. */
  until(body: () => BodyDetection, most = 120): number {
    for (let i = 1; i <= most; i++) {
      this.see([body()]);
      if (this.state.hint === 'ok') return i;
    }
    return Infinity;
  }
  play(ms: number, pose: (k: number) => Pose, torso = 0.2): void {
    const n = Math.round(ms / 33);
    for (let i = 1; i <= n; i++) this.see([bodyOf(pose(i / n), 0, undefined, {}, torso)]);
  }
}

describe('the calibration report', () => {
  it('needs no more time than the short measurement', () => {
    const c = new Camera();
    const frames = c.until(() => bodyOf({}, 0));
    expect(frames * 33).toBeLessThanOrEqual(800);
    const r = c.tracking.getCalibration(good);
    expect(r).toMatchObject({ ready: true, advice: 'ready', seated: false, progress: 1 });
    expect(Object.values(r.parts)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(r.items.body).toEqual({ value: 1, level: 'ok', advice: null });
    expect(r.items.arms.value).toBeGreaterThan(0.5);
    expect(r.items.area.value).toBeGreaterThan(1);
  });

  it('fills part by part, and asks for one thing at a time', () => {
    const c = new Camera();
    expect(c.tracking.getCalibration(good)).toMatchObject({ advice: 'centre', ready: false });
    const hide = (from: number, to: number) => {
      const d = bodyOf({}, 0);
      return {
        ...d,
        landmarks: d.landmarks.map((p, i) =>
          i >= from && i <= to ? { ...p, visibility: 0.1 } : p,
        ),
      };
    };
    for (let i = 0; i < 5; i++) c.see([hide(23, 28)]); // no hips, no legs
    const near = c.tracking.getCalibration(good);
    expect(near.parts).toMatchObject({ head: 1, torso: 0.5, leftLeg: 0 });
    expect(near).toMatchObject({ advice: 'back', ready: false });
    for (let i = 0; i < 5; i++) c.see([bodyOf({}, 0)]);
    const measuring = c.tracking.getCalibration(good);
    expect(measuring.advice).toBe('hands'); // a raised hand counts already
    expect(measuring.progress).toBeGreaterThan(0);
  });

  it('says back, closer and centre when that is what helps', () => {
    const seen = (d: () => BodyDetection) => {
      const c = new Camera();
      for (let i = 0; i < 8; i++) c.see([d()]);
      return c.tracking.getCalibration(good).advice;
    };
    expect(seen(() => bodyOf({}, 0, undefined, {}, 0.5))).toBe('back');
    expect(seen(() => bodyOf({}, 0, undefined, {}, 0.05))).toBe('closer');
  });

  it('light and a weak phone link stop it only when they really do', () => {
    const c = new Camera();
    c.until(() => bodyOf({}, 0));
    const say = (x: CameraConditions) => {
      const { ready, advice, items } = c.tracking.getCalibration({ ...good, ...x });
      return [ready, advice, items.light.level, items.connection.level];
    };
    // Dark, but found well all the same.
    expect(say({ light: 0.05 })).toEqual([true, 'ready', 'warn', 'ok']);
    expect(say({ light: 0.15 })).toEqual([true, 'ready', 'warn', 'ok']);
    expect(say({ light: null })).toEqual([true, 'ready', 'ok', 'ok']);
    expect(say({ readingsPerSecond: 3, remote: true })).toEqual([false, 'connection', 'ok', 'bad']);
    // This device's own camera is slow: moving the phone would not help, and play goes on.
    expect(say({ readingsPerSecond: 3 })).toEqual([true, 'ready', 'ok', 'warn']);
    const dark = new Camera();
    dark.see([]);
    expect(dark.tracking.getCalibration({ ...good, light: 0.04 }).items.light).toMatchObject({
      level: 'bad',
      advice: 'light',
    });
  });

  it('never speaks of metres or a free room', () => {
    const r = new CalibrationReader().report(good);
    expect(JSON.stringify(r)).not.toMatch(/metre|meter|free|obstacle/i);
  });
});

describe('a seated player', () => {
  it('is noticed while they are measured, and needs no legs', () => {
    const c = new Camera();
    c.until(() => bodyOf({ seated: true }, 0));
    expect(c.tracking.getCalibration(good).seated).toBe(true);
    c.play(100, () => ({ seated: true }));
    expect(c.state.seated).toBe(true);
    const hidden = bodyOf({ seated: true }, 0);
    const noLegs = {
      ...hidden,
      landmarks: hidden.landmarks.map((p, i) => (i >= 25 ? { ...p, visibility: 0 } : p)),
    };
    for (let i = 0; i < 5; i++) c.see([noLegs]);
    expect(c.tracking.getCalibration(good).items.body).toMatchObject({ value: 1, level: 'ok' });
  });
  it('leans less than somebody who stands, and that counts', () => {
    const dodges = (seated: boolean) => {
      const c = new Camera();
      let n = 0;
      c.tracking.subscribe((f) => (n += f.events.length));
      c.until(() => bodyOf({ seated }, 0));
      c.play(700, (k) => ({ seated, lean: 0.32 * k }));
      return n;
    };
    expect(dodges(false)).toBe(0);
    expect(dodges(true)).toBe(1);
  });
  it('is not somebody who squats for a while in play', () => {
    const c = new Camera();
    c.until(() => bodyOf({}, 0));
    c.play(3000, (k) => ({ squat: Math.min(0.9, 4 * k) }));
    expect(c.tracking.getCalibration(good).seated).toBe(false);
  });
  it('can be chosen', () => {
    const c = new Camera();
    c.tracking.choosePosture('seated');
    c.until(() => bodyOf({}, 0));
    expect(c.state.seated).toBe(true);
    c.tracking.choosePosture('standing');
    expect(c.tracking.getState().seated).toBeUndefined();
  });
});

describe('the same player goes on', () => {
  const shirt = (c: readonly [number, number, number]) => shirtOf(c, () => 0.5);
  function played(): { c: Camera; before: PlayerCalibration } {
    const c = new Camera();
    c.until(() => ({ ...bodyOf({}, 0), appearance: shirt(RED) }));
    for (let i = 0; i < 15; i++) c.see([{ ...bodyOf({}, 0), appearance: shirt(RED) }]);
    return { c, before: c.tracking.exportCalibration()! };
  }
  it('in the next game at once, without being measured', () => {
    const { c, before } = played();
    const next = new Camera();
    next.tracking.restorePlayer(c.tracking.exportPlayer()!);
    next.tracking.restoreCalibration(before);
    expect(next.until(() => ({ ...bodyOf({}, 0), appearance: shirt(RED) }))).toBeLessThanOrEqual(3);
  });
  it('but is measured when the numbers no longer fit', () => {
    const { c, before } = played();
    const next = new Camera();
    next.tracking.restorePlayer(c.tracking.exportPlayer()!);
    next.tracking.restoreCalibration(before);
    const nearer = () => ({ ...bodyOf({}, 0, undefined, {}, 0.25), appearance: shirt(RED) });
    expect(next.until(nearer)).toBeGreaterThan(15);
  });
  it('and somebody else never gets their numbers', () => {
    const { before } = played();
    const next = new Camera();
    next.tracking.restoreCalibration({ ...before, playerId: 'p9', seated: true });
    const frames = next.until(() => ({ ...bodyOf({}, 0), appearance: shirt(BLUE) }));
    expect(frames).toBeGreaterThan(15);
    expect(next.tracking.getCalibration(good).seated).toBe(false);
  });
  it('comes back to their spot after a break and plays on', () => {
    const { c } = played();
    for (let i = 0; i < 130; i++) c.see([]);
    expect(c.state.hint).toBe('no_body');
    expect(c.until(() => ({ ...bodyOf({}, 0), appearance: shirt(RED) }))).toBeLessThan(15);
  });
  it('steps nearer and stays there: new numbers, and no pause', () => {
    const c = new Camera();
    c.until(() => bodyOf({}, 0));
    const hints = new Set<string>();
    c.tracking.subscribe((f) => hints.add(f.state.hint));
    for (let i = 0; i < 60; i++) c.see([bodyOf({}, 0, undefined, {}, 0.26)]);
    expect([...hints]).toEqual(['ok']);
    expect(c.tracking.exportCalibration()!.pose!.pose.torso).toBeCloseTo(0.26, 2);
    for (let i = 0; i < 60; i++) c.see([bodyOf({}, 0, undefined, {}, 0.17)]);
    expect([...hints]).toEqual(['ok']);
    expect(c.tracking.exportCalibration()!.pose!.pose.torso).toBeCloseTo(0.17, 2);
  });
  it('a squat or a bend is not a step back', () => {
    const c = new Camera();
    c.until(() => bodyOf({}, 0));
    c.play(3000, (k) => ({ squat: Math.min(0.5, 3 * k) }));
    c.play(3000, () => ({ lean: 0.7 }));
    expect(c.tracking.exportCalibration()!.pose!.pose.torso).toBeCloseTo(0.2, 2);
  });
});

describe('what is comfortable', () => {
  const state = (t: number, v: Partial<BodyState>): BodyState =>
    ({
      timestampMs: t,
      hint: 'ok',
      sideways: 0,
      rise: 0,
      drop: 0,
      airborne: false,
      ducking: false,
      ...v,
    }) as BodyState;
  function tries(peaks: readonly number[], part: 'sideways' | 'rise' | 'drop'): ComfortLearner {
    const l = new ComfortLearner();
    let t = 0;
    for (const peak of peaks) {
      for (let k = 0; k <= 10; k++)
        l.note(state((t += 33), { [part]: peak * Math.sin((k / 10) * Math.PI) }));
      for (let k = 0; k < 25; k++) l.note(state((t += 33), {}));
    }
    return l;
  }
  it('asks less of small movements, and never more than usual', () => {
    expect(tries([0.16, 0.17, 0.15], 'rise').scale(false).rise).toBe(LEAST_SCALE);
    expect(tries([0.36, 0.37, 0.36], 'drop').scale(false).drop).toBeCloseTo(0.65, 1);
    expect(tries([0.9, 0.8, 0.9], 'sideways').scale(false)).toEqual({ side: 1, rise: 1, drop: 1 });
  });
  it('waits for a few, and two real ones are enough to stay as it was', () => {
    expect(tries([0.16, 0.16], 'rise').scale(false).rise).toBe(1);
    expect(tries([0.16, 0.4, 0.16, 0.41, 0.15], 'rise').scale(false).rise).toBe(1);
  });
  it('goes back up when somebody moves more', () => {
    const l = tries([0.16, 0.16, 0.16, 0.5, 0.5], 'rise');
    expect(l.scale(false).rise).toBe(1);
  });
  it('the warm-up takes six seconds and tells the same', () => {
    const w = new WarmUp();
    let t = 0;
    const steps = new Set<string>();
    let view = w.view();
    while (view.step) {
      steps.add(view.step);
      const v =
        view.step === 'sides'
          ? { sideways: 0.3 * Math.sin(t / 300) }
          : view.step === 'squat'
            ? { drop: 0.35 }
            : {};
      view = w.update(state((t += 50), v), 50);
    }
    expect(t).toBe(6000);
    expect([...steps]).toEqual(['sides', 'hands', 'squat']);
    const l = new ComfortLearner();
    l.teach(w.range());
    expect(l.scale(false).side).toBe(LEAST_SCALE);
    expect(l.scale(false).drop).toBe(LEAST_SCALE);
    expect(l.scale(false).rise).toBe(1);
  });
  it('the warm-up waits while nobody is seen, and has no squat for a seated player', () => {
    const w = new WarmUp(true);
    expect(w.update({ ...state(0, {}), hint: 'no_body' }, 5000).progress).toBe(0);
    const seen = new Set<string | null>();
    for (let t = 0; t < 5000; t += 100) seen.add(w.update(state(t, {}), 100).step);
    expect([...seen]).toEqual(['sides', 'hands', null]);
  });
});

describe('readings that come too late', () => {
  it('are left out, and a route that stays slow is accepted', () => {
    const g = new StaleGate({ extraMs: 160 });
    let t = 0;
    for (let i = 0; i < 20; i++) expect(g.fresh(90 + (i % 5) * 10, (t += 33))).toBe(true);
    expect(g.fresh(600, (t += 33))).toBe(false);
    expect(g.fresh(95, (t += 33))).toBe(true);
    expect(g.rejected).toBe(1);
    const taken = Array.from({ length: 30 }, () => g.fresh(500, (t += 33)));
    expect(taken.indexOf(true)).toBeGreaterThan(5);
    expect(taken.indexOf(true)).toBeLessThan(20);
    expect(taken.slice(taken.indexOf(true)).every(Boolean)).toBe(true);
  });
  it('a slow camera is not stale', () => {
    const g = new StaleGate({ extraMs: 160 });
    for (let t = 0; t < 10_000; t += 400) expect(g.fresh(330, t)).toBe(true);
    expect(g.rejected).toBe(0);
  });
});

describe('the automatic profile', () => {
  const run = (p: ProfilePicker, from: number, ms: number, hz: number, modelMs: number) => {
    for (let t = from; t <= from + ms; t += 250) p.update({ readingsPerSecond: hz, modelMs }, t);
    return p.profile;
  };
  it('gets lighter for a slow device, and comes back late', () => {
    const p = new ProfilePicker();
    expect(run(p, 0, 5000, 8, 110)).toBe('balanced');
    expect(run(p, 5250, 2000, 8, 110)).toBe('low_device');
    expect(run(p, 7500, 20_000, 15, 40)).toBe('low_device');
    expect(run(p, 27_750, 12_000, 15, 40)).toBe('balanced');
  });
  it('does not blame the device for a dark room, or for silence', () => {
    const p = new ProfilePicker();
    expect(run(p, 0, 20_000, 8, 25)).toBe('balanced');
    expect(run(p, 21_000, 20_000, 0, 0)).toBe('balanced');
  });
  it('does not go to and fro around the limit', () => {
    const p = new ProfilePicker();
    let changes = 0;
    let before = p.profile;
    for (let t = 0; t < 120_000; t += 250) {
      const now = p.update({ readingsPerSecond: 10.5 + 1.2 * Math.sin(t / 700), modelMs: 80 }, t);
      if (now !== before) changes++;
      before = now;
    }
    expect(changes).toBeLessThanOrEqual(1);
  });
  it('every profile looks for two people, so that the player is never mixed up', () => {
    for (const p of TRACKING_PROFILES) expect(profileOptions(p).tracking.numPoses).toBe(2);
  });
});

describe('the light in the picture', () => {
  const picture = (v: number, lamp = 0) =>
    Array.from({ length: 400 }, (_, i) => (i % 400 < lamp ? 255 : v)).flatMap((c) => [
      c,
      c,
      c,
      255,
    ]);
  it('is the room, not the lamp in it', () => {
    expect(brightness(picture(128))).toBeCloseTo(0.5, 2);
    expect(brightness(picture(15, 30))).toBeLessThan(0.1);
    expect(brightness([])).toBe(0);
  });
});

it('an unsure joint is calmed more while it is still, and not when it moves fast', () => {
  const shake = (visibility: number) => {
    const m = new BodyMotion();
    let sum = 0;
    let last = 0;
    for (let t = 0; t < 4000; t += 33) {
      const d = bodyOf({}, t);
      const off = ((t / 33) % 2 ? 1 : -1) * 0.0008;
      const landmarks = d.landmarks.map((p) => ({ ...p, x: p.x + off, visibility }));
      const s = m.update({ ...d, landmarks }, t).state;
      if (t > 2000) sum += Math.abs(s.sideways - last);
      last = s.sideways;
    }
    return sum;
  };
  expect(shake(0.5)).toBeLessThan(shake(0.95) * 0.9);
});

it('somebody too near is told to go back, also between two readings', () => {
  const near = bodyOf({}, 0);
  const landmarks = near.landmarks.map((p, i) => (i >= 23 ? { ...p, visibility: 0.1 } : p));
  const m = new BodyMotion();
  for (let t = 0; t < 3000; t += 100) {
    m.update({ ...near, landmarks }, t);
    if (t > 500) expect(m.tick(t + 90).hint).toBe('step_back');
  }
  expect(m.tick(4500).hint).toBe('no_body');
});
