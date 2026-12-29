/**
 * Swings as the real pose model sees them (pose_landmarker_lite, 20 pictures a second): the game's
 * own batter, drawn from where the phone stands, 2.6 and 3.2 m in front of him. The model gives the
 * height and the way across the picture well, but only 40 to 60 % of the depth, unlike the made-up
 * batter of `batter.ts`. The hands meet the ball at 1000 ms. No real person was filmed.
 *
 * `side*` are played side-on and `face*` with the chest to the camera; `drive`, `pull` and `cut` are
 * the game's own textbook strokes; `q*` are no swings (lifting the bat, tapping it, turning round).
 */
import { BODY, type BodyDetection, type BodySide } from '../../src/body/types';
import data from './seen-swings.json';

export interface SeenSwing {
  readonly swing: string;
  readonly to: 'leg' | 'straight' | 'off' | 'none';
  readonly side: BodySide;
  readonly camera: string;
  readonly frames: readonly { readonly ms: number; readonly seen: BodyDetection | null }[];
}

/** Every frame: ms, then x, y, z (cm) and visibility (tenths) of these joints. */
const joints = [
  'leftShoulder',
  'rightShoulder',
  'leftElbow',
  'rightElbow',
  'leftWrist',
  'rightWrist',
] as const;

function detection(ms: number, v: readonly number[]): BodyDetection {
  const nowhere = { x: 0.01, y: 0.01, z: 0.01, visibility: 0.9 };
  const world = Array.from({ length: 33 }, () => nowhere);
  joints.forEach((joint, i) => {
    const [x, y, z, seen] = v.slice(i * 4, i * 4 + 4) as [number, number, number, number];
    world[BODY[joint]] = { x: x / 100, y: y / 100, z: z / 100, visibility: seen / 10 };
  });
  return {
    timestampMs: ms,
    landmarks: world,
    worldLandmarks: world,
    sourceWidth: 640,
    sourceHeight: 360,
  };
}

export const seenSwings: readonly SeenSwing[] = data.map((d) => ({
  ...(d as Pick<SeenSwing, 'swing' | 'to' | 'side' | 'camera'>),
  frames: d.frames.map((line) => {
    const [ms, ...v] = line.split(' ').map(Number) as [number, ...number[]];
    return { ms, seen: v.length ? detection(ms, v) : null };
  }),
}));
