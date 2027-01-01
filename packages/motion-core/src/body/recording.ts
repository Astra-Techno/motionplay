/**
 * A short recording of body readings as plain JSON, to play the same movement through the tracking
 * again with other settings. Joint numbers and times only: no picture, no colour, no name. Nothing
 * here is stored or sent by itself. Pure.
 */
import { z } from 'zod';
import '../zodConfig';
import { BODY, BODY_JOINTS, BODY_LANDMARK_COUNT, type BodyDetection } from './types';
import type { TimestampMs } from '../types';

/** One reading: times in ms from the start, then the person the lock followed, if any. */
export interface RecordedReading {
  /** When the picture was taken. */
  readonly t: number;
  /** When the reading arrived here. */
  readonly a: number;
  /** x, y, visibility of the 13 joints in the order of `BODY_JOINTS`; null: nobody in view. */
  readonly p: readonly number[] | null;
  /** The same joints in metres (x, y, z), when the model gave them. */
  readonly w?: readonly number[] | undefined;
}

export interface MotionRecording {
  readonly v: 1;
  /** Size of the camera picture. */
  readonly width: number;
  readonly height: number;
  readonly readings: readonly RecordedReading[];
}

const perJoint = 3;
const values = z.array(z.number()).length(BODY_JOINTS.length * perJoint);
const schema = z.strictObject({
  v: z.literal(1),
  width: z.number().positive(),
  height: z.number().positive(),
  readings: z
    .array(
      z.strictObject({
        t: z.number(),
        a: z.number(),
        p: values.nullable(),
        w: values.optional(),
      }),
    )
    .max(36_000),
});

/** A recording from a file; null when it is not one. */
export function parseRecording(json: string): MotionRecording | null {
  try {
    const r = schema.safeParse(JSON.parse(json));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** `+ 0`: JSON has no -0. */
const short = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;

export class MotionRecorder {
  private readings: RecordedReading[] = [];
  private start: number | null = null;
  private size = { width: 1, height: 1 };

  /** Keeps the newest `most` readings. */
  constructor(private readonly most = 1800) {}

  note(d: BodyDetection | null, t: TimestampMs, arrivedMs: TimestampMs = t): void {
    this.start ??= t;
    if (d) this.size = { width: d.sourceWidth, height: d.sourceHeight };
    const world = d?.worldLandmarks;
    this.readings.push({
      t: short(t - this.start),
      a: short(arrivedMs - this.start),
      p: d
        ? BODY_JOINTS.flatMap((j) => {
            const p = d.landmarks[BODY[j]]!;
            return [short(p.x), short(p.y), short(p.visibility)];
          })
        : null,
      ...(world
        ? {
            w: BODY_JOINTS.flatMap((j) => {
              const p = world[BODY[j]]!;
              return [short(p.x), short(p.y), short(p.z)];
            }),
          }
        : {}),
    });
    if (this.readings.length > this.most) this.readings.shift();
  }

  get(): MotionRecording {
    return { v: 1, ...this.size, readings: [...this.readings] };
  }
  clear(): void {
    this.readings = [];
    this.start = null;
  }
}

/** The reading as the tracker would have given it; null when nobody was in view. */
export function detectionOf(rec: MotionRecording, r: RecordedReading): BodyDetection | null {
  const { p, w } = r;
  if (!p) return null;
  const empty = () =>
    Array.from({ length: BODY_LANDMARK_COUNT }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  const landmarks = empty();
  const world = w ? empty() : null;
  BODY_JOINTS.forEach((j, i) => {
    const k = i * perJoint;
    const visibility = p[k + 2]!;
    landmarks[BODY[j]] = { x: p[k]!, y: p[k + 1]!, z: 0, visibility };
    if (w && world) world[BODY[j]] = { x: w[k]!, y: w[k + 1]!, z: w[k + 2]!, visibility };
  });
  return {
    timestampMs: r.t,
    landmarks,
    ...(world ? { worldLandmarks: world } : {}),
    sourceWidth: rec.width,
    sourceHeight: rec.height,
  };
}
