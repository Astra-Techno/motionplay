/**
 * The eye of Galaxy Creator: it swings slowly around the middle of the universe, never so far that
 * a picture made from the front falls apart. Places in the universe have a depth; +z comes towards
 * the viewer when the eye is straight in front. Pure.
 */
export type V3 = readonly [x: number, y: number, z: number];

/** Units from the eye to the middle. There, one unit is one of the stage's units. */
export const EYE = 24;

export interface OrbitWish {
  /** Reduced motion: the eye comes to rest where it is. */
  readonly calm: boolean;
  /** A hand paints: the ground must not move away from under it. */
  readonly busy: boolean;
  /** The finished universe is shown: wider swings, a little nearer. */
  readonly show: boolean;
}

export class OrbitCamera {
  yaw = 0;
  pitch = 0;
  zoom = 1;
  /** From the universe to the eye, column by column for the graphics chip. */
  readonly matrix = new Float32Array(16);
  private phase = 0;
  private pace = 0;
  private wide = 0;
  private busyFor = 0;

  constructor() {
    this.fill();
  }

  frame(dt: number, wish: OrbitWish): void {
    this.busyFor = wish.busy ? 1.2 : Math.max(0, this.busyFor - dt);
    const goal = wish.calm ? 0 : this.busyFor > 0 ? 0.12 : 1;
    this.pace += (goal - this.pace) * (1 - Math.exp(-dt * 1.6));
    if (wish.calm && this.pace < 0.01) return;
    // Reaching the wider swing takes its time as well: nothing jumps.
    this.wide += ((wish.show ? 1 : 0) - this.wide) * (1 - Math.exp(-dt * 0.45 * this.pace));
    this.phase += dt * this.pace * (0.13 + 0.05 * this.wide);
    this.yaw = (0.36 + 0.16 * this.wide) * Math.sin(this.phase);
    this.pitch = 0.1 * Math.sin(this.phase * 0.63) + 0.05 * this.wide;
    this.zoom = 1 + 0.07 * this.wide;
    this.fill();
  }

  private fill(): void {
    const [cy, sy, cp, sp] = [
      Math.cos(this.yaw),
      Math.sin(this.yaw),
      Math.cos(this.pitch),
      Math.sin(this.pitch),
    ];
    // First around the upright axis, then nodding.
    this.matrix.set([cy, sp * sy, -cp * sy, 0, 0, cp, sp, 0, sy, -sp * cy, cp * cy, 0, 0, 0, 0, 1]);
  }

  /** As the eye sees it: right, up, towards the eye. */
  toEye(p: V3): [number, number, number] {
    const m = this.matrix;
    return [
      m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2],
      m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2],
      m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2],
    ];
  }
  /** A direction of the eye, in the universe. */
  fromEye(c: V3): [number, number, number] {
    const m = this.matrix;
    return [
      m[0]! * c[0] + m[1]! * c[1] + m[2]! * c[2],
      m[4]! * c[0] + m[5]! * c[1] + m[6]! * c[2],
      m[8]! * c[0] + m[9]! * c[1] + m[10]! * c[2],
    ];
  }
  /** On the stage, and how much larger than in the middle of the universe. */
  project(p: V3): { x: number; y: number; scale: number } {
    const c = this.toEye(p);
    const scale = (EYE / Math.max(1, EYE - c[2])) * this.zoom;
    return { x: c[0] * scale, y: c[1] * scale, scale };
  }
  /** The place that is seen at x, y of the stage, at this depth from the eye. */
  place(x: number, y: number, depth: number): [number, number, number] {
    const k = (EYE - depth) / EYE / this.zoom;
    return this.fromEye([x * k, y * k, depth]);
  }
  /** Where the line of sight through x, y meets the plane of the far picture. */
  onPlane(x: number, y: number): { x: number; y: number } {
    const near = this.place(x, y, 0);
    const eye = this.fromEye([0, 0, EYE]);
    const dz = eye[2] - near[2];
    const k = Math.abs(dz) < 1e-4 ? 0 : eye[2] / dz;
    return { x: eye[0] + (near[0] - eye[0]) * k, y: eye[1] + (near[1] - eye[1]) * k };
  }
}

export const minus = (a: V3, b: V3): [number, number, number] => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
/** a + b * k */
export const along = (a: V3, b: V3, k: number): [number, number, number] => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
export const times = (a: V3, k: number): [number, number, number] => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const long = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): [number, number, number] => times(a, 1 / Math.max(1e-6, long(a)));
export const cross = (a: V3, b: V3): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
