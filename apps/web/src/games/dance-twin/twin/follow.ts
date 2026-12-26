/**
 * Keeps the twin's dance flowing when the camera sends few readings. A phone in a dark hall may
 * send seven a second: followed directly, the twin would jump from pose to pose. Then it dances
 * one reading behind and glides from each to the next; with many readings nothing is delayed. Pure.
 */
import type { BodySkeleton } from '@mp/game-kit';

type Joints = BodySkeleton['joints'];
interface Reading {
  readonly at: number;
  readonly pose: BodySkeleton;
}
/** Readings this close together need no gliding; this far apart, the whole gap (ms). */
const [dense, sparse] = [45, 95];
/** Never dance further behind than this (ms). */
const longest = 170;
/** A gap longer than this is the player coming back, not a slow camera (ms). */
const lost = 600;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class Follower {
  private before: Reading | null = null;
  private last: Reading | null = null;
  private now = 0;
  /** The usual time between two readings (ms). */
  private gap = 33;

  /** How far behind the player the twin dances right now (ms). */
  get delay(): number {
    const t = Math.max(0, Math.min(1, (this.gap - dense) / (sparse - dense)));
    return Math.min(longest, this.gap * t);
  }

  reset(): void {
    this.before = this.last = null;
  }

  /** Every drawn frame: `pose` is the newest reading, the same object until the next one comes. */
  advance(ms: number, pose: BodySkeleton | null): BodySkeleton | null {
    this.now += ms;
    if (!pose) {
      this.reset();
      return null;
    }
    if (pose !== this.last?.pose) {
      const gap = this.last ? this.now - this.last.at : 0;
      if (gap > lost) this.last = null;
      else if (gap > 0) this.gap += (gap - this.gap) * (gap > this.gap ? 0.35 : 0.12);
      this.before = this.last;
      this.last = { at: this.now, pose };
    }
    const { before, last } = this;
    if (!before || !last) return pose;
    // The glide from one reading to the next takes as long as the readings are apart.
    const t = this.delay > 0 ? (this.now - last.at) / this.delay : 1;
    return t >= 1 ? pose : between(before.pose, last.pose, Math.max(0, t));
  }
}

/** A pose between two others. */
export function between(a: BodySkeleton, b: BodySkeleton, t: number): BodySkeleton {
  const joints = {} as Record<keyof Joints, Joints[keyof Joints]>;
  for (const key of Object.keys(b.joints) as (keyof Joints)[]) {
    const from = a.joints[key],
      to = b.joints[key];
    joints[key] =
      from.visible && to.visible
        ? {
            x: mix(from.x, to.x, t),
            y: mix(from.y, to.y, t),
            z: mix(from.z, to.z, t),
            visible: true,
          }
        : to;
  }
  const face =
    a.face && b.face
      ? {
          x: mix(a.face.x, b.face.x, t),
          y: mix(a.face.y, b.face.y, t),
          z: mix(a.face.z, b.face.z, t),
        }
      : b.face;
  return { joints, face };
}
