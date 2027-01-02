/**
 * Made-up people in a made-up room, seen by a made-up camera: enough to play out who walks where
 * and check whom the lock follows. Metres in the room; the picture is 16:9. Nobody real is in here.
 */
import {
  BODY,
  PlayerLock,
  extractTorsoAppearance,
  type BodyAppearance,
  type BodyDetection,
  type BodyLandmark,
  type PlayerLockConfig,
  type PlayerLockView,
} from '../../src';

const ASPECT = 16 / 9;
/** The camera stands at this height; a person 1 m away and 1 m tall fills the picture. */
const CAMERA_M = 1;

export interface Somebody {
  readonly name: string;
  /** Across the room, 0 in the middle of the picture, in metres. */
  readonly x: number;
  /** Away from the camera, metres. */
  readonly z: number;
  readonly height: number;
  /** Shirt colour; missing when the camera gives none. */
  readonly shirt?: readonly [number, number, number];
  readonly handUp?: boolean;
  /** Off the floor, metres. */
  readonly lift?: number;
  /** 1 facing the camera, 0 side-on. */
  readonly facing?: number;
  readonly hideLeftShoulder?: boolean;
  /** How sure the model is of every joint. */
  readonly visibility?: number;
}

export const RED = [200, 40, 35] as const;
export const BLUE = [40, 80, 200] as const;
export const GREEN = [45, 150, 70] as const;
export const WHITE = [232, 228, 220] as const;

export function seeded(seed: number): () => number {
  let a = seed * 7919 + 13;
  return () => ((a = (a * 16807) % 2147483647) / 2147483647) as number;
}

/** What the camera reads off a shirt, in light that flickers a little. */
export function shirtOf(
  rgb: readonly [number, number, number],
  random: () => number,
): BodyAppearance {
  const size = 16;
  const light = 0.9 + 0.2 * random();
  const warm = (random() - 0.5) * 0.08;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++)
    data.set(
      [rgb[0] * light * (1 + warm), rgb[1] * light, rgb[2] * light * (1 - warm), 255].map((v, k) =>
        k < 3 ? v + (random() - 0.5) * 24 : v,
      ),
      i * 4,
    );
  return extractTorsoAppearance(
    { data, width: size, height: size },
    bodyOf({ name: '', x: 0, z: 1.5, height: 1.5 }, 0, () => 0.5),
  )!;
}

/** The 33 points of one person, with the model's small errors. */
export function bodyOf(p: Somebody, t: number, random: () => number): BodyDetection {
  const noise = 0.012 * (p.height / p.z) * 0.3;
  const sure = p.visibility ?? 0.95;
  const facing = p.facing ?? 1;
  const landmarks: BodyLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0,
  }));
  /** `across` and `up` in shares of the body's height. */
  const put = (joint: number, across: number, up: number, visibility = sure): void => {
    landmarks[joint] = {
      x: 0.5 + (p.x + across * facing * p.height) / p.z / ASPECT + (random() - 0.5) * noise,
      y: 0.5 + (CAMERA_M - up * p.height - (p.lift ?? 0)) / p.z + (random() - 0.5) * noise,
      z: 0,
      visibility,
    };
  };
  put(BODY.nose, 0, 0.93);
  put(BODY.leftShoulder, 0.115, 0.82, p.hideLeftShoulder ? 0.2 : sure);
  put(BODY.rightShoulder, -0.115, 0.82);
  put(BODY.leftElbow, 0.14, 0.64);
  put(BODY.rightElbow, -0.14, 0.64);
  put(BODY.leftWrist, 0.14, p.handUp ? 1.15 : 0.48);
  put(BODY.rightWrist, -0.14, 0.48);
  put(BODY.leftHip, 0.06, 0.52);
  put(BODY.rightHip, -0.06, 0.52);
  put(BODY.leftKnee, 0.06, 0.28);
  put(BODY.rightKnee, -0.06, 0.28);
  put(BODY.leftAnkle, 0.06, 0.04);
  put(BODY.rightAnkle, -0.06, 0.04);
  return {
    timestampMs: t,
    landmarks,
    sourceWidth: 1280,
    sourceHeight: 720,
    ...(p.shirt ? { appearance: shirtOf(p.shirt, random) } : {}),
  };
}

const inPicture = (p: Somebody): boolean => Math.abs(p.x / p.z / ASPECT) < 0.49;

/**
 * The camera's view: at most two bodies (or as many as asked for), the nearer ones first. Somebody behind another person's
 * body is not reported at all, as the pose model does it.
 */
export function seen(people: readonly Somebody[], most = 2): Somebody[] {
  const near = people.filter(inPicture).sort((a, b) => a.z - b.z);
  return near
    .filter(
      (p, i) =>
        !near.slice(0, i).some((q) => {
          const half = ((0.13 * q.height) / q.z + (0.05 * p.height) / p.z) / ASPECT;
          return Math.abs(p.x / p.z - q.x / q.z) / ASPECT < half;
        }),
    )
    .slice(0, most);
}

export interface Scene {
  /** Everybody in the room at this moment; `t` counts from the start of the round. */
  readonly at: (t: number) => readonly Somebody[];
  readonly ms: number;
  readonly lock?: Partial<PlayerLockConfig>;
  /** A tracker that reads the shirt of somebody alone only this often, ms. */
  readonly colourEveryMs?: number;
  /** Called before each reading, for a button that is pressed during the scene. */
  readonly act?: (lock: PlayerLock, t: number) => void;
}

export interface Outcome {
  /** Readings in which somebody else was passed on as the player. */
  wrong: number;
  /** Readings in which the player was passed on. */
  right: number;
  /** Readings in which the player was in the picture. */
  visible: number;
  readings: number;
  /** Time the game stood still, ms. */
  waitedMs: number;
  /** Separate times it stood still. */
  waits: number;
  longestWaitMs: number;
  /** When the player was followed last, and how it ended. */
  lastRightAt: number;
  end: PlayerLockView;
  ids: Set<string | null>;
  /** When the player was followed for the first time after `t`. */
  firstAfter: (t: number) => number | null;
}

/** A player alone for two seconds, then a locked round in which the scene is played. */
export function play(scene: Scene, hz: number, seed: number, player = 'player'): Outcome {
  const random = seeded(seed);
  const lock = new PlayerLock(scene.lock);
  const step = 1000 / hz;
  let colourAt = -Infinity;
  const read = (t: number, people: readonly Somebody[]) => {
    const names = new Map<BodyDetection, string>();
    const there = seen(people);
    const coloured = there.length > 1 || t - colourAt >= (scene.colourEveryMs ?? 0);
    if (coloured) colourAt = t;
    const bodies = there.map(({ shirt, ...p }) => {
      const d = bodyOf(coloured && shirt ? { ...p, shirt } : p, t, random);
      names.set(d, p.name);
      return d;
    });
    if (random() < 0.5) bodies.reverse();
    const { detection } = lock.pick(bodies, t);
    return { who: detection ? names.get(detection)! : null, there: [...names.values()] };
  };
  const warm = 2000;
  let t = seed * 3; // not the same moments in every run
  for (; t < warm; t += step)
    read(
      t,
      scene.at(0).filter((p) => p.name === player),
    );
  lock.lock();
  const rights: number[] = [];
  const out: Outcome = {
    wrong: 0,
    right: 0,
    visible: 0,
    readings: 0,
    waitedMs: 0,
    waits: 0,
    longestWaitMs: 0,
    lastRightAt: -1,
    end: lock.getView(),
    ids: new Set(),
    firstAfter: (from) => rights.find((at) => at >= from) ?? null,
  };
  let waiting = 0;
  for (; t < warm + scene.ms; t += step * (0.9 + 0.2 * random())) {
    const now = t - warm;
    scene.act?.(lock, now);
    const { who, there } = read(t, scene.at(now));
    out.readings++;
    if (there.includes(player)) out.visible++;
    if (who === player) {
      out.right++;
      rights.push(now);
    } else if (who) out.wrong++;
    const view = lock.getView();
    out.ids.add(view.playerId);
    if (view.wait) {
      if (!waiting) out.waits++;
      waiting += step;
      out.waitedMs += step;
      out.longestWaitMs = Math.max(out.longestWaitMs, waiting);
    } else waiting = 0;
  }
  out.lastRightAt = rights.at(-1) ?? -1;
  out.end = lock.getView();
  return out;
}

/** From `a` to `b` while `t` goes from `from` to `to`. */
export const walk = (t: number, from: number, to: number, a: number, b: number): number =>
  a + (b - a) * Math.min(1, Math.max(0, (t - from) / (to - from)));
