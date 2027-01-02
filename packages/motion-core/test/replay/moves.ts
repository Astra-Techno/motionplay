/**
 * Made-up movements of a made-up player, as a made-up camera reads them: how often, how late and
 * how exactly can be chosen. They measure the tracking's settings against each other on a computer.
 * They say nothing about real players, cameras or phones.
 */
import {
  BODY,
  MotionRecorder,
  type BodyDetection,
  type BodyEvent,
  type BodyLandmark,
  type MotionRecording,
} from '../../src';
import { createRng } from '../fixtures/rng';

/** Lengths in torsos; the player's own right is +. */
export interface Pose {
  readonly side?: number;
  readonly lean?: number;
  readonly up?: number;
  readonly squat?: number;
  /** Arm extension, 0.5 in guard .. 1 straight at the camera. */
  readonly left?: number;
  readonly right?: number;
  /** Seated: the thighs point at the camera, and everything is that much lower. */
  readonly seated?: boolean;
  readonly handsUp?: boolean;
}

export type MoveName = 'punch' | 'jump' | 'duck' | 'dodge';
export interface Truth {
  readonly move: MoveName;
  /** When the movement begins and ends, ms. */
  readonly from: number;
  readonly to: number;
}
export interface Scene {
  readonly name: string;
  readonly ms: number;
  readonly pose: (t: number) => Pose;
  readonly truth: readonly Truth[];
}

export interface Camera {
  readonly hz: number;
  /** Largest error of a joint, in torsos. */
  readonly noise: number;
  /** Readings come this much early or late, ms either way. */
  readonly jitterMs: number;
  /** Camera and model time before a reading arrives, ms. */
  readonly lateMs: number;
  readonly seed: number;
}

/** The player stands this long first, so the pose is measured. */
export const LEAD_MS = 2500;

/** 0 .. 1 .. 0 like a limb: slow at both ends. */
const swell = (t: number, out: number, hold: number, back: number): number => {
  const ease = (k: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, k)))) / 2;
  if (t <= 0 || t >= out + hold + back) return 0;
  if (t < out) return ease(t / out);
  if (t < out + hold) return 1;
  return 1 - ease((t - out - hold) / back);
};

/** The same movement again and again, a little differently placed against the camera's pictures. */
function repeat(
  name: string,
  move: MoveName | null,
  [out, hold, back]: readonly [number, number, number],
  pose: (k: number, turn: number) => Pose,
  times = 12,
): Scene {
  const every = Math.max(1400, out + hold + back + 900);
  const length = out + hold + back;
  const starts = Array.from({ length: times }, (_, i) => LEAD_MS + i * every + ((i * 37) % 130));
  return {
    name,
    ms: LEAD_MS + times * every,
    pose(t) {
      const i = Math.max(0, starts.filter((s) => s <= t).length - 1);
      return pose(swell(t - starts[i]!, out, hold, back), i);
    },
    truth: move ? starts.map((from) => ({ move, from, to: from + length })) : [],
  };
}

const arm = (k: number, i: number, reach = 0.97): Pose => ({
  [i % 2 ? 'left' : 'right']: 0.5 + (reach - 0.5) * k,
});

export const SCENES: readonly Scene[] = [
  repeat('Fast punch (0.25 s)', 'punch', [110, 20, 120], arm),
  repeat('Punch (0.45 s)', 'punch', [180, 60, 210], arm),
  repeat('Slow punch (0.8 s)', 'punch', [320, 120, 360], arm),
  repeat('Jump (0.5 s)', 'jump', [200, 60, 220], (k) => ({ up: 0.4 * k })),
  repeat('Squat (1 s)', 'duck', [350, 300, 350], (k) => ({ squat: 0.7 * k })),
  repeat('Lean (0.7 s)', 'dodge', [250, 200, 250], (k, i) => ({
    lean: (i % 2 ? -1 : 1) * 0.6 * k,
  })),
  repeat('Side step (1 s)', 'dodge', [300, 400, 300], (k, i) => ({
    side: (i % 2 ? -1 : 1) * 0.9 * k,
  })),
];
/** Nothing in here is a move: every one that is reported is false. */
export const QUIET: readonly Scene[] = [
  {
    name: 'Standing and swaying',
    ms: 30_000,
    pose: (t) => ({ side: 0.07 * Math.sin(t / 900), up: 0.02 * Math.sin(t / 400) }),
    truth: [],
  },
  repeat('Arms down slowly and up', null, [900, 400, 900], (k) => ({
    left: 0.5 + 0.35 * k,
    right: 0.5 + 0.35 * k,
  })),
];
/** Small movements, as of a small child or somebody who moves with care. */
export const SMALL: readonly Scene[] = [
  repeat('Small jump', 'jump', [140, 30, 150], (k) => ({ up: 0.17 * k })),
  repeat('Shallow squat', 'duck', [350, 300, 350], (k) => ({ squat: 0.36 * k })),
  repeat('Small lean', 'dodge', [300, 200, 300], (k, i) => ({
    lean: (i % 2 ? -1 : 1) * 0.33 * k,
  })),
];

const TORSO = 0.2;
const ASPECT = 16 / 9;

/** A front-facing skeleton as an unmirrored camera sees it: the player's right is image left. */
export function bodyOf(
  pose: Pose,
  t: number,
  error: () => number = () => 0,
  blur: Partial<Record<'left' | 'right', number>> = {},
  torso = TORSO,
  at = 0.5,
): BodyDetection {
  const pts: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.3,
    z: 0,
    visibility: 0,
  }));
  const world = pts.map((q) => ({ ...q }));
  const { side = 0, lean = 0, up = 0, squat = 0, seated = false } = pose;
  const top = side + lean;
  const set = (i: number, x: number, y: number, z = 0, visibility = 0.95, more = 1): void => {
    const e = () => error() * more;
    pts[i] = {
      x: at - ((x + e()) * torso) / ASPECT,
      y: 0.5 + (y - up + squat + e()) * torso,
      z,
      visibility,
    };
    world[i] = {
      x: -x * 0.45 + e() * 0.45,
      y: y * 0.45 + e() * 0.45,
      z: (z + 1.5 * e()) * 0.45,
      visibility,
    };
  };
  set(BODY.nose, top, -1.5);
  for (const [hand, s] of [
    ['left', -1],
    ['right', 1],
  ] as const) {
    const reach = 1.2 * (pose[hand] ?? 0.5);
    const bend = Math.sqrt(Math.max(0, 0.36 - (reach / 2) ** 2));
    const sx = top + s * 0.35;
    // A fast fist is a smear in the picture: less sure, and less exact.
    const speed = blur[hand] ?? 0;
    const sure = Math.max(0.55, 0.95 - speed * 0.04);
    const more = 1 + speed * 0.25;
    set(BODY[`${hand}Shoulder`], sx, -1);
    if (pose.handsUp) {
      set(BODY[`${hand}Elbow`], sx, -1.55);
      set(BODY[`${hand}Wrist`], sx, -2.1);
    } else {
      set(BODY[`${hand}Elbow`], sx, -1 + bend, -reach / 2, sure, more);
      set(BODY[`${hand}Wrist`], sx, -1, -reach, sure, more);
    }
    set(BODY[`${hand}Hip`], side + s * 0.25, 0);
    const knee = seated ? 0.22 : 0.9 - squat * 0.5;
    set(BODY[`${hand}Knee`], side + s * 0.25, knee - (seated ? 0 : 0));
    set(BODY[`${hand}Ankle`], side + s * 0.25, seated ? 1.05 : 1.8 - squat);
  }
  return {
    timestampMs: t,
    landmarks: pts,
    worldLandmarks: world,
    sourceWidth: 1280,
    sourceHeight: 720,
  };
}

/** What the camera gives of a scene, as a recording. */
export function film(scene: Scene, camera: Camera): MotionRecording {
  const rng = createRng(camera.seed);
  const random = () => rng.next();
  const error = () => (random() + random() - 1) * camera.noise;
  const rec = new MotionRecorder(Infinity);
  const step = 1000 / camera.hz;
  let last = -Infinity;
  for (let i = 0; i * step < scene.ms; i++) {
    const t = Math.max(last + 5, i * step + (random() * 2 - 1) * camera.jitterMs);
    last = t;
    const now = scene.pose(t);
    const before = scene.pose(t - 20);
    const speed = (h: 'left' | 'right') =>
      Math.abs((now[h] ?? 0.5) - (before[h] ?? 0.5)) * 1.2 * 50;
    const d = bodyOf(now, t, error, { left: speed('left'), right: speed('right') });
    rec.note(d, t, t + camera.lateMs + random() * camera.jitterMs);
  }
  return rec.get();
}

export interface Score {
  readonly moves: number;
  readonly found: number;
  /** Moves reported where there was none, or a second time. */
  readonly wrong: number;
  /** From the start of the movement to the picture that gave it away, ms (median). */
  readonly delayMs: number | null;
}

export function score(scene: Scene, events: readonly BodyEvent[]): Score {
  const delays: number[] = [];
  const used = new Set<BodyEvent>();
  for (const m of scene.truth) {
    const e = events.find(
      (x) =>
        !used.has(x) && x.type === m.move && x.timestampMs >= m.from && x.timestampMs <= m.to + 150,
    );
    if (!e) continue;
    used.add(e);
    delays.push(e.timestampMs - m.from);
  }
  delays.sort((a, b) => a - b);
  return {
    moves: scene.truth.length,
    found: delays.length,
    wrong: events.filter((e) => !used.has(e)).length,
    delayMs: delays.length ? delays[Math.floor(delays.length / 2)]! : null,
  };
}
