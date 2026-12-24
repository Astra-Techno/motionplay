/**
 * The player's whole body in 3D, for a character that copies them. Built from the pose model's
 * world points (metres, from one camera: across and up are good, depth is the model's estimate).
 *
 * The result is in the player's own directions: x = their right, y = up, z = the way they face
 * (towards the camera). A character seen from behind, facing away, can use it as it is. Pure;
 * time comes from the caller.
 */
import { OneEuroFilter } from '../oneEuro';
import type { OneEuroConfig } from '../config';
import type { Vec3 } from '../tracking/handFeatures';
import type { TimestampMs } from '../types';
import { BODY, BODY_JOINTS, type BodyDetection, type BodyJoint, type BodyLandmark } from './types';

export interface SkeletonJoint extends Vec3 {
  /** False: hidden or outside the picture; its place is only the model's guess. */
  readonly visible: boolean;
}
export interface BodySkeleton {
  /** Metres from the middle of the hips. */
  readonly joints: Readonly<Record<BodyJoint, SkeletonJoint>>;
  /** Which way the face points (unit length); null when the face is not seen. */
  readonly face: Vec3 | null;
}

const EARS = { left: 7, right: 8 } as const;
/** Across and up follow quickly; depth jumps about more, so it is calmed more. */
const across: OneEuroConfig = { minCutoffHz: 1.8, beta: 5, dCutoffHz: 1 };
const depth: OneEuroConfig = { minCutoffHz: 1, beta: 2.5, dCutoffHz: 1 };
/** A camera on a low table looks up: standing players then seem to lean. Followed this slowly. */
const tiltTauMs = 2500;
const maxTilt = 0.6;
/** Joints at least this likely to be in view are copied. */
const minVisibility = 0.5;
/** Half the width of the hips, used when their places are not known. */
const hipHalf = 0.1;

class Filter3 {
  private readonly x = new OneEuroFilter(across);
  private readonly y = new OneEuroFilter(across);
  private readonly z = new OneEuroFilter(depth);
  update(v: Vec3, t: TimestampMs): Vec3 {
    return { x: this.x.update(v.x, t), y: this.y.update(v.y, t), z: this.z.update(v.z, t) };
  }
  reset(): void {
    this.x.reset();
    this.y.reset();
    this.z.reset();
  }
}

export class SkeletonReader {
  private readonly filters = new Map<string, Filter3>();
  private tilt: number | null = null;
  private lastT = 0;

  constructor(private readonly mirror = true) {}

  /** Another player or camera: forget everything, also how the camera is tilted. */
  reset(): void {
    this.lost();
    this.tilt = null;
  }
  /** Out of view for a moment: joints start fresh where they come back. */
  lost(): void {
    this.filters.clear();
  }

  /** `upright`: the player stands normally, so what looks like a lean is the camera's angle. */
  update(d: BodyDetection, t: TimestampMs, upright: boolean): BodySkeleton | null {
    const w = d.worldLandmarks;
    if (!w || w.length < 33) return null;
    // Camera picture (x right, y down, z away) to the player's right, up and forward. In an
    // unmirrored picture the player's right is on the left.
    const s = this.mirror ? -1 : 1;
    const at = (i: number): Vec3 => ({ x: s * w[i]!.x, y: -w[i]!.y, z: -w[i]!.z });
    const mid = (a: Vec3, b: Vec3): Vec3 => ({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
    });
    // A phone paired through the browser sends 3D points for the arms only; the rest is empty.
    const sent = (i: number) => w[i]!.x !== 0 || w[i]!.y !== 0 || w[i]!.z !== 0;
    const hipsSent = sent(BODY.leftHip) && sent(BODY.rightHip);
    const hips = hipsSent ? mid(at(BODY.leftHip), at(BODY.rightHip)) : { x: 0, y: 0, z: 0 };
    const shoulders = mid(at(BODY.leftShoulder), at(BODY.rightShoulder));
    const up = shoulders.y - hips.y;
    if (!(up > 0.05) && this.tilt === null) return null;
    if (upright && up > 0.05) {
      const seen = Math.max(-maxTilt, Math.min(maxTilt, Math.atan2(shoulders.z - hips.z, up)));
      const dt = Math.max(0, Math.min(200, t - this.lastT));
      this.tilt = this.tilt === null ? seen : this.tilt + (seen - this.tilt) * (dt / tiltTauMs);
    }
    this.lastT = t;
    const cos = Math.cos(this.tilt ?? 0),
      sin = Math.sin(this.tilt ?? 0);
    const level = (p: Vec3): Vec3 => {
      const y = p.y - hips.y,
        z = p.z - hips.z;
      return { x: p.x - hips.x, y: y * cos + z * sin, z: z * cos - y * sin };
    };
    const seen = (l: BodyLandmark | undefined) => (l?.visibility ?? 0) >= minVisibility;
    const smooth = (key: string, p: Vec3, visible: boolean): Vec3 => {
      let f = this.filters.get(key);
      if (!f) this.filters.set(key, (f = new Filter3()));
      if (!visible) {
        f.reset(); // snap when it comes back, instead of sliding across the body
        return p;
      }
      return f.update(p, t);
    };
    const joints = {} as Record<BodyJoint, SkeletonJoint>;
    for (const joint of BODY_JOINTS) {
      const visible = sent(BODY[joint]) && seen(d.landmarks[BODY[joint]]);
      joints[joint] = { ...smooth(joint, level(at(BODY[joint])), visible), visible };
    }
    if (!hipsSent) {
      joints.leftHip = { x: -hipHalf, y: 0, z: 0, visible: false };
      joints.rightHip = { x: hipHalf, y: 0, z: 0, visible: false };
    }
    let face: Vec3 | null = null;
    if (seen(d.landmarks[BODY.nose]) && sent(BODY.nose) && sent(EARS.left)) {
      const nose = level(at(BODY.nose));
      const ears = level(mid(at(EARS.left), at(EARS.right)));
      const f = smooth(
        'face',
        { x: nose.x - ears.x, y: nose.y - ears.y, z: nose.z - ears.z },
        true,
      );
      const length = Math.hypot(f.x, f.y, f.z);
      if (length > 0.02) face = { x: f.x / length, y: f.y / length, z: f.z / length };
    }
    return { joints, face };
  }
}
