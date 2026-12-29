import { describe, expect, it } from 'vitest';
import {
  BODY,
  BodyMotion,
  type BodyDetection,
  type BodyEvent,
  type BodyLandmark,
} from '../src';

interface Pose {
  step?: number;
  lean?: number;
  up?: number;
  squat?: number;
  left?: number;
  right?: number;
  footLeft?: number;
  footRight?: number;
  kneeLeft?: number;
  kneeRight?: number;
  aim?: 'forward' | 'up' | 'side';
  visibility?: number;
}

const TORSO = 0.16;
const ASPECT = 16 / 9;

function makeBody(pose: Pose, t: number): BodyDetection {
  const vis = pose.visibility ?? 1;
  const pts: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.3,
    z: 0,
    visibility: vis,
  }));
  const world = pts.map((q) => ({ ...q }));
  const step = pose.step ?? 0;
  const top = step + (pose.lean ?? 0);
  const squat = pose.squat ?? 0;
  const set = (i: number, x: number, y: number, z = 0): void => {
    pts[i] = {
      x: 0.5 - (x * TORSO) / ASPECT,
      y: 0.5 + (y - (pose.up ?? 0) + squat) * TORSO,
      z,
      visibility: vis,
    };
    world[i] = { x: -x * 0.45, y: y * 0.45, z: z * 0.45, visibility: vis };
  };
  const seg = 0.6;
  set(BODY.nose, top, -1.5);
  for (const [side, s] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const ext = pose[side] ?? 0.5;
    const sx = top + s * 0.35;
    set(BODY[`${side}Shoulder`], sx, -1);
    const reach = 2 * seg * ext;
    const bend = Math.sqrt(Math.max(0, seg ** 2 - (reach / 2) ** 2));
    const aim = pose.aim ?? 'forward';
    const at = (r: number, b: number): [number, number, number] =>
      aim === 'forward'
        ? [sx, -1 + b, -r]
        : aim === 'up'
          ? [sx + s * b, -1 - r, 0]
          : [sx + s * r, -1 + b, 0];
    set(BODY[`${side}Elbow`], ...at(reach / 2, bend));
    set(BODY[`${side}Wrist`], ...at(reach, 0));
    set(BODY[`${side}Hip`], step + s * 0.25, 0);
    const kneeLift = (side === 'left' ? pose.kneeLeft : pose.kneeRight) ?? 0;
    set(BODY[`${side}Knee`], step + s * 0.25, 0.9 - squat * 0.5 - kneeLift);
    const lift = (side === 'left' ? pose.footLeft : pose.footRight) ?? 0;
    set(BODY[`${side}Ankle`], step + s * 0.25, 1.8 - squat - lift);
  }
  return {
    timestampMs: t,
    landmarks: pts,
    worldLandmarks: world,
    sourceWidth: 1280,
    sourceHeight: 720,
  };
}

class Harness {
  readonly events: BodyEvent[] = [];
  t = 1000;
  constructor(
    readonly hz = 30,
    readonly motion = new BodyMotion(),
  ) {}
  at(dtMs: number, pose: Pose | null): BodyEvent[] {
    this.t += dtMs;
    const f = this.motion.update(pose ? makeBody(pose, this.t) : null, this.t);
    this.events.push(...f.events);
    return [...f.events];
  }
  frame(pose: Pose | null): BodyEvent[] {
    return this.at(1000 / this.hz, pose);
  }
  play(ms: number, fn: (k: number) => Pose | null): void {
    const n = Math.max(1, Math.round((ms * this.hz) / 1000));
    for (let i = 1; i <= n; i++) this.frame(fn(i / n));
  }
  ready(): this {
    this.play(1200, () => ({}));
    return this;
  }
  names(): string[] {
    return this.events.map((e) =>
      e.type === 'dodge'
        ? `dodge ${e.side}`
        : e.type === 'punch'
          ? `${e.hand} ${e.direction}`
          : e.type === 'kick'
            ? `${e.leg} kick`
            : e.type,
    );
  }
}

describe('BodyMotion controller-grade fixes', () => {
  it('does not double-fire the opposite dodge when snapping back with overshoot', () => {
    const h = new Harness(30).ready();
    // Fast step right to 0.75, then snap back past 0 to -0.30 (overshoot past -dodgeEarly -0.26).
    h.play(150, (k) => ({ step: 0.75 * k }));
    h.play(160, (k) => ({ step: 0.75 - 1.05 * k }));
    // Settle back at center.
    h.play(250, (k) => ({ step: -0.3 * (1 - k) }));
    expect(h.names()).toEqual(['dodge right']);
  });

  it('still fires a deliberate left-to-right slalom crossing full dodgeEnter', () => {
    const h = new Harness(30).ready();
    h.play(150, (k) => ({ step: -0.65 * k }));
    h.play(220, (k) => ({ step: -0.65 + 1.3 * k }));
    h.play(300, () => ({ step: 0.65 }));
    expect(h.names()).toEqual(['dodge left', 'dodge right']);
  });

  it('does not trigger a duck from a deep jump landing crouch', () => {
    const h = new Harness(30).ready();
    const hump = (k: number) => Math.sin(k * Math.PI);
    h.play(360, (k) => ({ up: 0.55 * hump(k) }));
    // Hard landing crouch reaches drop 0.55 (> duckEnter 0.45) right after landing.
    h.play(160, (k) => ({ squat: 0.55 * k }));
    h.play(260, (k) => ({ squat: 0.55 * (1 - k) }));
    h.play(400, () => ({}));
    expect(h.names()).toEqual(['jump']);
  });

  it('ignores burst/clamped timestamp pairs with landmark jitter (no slope explosion)', () => {
    const h = new Harness(30).ready();
    // Slowly drift to just past dodgeEarly (0.26) — too slow for a dodge.
    h.play(2000, (k) => ({ step: 0.27 * k, up: 0.13 * k, squat: 0.0 }));
    expect(h.names()).toEqual([]);
    // Simulate RemoteClock / worker bursts (1-5 ms apart) with small landmark jitter.
    for (let i = 0; i < 10; i++) {
      h.at(3, { step: i % 2 === 0 ? 0.27 : 0.3, up: i % 2 === 0 ? 0.13 : 0.15, squat: 0.0 });
      h.at(30, { step: 0.27, up: 0.13, squat: 0.0 });
    }
    expect(h.names()).toEqual([]);
  });

  it('keeps early triggers working on slow 7 Hz cameras (gap > 100 ms)', () => {
    const h = new Harness(7).ready();
    const early = new Harness(7, new BodyMotion({ config: { earlyTriggers: true } })).ready();
    const late = new Harness(7, new BodyMotion({ config: { earlyTriggers: false } })).ready();
    // Step reaches 0.30 (past dodgeEarly 0.26, below dodgeEnter 0.40) quickly over one 7 Hz step.
    early.frame({ step: 0.0 });
    const e1 = early.frame({ step: 0.3 });
    late.frame({ step: 0.0 });
    const l1 = late.frame({ step: 0.3 });
    expect(e1.map((e) => e.type)).toEqual(['dodge']);
    expect(l1).toEqual([]);
    void h;
  });

  it('defers aggressive early triggers on blurry low-visibility frames', () => {
    const h = new Harness(30).ready();
    // Fast step past dodgeEarly (0.26) but below dodgeEnter (0.40), with blurry visibility 0.52.
    h.play(120, (k) => ({ step: 0.34 * k, visibility: 0.52 }));
    expect(h.names()).toEqual([]);
    // Crossing full dodgeEnter (0.40) still works even when slightly blurry.
    h.play(120, (k) => ({ step: 0.34 + 0.16 * k, visibility: 0.52 }));
    expect(h.names()).toEqual(['dodge right']);
  });

  it('does not double-punch on a single noisy depth-dip frame mid-hold', () => {
    const h = new Harness(30).ready();
    // Straight punch to 0.92.
    h.play(150, (k) => ({ right: 0.5 + 0.42 * k }));
    h.play(350, () => ({ right: 0.92 })); // past punchCooldownMs
    // One noisy frame drops extension by 0.10 (past old punchRearm 0.08), then pops back up.
    h.frame({ right: 0.8 });
    h.frame({ right: 0.94 });
    h.frame({ right: 0.92 });
    expect(h.names()).toEqual(['right forward']);
  });

  it('still fires crisp rapid double punches with a real recoil', () => {
    const h = new Harness(30).ready();
    h.play(150, (k) => ({ right: 0.5 + 0.42 * k }));
    h.play(150, (k) => ({ right: 0.92 - 0.42 * k }));
    h.play(150, (k) => ({ right: 0.5 + 0.42 * k }));
    h.play(150, (k) => ({ right: 0.92 - 0.42 * k }));
    expect(h.names()).toEqual(['right forward', 'right forward']);
  });

  it('does not turn an asymmetric squat/duck into a false kick', () => {
    const h = new Harness(30).ready();
    h.play(180, (k) => ({ squat: 0.6 * k, kneeRight: 0.45 * k }));
    h.play(250, () => ({ squat: 0.6, kneeRight: 0.45 }));
    h.play(250, (k) => ({ squat: 0.6 * (1 - k), kneeRight: 0.45 * (1 - k) }));
    expect(h.names()).toEqual(['duck']);
  });
});
