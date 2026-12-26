/**
 * A made-up batter for tests: hands on one imaginary bat, moving through key points, seen by an
 * unmirrored camera beside the TV. Places are in metres from the hips: the player's right, up, and
 * towards the bowler (the camera). Written for a right-hander; a left-hander is the mirror image.
 */
import { BODY, type BodyDetection, type BodyLandmark, type BodySide } from '../../src/body/types';

export type Key = readonly [ms: number, right: number, up: number, forward: number];

export const STANCE: Key = [0, 0.12, 0.0, 0.05];
/** Bat up behind, down through the ball at 1000 ms or so, over the shoulder. */
export const swings: Readonly<Record<string, readonly Key[]>> = {
  drive: [
    STANCE,
    [400, 0.12, 0.0, 0.05],
    [800, 0.15, 0.45, -0.32],
    [900, 0.15, 0.42, -0.3],
    [1000, 0.14, 0.0, 0.2],
    [1120, -0.05, 0.4, 0.42],
    [1250, -0.15, 0.6, 0.25],
  ],
  pull: [
    STANCE,
    [400, 0.12, 0.0, 0.05],
    [800, 0.28, 0.4, -0.3],
    [900, 0.28, 0.38, -0.3],
    [1010, 0.1, 0.25, 0.4],
    [1150, -0.45, 0.35, 0.25],
  ],
  cut: [
    STANCE,
    [400, 0.12, 0.0, 0.05],
    [800, 0.1, 0.45, -0.3],
    [900, 0.1, 0.42, -0.3],
    [1020, 0.42, 0.15, 0.25],
    [1150, 0.45, 0.1, 0.35],
  ],
  loft: [
    STANCE,
    [700, 0.25, -0.05, -0.2],
    [850, 0.25, -0.05, -0.2],
    [980, 0.1, -0.02, 0.35],
    [1120, -0.15, 0.6, 0.35],
  ],
  push: [
    STANCE,
    [500, 0.12, 0.0, 0.05],
    [800, 0.12, 0.25, -0.15],
    [900, 0.12, 0.22, -0.13],
    [1080, 0.12, 0.0, 0.32],
    [1300, 0.12, 0.02, 0.34],
  ],
  frontOn: [
    [0, 0.3, 0.15, 0.12],
    [850, 0.32, 0.2, 0.05],
    [990, 0.02, 0.05, 0.42],
    [1120, -0.35, 0.35, 0.2],
  ],
};
export const quiet: Readonly<Record<string, readonly Key[]>> = {
  stand: [STANCE, [2000, 0.12, 0, 0.05]],
  backlift: [STANCE, [500, 0.12, 0.0, 0.05], [700, 0.18, 0.48, -0.35], [2000, 0.18, 0.48, -0.35]],
  slowBack: [
    [0, 0.18, 0.48, -0.35],
    [500, 0.18, 0.48, -0.35],
    [1400, 0.12, 0, 0.05],
    [2000, 0.12, 0, 0.05],
  ],
  taps: [
    STANCE,
    [300, 0.12, 0.1, 0.02],
    [500, 0.12, 0, 0.05],
    [700, 0.12, 0.1, 0.02],
    [900, 0.12, 0, 0.05],
    [1100, 0.12, 0.1, 0.02],
    [1300, 0.12, 0, 0.05],
  ],
};

export interface Batter {
  side?: BodySide;
  /** Turned this far from facing the camera, 0 .. 1 (fully side-on). */
  turned?: number;
  size?: number;
  noise?: number;
  /** Which joints the camera cannot see at a moment. */
  hide?: (ms: number) => readonly (keyof typeof BODY)[];
  apart?: number;
}

export function pathAt(keys: readonly Key[], ms: number): [number, number, number] {
  let k = keys.findIndex((q) => q[0] >= ms);
  if (k < 0) k = keys.length - 1;
  if (k === 0) return [keys[0]![1], keys[0]![2], keys[0]![3]];
  const a = keys[k - 1]!,
    b = keys[k]!;
  const u = Math.min(1, (ms - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map((i) => a[i]! + (b[i]! - a[i]!) * u) as [number, number, number];
}

export function seeded(seed = 7) {
  let s = seed;
  const flat = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return () => Math.sqrt(-2 * Math.log(flat())) * Math.cos(2 * Math.PI * flat());
}

/** The pose at `ms` of the path, stamped `t`. */
export function batter(
  keys: readonly Key[],
  ms: number,
  t: number,
  b: Batter = {},
  rnd = () => 0,
): BodyDetection {
  const { side = 'right', turned = 0.9, size = 1, noise = 0, apart = 0.08 } = b;
  const m = side === 'right' ? 1 : -1;
  const hidden = new Set(b.hide?.(ms) ?? []);
  const landmarks: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.9,
  }));
  const world: BodyLandmark[] = landmarks.map(() => ({
    x: 0.01,
    y: 0.01,
    z: 0.01,
    visibility: 0.9,
  }));
  const put = (joint: keyof typeof BODY, x: number, y: number, z: number) => {
    const visibility = hidden.has(joint) ? 0.1 : 0.9;
    const wx = (x * m + rnd() * 0.015 * noise) * size,
      wy = (y + rnd() * 0.015 * noise) * size,
      wz = (z + rnd() * 0.04 * noise) * size;
    // The camera's picture: x right (the player's left), y down, z away from it.
    world[BODY[joint]] = { x: -wx, y: -wy, z: -wz, visibility };
    landmarks[BODY[joint]] = {
      x: 0.5 - (wx * 0.4) / (16 / 9),
      y: 0.5 - wy * 0.4,
      z: -wz,
      visibility,
    };
  };
  // The shoulder line turns from the picture's plane towards the camera: the front shoulder
  // (a right-hander's left) comes nearer.
  const yaw = turned * (Math.PI / 2);
  const line = (half: number, y: number, name: 'Shoulder' | 'Hip' | 'Knee' | 'Ankle') => {
    const front = side === 'right' ? 'left' : 'right';
    const back = side === 'right' ? 'right' : 'left';
    put(`${front}${name}`, -half * Math.cos(yaw), y, half * Math.sin(yaw));
    put(`${back}${name}`, half * Math.cos(yaw), y, -half * Math.sin(yaw));
  };
  line(0.18, 0.5, 'Shoulder');
  line(0.11, 0, 'Hip');
  line(0.13, -0.42, 'Knee');
  line(0.15, -0.84, 'Ankle');
  put('nose', 0, 0.72, 0.1);
  const [x, y, z] = pathAt(keys, ms);
  for (const s of ['left', 'right'] as const) {
    const near = s === 'left' ? 1 : -1;
    put(`${s}Wrist`, x + near * -apart * 0.5, y + near * apart * 0.4, z);
    const sh = world[BODY[`${s}Shoulder`]]!;
    // The elbow half way, bent outwards so that the arm is about 0.55 m long.
    put(
      `${s}Elbow`,
      ((-sh.x / size) * m + x) / 2 + 0.12,
      (-sh.y / size + y) / 2 - 0.08,
      (-sh.z / size + z) / 2,
    );
  }
  return { timestampMs: t, landmarks, worldLandmarks: world, sourceWidth: 1280, sourceHeight: 720 };
}
