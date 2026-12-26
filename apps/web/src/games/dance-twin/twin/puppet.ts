/**
 * Turns the player's joints into the turns of the twin's bones. The twin has a big head and short
 * arms, so its limbs point where the player's do and its hands stay outside its head and body; its
 * feet stay on the floor. Only maths: no scene, so it can move any copy of the twin, on a stage or
 * over a camera picture.
 */
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { BodySkeleton } from '@mp/game-kit';
import type { ModelBone } from './model';

export interface PuppetFrame {
  /** Seconds since the last frame. */
  readonly dt: number;
  /** The pose to copy, already the twin's own left and right; null keeps the last one. */
  readonly pose: BodySkeleton | null;
  /** How far off the floor the player is, in metres of theirs. */
  readonly jump?: number;
  /** How deep they squat (0 to 1), used while their legs are out of the picture. */
  readonly squat?: number;
  /** Where the twin stands and faces, for the swing of its hair. */
  readonly x?: number;
  readonly turn?: number;
}
type Side = 'left' | 'right';
type P3 = { readonly x: number; readonly y: number; readonly z: number };
const sides = ['left', 'right'] as const;
const short = { left: 'l', right: 'r' } as const;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const still = Quaternion.Identity();

/** The head with its hair and headphones, and the trunk in its jumper: half sizes. */
const headSize = new Vector3(0.222, 0.2, 0.198);
const headUp = 0.196;
const trunkSize = { x: 0.142, z: 0.122 };
/** Room for the hand and the sleeve around the bones. */
const handRoom = 0.03;

interface Arm {
  readonly shoulder: Vector3;
  readonly rest: Vector3;
  readonly upper: number;
  readonly fore: number;
  /** Goals and what is drawn, in the chest's space. */
  readonly upperGoal: Vector3;
  readonly foreGoal: Vector3;
  readonly upperNow: Vector3;
  readonly foreNow: Vector3;
  readonly flop: Vector3;
  palm: number;
}
interface Leg {
  readonly thigh: Vector3;
  readonly shin: Vector3;
}
/** A lock of hair as a weight on a soft spring. */
interface Swing {
  readonly bone: string;
  readonly from: Vector3;
  readonly rest: Vector3;
  readonly tip: Vector3;
  readonly speed: Vector3;
  started: boolean;
}

export class Puppet {
  /** Every bone's own turn. */
  readonly turns: ReadonlyMap<string, Quaternion>;
  /** Where the hips are. */
  readonly hips: Vector3;
  /** How much the twin moves, 0 to 1. */
  energy = 0;

  private readonly t: Record<string, Quaternion> = {};
  private readonly place: Record<string, Vector3> = {};
  private readonly arms: Record<Side, Arm>;
  private readonly legs: Record<Side, Leg> = {
    left: { thigh: new Vector3(0, -1, 0), shin: new Vector3(0, -1, 0) },
    right: { thigh: new Vector3(0, -1, 0), shin: new Vector3(0, -1, 0) },
  };
  private readonly size: {
    thigh: number;
    shin: number;
    foot: number;
    hipDrop: number;
    hipOut: number;
  };
  private readonly swings: Swing[];
  private readonly pelvisQ = new Quaternion();
  private readonly chestQ = new Quaternion();
  private readonly headQ = new Quaternion();
  private readonly headTurn = new Vector3();
  private lift = 0;
  private faceYaw = 0;
  private facePitch = 0;
  private faceKnown = false;
  private readonly lastHand = { left: new Vector3(), right: new Vector3() };

  constructor(bones: readonly ModelBone[]) {
    for (const b of bones) {
      this.t[b.name] = Quaternion.Identity();
      this.place[b.name] = new Vector3(...b.at);
    }
    this.turns = new Map(Object.entries(this.t));
    const at = (n: string) => {
      const v = this.place[n];
      if (!v) throw new Error('the twin has no bone ' + n);
      return v;
    };
    const arm = (side: Side): Arm => {
      const n = short[side];
      const upper = at('fore_' + n).subtract(at('upper_' + n));
      const fore = at('hand_' + n).subtract(at('fore_' + n));
      const rest = upper.normalizeToNew();
      return {
        shoulder: at('upper_' + n).subtract(at('chest')),
        rest,
        upper: upper.length(),
        fore: fore.length(),
        upperGoal: rest.clone(),
        foreGoal: rest.clone(),
        upperNow: rest.clone(),
        foreNow: rest.clone(),
        flop: new Vector3(),
        palm: 0,
      };
    };
    this.arms = { left: arm('left'), right: arm('right') };
    this.size = {
      thigh: at('thigh_r').y - at('shin_r').y,
      shin: at('shin_r').y - at('foot_r').y,
      foot: at('foot_r').y,
      hipDrop: at('pelvis').y - at('thigh_r').y,
      hipOut: at('thigh_r').x,
    };
    this.hips = at('pelvis').clone();
    const swing = (bone: string, rest: Vector3): Swing => ({
      bone,
      from: at(bone).subtract(at('head')),
      rest: rest.normalize().scale(0.2),
      tip: new Vector3(),
      speed: new Vector3(),
      started: false,
    });
    this.swings = [
      swing('hair_r', new Vector3(0.25, -1, -0.1)),
      swing('hair_l', new Vector3(-0.25, -1, -0.1)),
      swing('hair_b', new Vector3(0, -1, -0.25)),
    ];
  }

  update(f: PuppetFrame): void {
    const dt = Math.min(0.1, Math.max(0, f.dt));
    const s = f.pose;
    if (s && s.joints.leftShoulder.visible && s.joints.rightShoulder.visible) this.copy(s, f, dt);
    this.swingHair(f, dt);
  }

  // ------------------------------------------------------------------ copying
  private copy(s: BodySkeleton, f: PuppetFrame, dt: number): void {
    const j = s.joints;
    const soft = 1 - Math.exp(-dt * 20);
    const quick = 1 - Math.exp(-dt * 30);
    const { pelvisQ, chestQ } = this;
    // Hips: turn, and a little tilt.
    between(j.leftHip, j.rightHip, a, 0.7);
    a.y *= 0.55;
    if (basis(a, Vector3.UpReadOnly, q1))
      Quaternion.SlerpToRef(this.t.pelvis!, q1, soft, this.t.pelvis!);
    pelvisQ.copyFrom(this.t.pelvis!);
    // Trunk: from the hips to the shoulders. The back bends half at the waist, half at the chest.
    between(j.leftShoulder, j.rightShoulder, a, 0.8);
    b.set(
      (j.leftShoulder.x + j.rightShoulder.x) / 2,
      (j.leftShoulder.y + j.rightShoulder.y) / 2,
      ((j.leftShoulder.z + j.rightShoulder.z) / 2) * 0.85,
    );
    if (b.lengthSquared() > 1e-4 && basis(a, b, q1)) {
      Quaternion.InverseToRef(pelvisQ, q2);
      q2.multiplyToRef(q1, q1);
      Quaternion.SlerpToRef(chestQ, q1, soft, chestQ); // here still relative to the hips
      Quaternion.SlerpToRef(still, chestQ, 0.5, this.t.spine!);
      Quaternion.InverseToRef(this.t.spine!, q2);
      q2.multiplyToRef(chestQ, this.t.chest!);
    }
    pelvisQ.multiplyToRef(this.t.spine!, this.trunkQ);
    this.trunkQ.multiplyToRef(this.t.chest!, this.trunkQ);
    this.turnHead(s, soft, dt);
    let moved = 0;
    for (const side of sides) {
      this.moveArm(side, s, quick);
      const hand = this.arms[side];
      c.copyFrom(hand.upperNow).scaleInPlace(hand.upper);
      hand.foreNow.scaleAndAddToRef(hand.fore, c);
      moved += Vector3.Distance(c, this.lastHand[side]);
      this.lastHand[side].copyFrom(c);
      this.moveHand(side, dt);
    }
    this.moveLegs(s, f, quick);
    if (dt > 0) this.energy += (clamp(moved / dt / 1.6) - this.energy) * (1 - Math.exp(-dt * 4));
  }
  private readonly trunkQ = new Quaternion();

  /** Where the face points, compared with how they usually look at the screen. */
  private turnHead(s: BodySkeleton, soft: number, dt: number): void {
    const j = s.joints;
    let yaw = 0,
      pitch = 0;
    if (s.face) {
      const y = Math.atan2(s.face.x, Math.max(0.05, s.face.z));
      const p = -Math.asin(clamp(s.face.y, -1, 1));
      const k = this.faceKnown ? 1 - Math.exp(-dt / 6) : 1;
      this.faceYaw += (y - this.faceYaw) * k;
      this.facePitch += (p - this.facePitch) * k;
      this.faceKnown = true;
      yaw = clamp(y - this.faceYaw, -1, 1);
      pitch = clamp(p - this.facePitch, -0.45, 0.45);
    }
    // Tilted to a side: the nose leaves the middle between the shoulders, more than a turn does.
    const aside = j.nose.x - (j.leftShoulder.x + j.rightShoulder.x) / 2 - 0.09 * Math.sin(yaw);
    const lean = j.nose.visible ? Math.atan2(-aside, 0.2) : 0;
    const { headTurn } = this;
    headTurn.x += (yaw - headTurn.x) * soft;
    headTurn.y += (pitch - headTurn.y) * soft;
    headTurn.z += (clamp(lean * 0.8, -0.4, 0.4) - headTurn.z) * soft * 0.6;
    Quaternion.RotationYawPitchRollToRef(headTurn.x, headTurn.y, headTurn.z, this.headQ);
    // It keeps upright, except for a part of the trunk's lean.
    Quaternion.SlerpToRef(this.headQ, this.trunkQ, 0.2, this.headQ);
    Quaternion.InverseToRef(this.trunkQ, q2);
    q2.multiplyToRef(this.headQ, this.t.head!);
  }

  private moveArm(side: Side, s: BodySkeleton, quick: number): void {
    const arm = this.arms[side];
    const sign = side === 'right' ? 1 : -1;
    const shoulder = s.joints[`${side}Shoulder`],
      elbow = s.joints[`${side}Elbow`],
      wrist = s.joints[`${side}Wrist`];
    // A hand out of the picture goes on where the arm points; an arm out of it hangs loosely.
    if (elbow.visible || wrist.visible) {
      between(shoulder, elbow, a);
      between(elbow, wrist, b);
      Quaternion.InverseToRef(this.trunkQ, q2);
      a.rotateByQuaternionToRef(q2, a);
      b.rotateByQuaternionToRef(q2, b);
    } else {
      a.set(sign * 0.3, -1, 0.05);
      b.set(sign * 0.12, -1, 0.3);
    }
    if (a.lengthSquared() > 1e-4 && b.lengthSquared() > 1e-4) {
      arm.upperGoal.copyFrom(a.normalize());
      arm.foreGoal.copyFrom(b.normalize());
      this.clear(arm);
    }
    towards(arm.upperNow, arm.upperGoal, quick);
    towards(arm.foreNow, arm.foreGoal, quick);
    const n = short[side];
    const upper = this.t['upper_' + n]!,
      fore = this.t['fore_' + n]!;
    Quaternion.FromUnitVectorsToRef(arm.rest, arm.upperNow, upper);
    Quaternion.SlerpToRef(still, upper, 0.5, this.t['upper~' + n]!);
    Quaternion.InverseToRef(upper, q2);
    arm.foreNow.rotateByQuaternionToRef(q2, a);
    Quaternion.FromUnitVectorsToRef(arm.rest, a, fore);
    Quaternion.SlerpToRef(still, fore, 0.5, this.t['fore~' + n]!);
  }

  /** Hands on hips, on the face or behind the head stay on the outside of the twin. */
  private clear(arm: Arm): void {
    const { shoulder, upperGoal: u, foreGoal: g, upper, fore } = arm;
    const reach = fore + 0.035;
    for (let turn = 0; turn < 2; turn++) {
      u.scaleToRef(upper, elbowAt).addInPlace(shoulder);
      g.scaleToRef(reach, handAt).addInPlace(elbowAt);
      const hit = this.push(handAt, handRoom);
      const bump = this.push(elbowAt, 0.02);
      if (!hit && !bump) return;
      // The elbow keeps to its side; both parts keep their length.
      handAt.subtractToRef(shoulder, axis);
      const far = clamp(axis.length(), Math.abs(upper - reach) + 0.01, upper + reach - 0.002);
      if (axis.lengthSquared() < 1e-6) return;
      axis.normalize();
      const along = (upper * upper - reach * reach + far * far) / (2 * far);
      const out = Math.sqrt(Math.max(0, upper * upper - along * along));
      elbowAt.subtractToRef(shoulder, pole);
      pole.subtractInPlace(axis.scaleToRef(Vector3.Dot(pole, axis), d));
      if (pole.lengthSquared() < 1e-6) pole.set(Math.sign(shoulder.x), -0.5, -0.3);
      pole.normalize();
      axis.scaleToRef(along, elbowAt);
      pole.scaleAndAddToRef(out, elbowAt);
      axis.scaleToRef(far, handAt);
      u.copyFrom(elbowAt).normalize();
      handAt.subtractToRef(elbowAt, g);
      g.normalize();
    }
  }
  /** Moves a point (chest space) out of the head and the trunk; true if it was inside. */
  private push(p: Vector3, room: number): boolean {
    let inside = false;
    headMid.set(0, headUp, 0.004);
    headMid.rotateByQuaternionToRef(this.t.head!, headMid);
    headMid.addInPlace(this.place.head!).subtractInPlace(this.place.chest!);
    d.set(
      (p.x - headMid.x) / (headSize.x + room),
      (p.y - headMid.y) / (headSize.y + room),
      (p.z - headMid.z) / (headSize.z + room),
    );
    const k = d.length();
    if (k < 1) {
      inside = true;
      // In front of the face a hand stays in front.
      if (d.z > 0) d.z = Math.max(d.z, 0.25);
      if (d.lengthSquared() < 1e-6) d.set(0, 0, 1);
      d.normalize();
      p.set(
        headMid.x + d.x * (headSize.x + room),
        headMid.y + d.y * (headSize.y + room),
        headMid.z + d.z * (headSize.z + room),
      );
    }
    if (p.y < 0.13 && p.y > -0.28) {
      const x = p.x / (trunkSize.x + room),
        z = p.z / (trunkSize.z + room);
      const r = Math.hypot(x, z);
      if (r < 1) {
        inside = true;
        const [ux, uz] = r < 1e-3 ? [0, 1] : [x / r, z / r];
        p.x = ux * (trunkSize.x + room);
        p.z = uz * (trunkSize.z + room);
      }
    }
    return inside;
  }

  /** Raised hands show their palms to the front; loose wrists follow a little late. */
  private moveHand(side: Side, dt: number): void {
    const arm = this.arms[side];
    const n = short[side],
      sign = side === 'right' ? 1 : -1;
    if (dt <= 0) return;
    const soft = 1 - Math.exp(-dt * 10);
    arm.palm += (0.55 + 0.45 * smooth((arm.foreNow.y + 0.35) / 0.9) - arm.palm) * soft;
    // The wrist trails the way the forearm goes.
    arm.foreGoal.subtractToRef(arm.foreNow, a);
    a.scaleInPlace(-1.6);
    towardsSoft(arm.flop, a, 1 - Math.exp(-dt * 14));
    Quaternion.InverseToRef(this.t['upper_' + n]!, q2);
    arm.flop.rotateByQuaternionToRef(q2, b);
    Quaternion.InverseToRef(this.t['fore_' + n]!, q2);
    b.rotateByQuaternionToRef(q2, b);
    b.scaleInPlace(0.8).addInPlace(arm.rest).normalize();
    Quaternion.FromUnitVectorsToRef(arm.rest, b, q1);
    Quaternion.RotationAxisToRef(arm.rest, sign * arm.palm * 1.45, q2);
    q1.multiplyToRef(q2, this.t['hand_' + n]!);
  }

  private moveLegs(s: BodySkeleton, f: PuppetFrame, quick: number): void {
    const j = s.joints;
    const { size, pelvisQ } = this;
    const bent = clamp(f.squat ?? 0);
    let reach = 0;
    for (const side of sides) {
      const sign = side === 'left' ? -1 : 1;
      const { thigh, shin } = this.legs[side];
      const hip = j[`${side}Hip`],
        knee = j[`${side}Knee`],
        ankle = j[`${side}Ankle`];
      if (knee.visible) between(hip, knee, a, 0.8).normalize();
      else
        a.set(sign * (0.06 + 0.2 * bent), -Math.cos(1.1 * bent), Math.sin(1.1 * bent)).normalize();
      if (knee.visible && ankle.visible) between(knee, ankle, b, 0.6).normalize();
      else b.set(sign * 0.03, -Math.cos(0.7 * bent), -Math.sin(0.7 * bent)).normalize();
      // Straight legs look a little bent to the camera: small bends are smoothed away.
      const bend = Math.acos(clamp(Vector3.Dot(a, b), -1, 1));
      const straight = 1 - smooth((bend - 0.15) / 0.3);
      c.copyFrom(a).addInPlace(b).normalize();
      Vector3.LerpToRef(a, c, straight, a);
      Vector3.LerpToRef(b, c, straight, b);
      // The roomy joggers need a little more space between them than the player's legs.
      a.x += sign * 0.05;
      towards(thigh, a.normalize(), quick);
      towards(shin, b.normalize(), quick);
    }
    this.spread();
    for (const side of sides) {
      const { thigh, shin } = this.legs[side];
      reach = Math.max(reach, -thigh.y * size.thigh - shin.y * size.shin);
    }
    for (const side of sides) {
      const n = short[side],
        { thigh, shin } = this.legs[side];
      const hipQ = this.t['thigh_' + n]!,
        kneeQ = this.t['shin_' + n]!;
      Quaternion.InverseToRef(pelvisQ, q2);
      thigh.rotateByQuaternionToRef(q2, a);
      Quaternion.FromUnitVectorsToRef(down, a, hipQ);
      Quaternion.SlerpToRef(still, hipQ, 0.5, this.t['thigh~' + n]!);
      pelvisQ.multiplyToRef(hipQ, q1);
      Quaternion.InverseToRef(q1, q2);
      shin.rotateByQuaternionToRef(q2, a);
      Quaternion.FromUnitVectorsToRef(down, a, kneeQ);
      Quaternion.SlerpToRef(still, kneeQ, 0.5, this.t['shin~' + n]!);
      // The foot on the floor lies flat, its toes a little outwards; a lifted one hangs.
      const lifted = smooth((reach + thigh.y * size.thigh + shin.y * size.shin - 0.02) / 0.09);
      q1.multiplyToRef(kneeQ, q1);
      Quaternion.InverseToRef(q1, q2);
      Quaternion.RotationYawPitchRollToRef(side === 'left' ? -0.22 : 0.22, 0, 0, q1);
      pelvisQ.multiplyToRef(q1, q1);
      q2.multiplyToRef(q1, q1);
      Quaternion.SlerpToRef(q1, still, lifted * 0.65, this.t['foot_' + n]!);
    }
    const jump = Math.max(0, f.jump ?? 0) * 0.6;
    this.lift += (jump - this.lift) * quick;
    this.hips.set(0, reach + size.foot + size.hipDrop + this.lift, 0);
  }

  /** Roomy joggers and big shoes: feet beside each other stay a shoe apart, legs never cross. */
  private spread(): void {
    const { left, right } = this.legs;
    const { size } = this;
    const foot = (l: Leg, key: 'x' | 'z') => l.thigh[key] * size.thigh + l.shin[key] * size.shin;
    const apart = 2 * size.hipOut + foot(right, 'x') - foot(left, 'x');
    // One foot well in front of the other may cross.
    const free = smooth((Math.abs(foot(right, 'z') - foot(left, 'z')) - 0.1) / 0.1);
    const missing = Math.max(0, 0.125 - apart) * (1 - 0.6 * free);
    if (missing === 0) return;
    const push = missing / 2 / (size.thigh + size.shin);
    for (const [l, sign] of [
      [left, -1],
      [right, 1],
    ] as const) {
      l.thigh.x += sign * push;
      l.shin.x += sign * push;
      l.thigh.normalize();
      l.shin.normalize();
    }
  }

  // ------------------------------------------------------------------ hair
  private swingHair(f: PuppetFrame, dt: number): void {
    // The head in the room: hips, trunk and neck, then the twin's own place and turn.
    Quaternion.RotationYawPitchRollToRef(f.turn ?? 0, 0, 0, q1);
    q1.multiplyToRef(this.trunkQ, q2);
    q2.multiplyToRef(this.t.head!, headWorld);
    this.place.head!.subtractToRef(this.place.pelvis!, a);
    a.rotateByQuaternionToRef(q2, a);
    this.hips.rotateByQuaternionToRef(q1, b);
    a.addInPlace(b);
    a.x += f.x ?? 0;
    Quaternion.InverseToRef(headWorld, headBack);
    const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
    const h = dt / steps;
    for (const s of this.swings) {
      s.from.rotateByQuaternionToRef(headWorld, b);
      b.addInPlace(a);
      // Half held by the head, half hanging down.
      s.rest.rotateByQuaternionToRef(headWorld, c);
      c.scaleInPlace(0.62);
      c.y -= 0.38 * 0.2;
      c.addInPlace(b);
      if (!s.started || Vector3.DistanceSquared(s.tip, c) > 0.25) {
        s.started = true;
        s.tip.copyFrom(c);
        s.speed.setAll(0);
      }
      for (let i = 0; i < steps; i++) {
        c.subtractToRef(s.tip, d);
        d.scaleInPlace(130 * h);
        s.speed.scaleInPlace(Math.exp(-8 * h)).addInPlace(d);
        s.speed.scaleAndAddToRef(h, s.tip);
      }
      s.tip.subtractToRef(b, d);
      d.rotateByQuaternionToRef(headBack, d);
      // Not through the face or the shoulders.
      d.y = Math.min(d.y, -0.05);
      d.normalize();
      s.rest.normalizeToRef(c);
      const most = 0.55;
      const angle = Math.acos(clamp(Vector3.Dot(c, d), -1, 1));
      if (angle > most) Vector3.LerpToRef(c, d, most / angle, d);
      Quaternion.FromUnitVectorsToRef(c, d.normalize(), this.t[s.bone]!);
    }
  }
}

const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  d = new Vector3();
const axis = new Vector3(),
  pole = new Vector3(),
  elbowAt = new Vector3(),
  handAt = new Vector3(),
  headMid = new Vector3();
const q1 = new Quaternion(),
  q2 = new Quaternion(),
  headWorld = new Quaternion(),
  headBack = new Quaternion();
const down = new Vector3(0, -1, 0);
const axisX = new Vector3(),
  axisY = new Vector3(),
  axisZ = new Vector3();

/** Direction from one joint to another; depth is calmed a little, it is only an estimate. */
const between = (from: P3, to: P3, out: Vector3, depth = 0.85) =>
  out.set(to.x - from.x, to.y - from.y, (to.z - from.z) * depth);

/** A turn from two directions: `right` is kept as far as `up` allows. False if they say nothing. */
function basis(right: Vector3, up: Vector3, out: Quaternion): boolean {
  axisY.copyFrom(up).normalize();
  Vector3.CrossToRef(right, axisY, axisZ);
  if (axisZ.lengthSquared() < 1e-6) return false;
  axisZ.normalize();
  Vector3.CrossToRef(axisY, axisZ, axisX);
  Quaternion.RotationQuaternionFromAxisToRef(axisX, axisY, axisZ, out);
  out.normalize();
  return true;
}
/** Turns a direction towards another one. */
function towards(now: Vector3, goal: Vector3, k: number): void {
  // Straight opposite: go round by the front.
  if (Vector3.Dot(now, goal) < -0.95) now.z += 0.3;
  Vector3.LerpToRef(now, goal, k, now);
  if (now.lengthSquared() < 1e-6) now.copyFrom(goal);
  now.normalize();
}
const towardsSoft = (now: Vector3, goal: Vector3, k: number) =>
  Vector3.LerpToRef(now, goal, k, now);
