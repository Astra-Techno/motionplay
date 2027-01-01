/**
 * What the camera makes of this player, put together from readings that come anyway: how much of them
 * it sees, how they stand in the picture, how far they can move, the light and the connection.
 * Every part has a value, a level and at most one thing to do about it. Nobody waits for any of it.
 *
 * It knows the picture only. It never says how many metres away somebody is, nor that the room around
 * them is free. Pure; time comes from the readings.
 */
import { NO_RANGE, type ComfortRange } from './comfort';
import type { KeptPose } from './standStill';
import { BODY_JOINTS, type BodyJoint, type BodyPicture, type BodyState } from './types';

export type CalibrationLevel = 'ok' | 'warn' | 'bad';
/** The one thing to do; `ready` when there is nothing. */
export type CalibrationAdvice =
  'back' | 'closer' | 'centre' | 'hands' | 'light' | 'connection' | 'ready';

export const CALIBRATION_ITEMS = [
  'body',
  'position',
  'framing',
  'height',
  'light',
  'connection',
  'confidence',
  'arms',
  'area',
  'range',
  'posture',
] as const;
export type CalibrationItemName = (typeof CALIBRATION_ITEMS)[number];

export interface CalibrationItem {
  /** Null: not known, or not measurable with this camera. That alone is never a fault. */
  readonly value: number | null;
  readonly level: CalibrationLevel;
  readonly advice: CalibrationAdvice | null;
}

export const BODY_PARTS = ['head', 'torso', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export type PostureChoice = 'auto' | 'standing' | 'seated';

export interface CalibrationReport {
  /**
   * - `body`: share of the 13 joints that are seen (a seated player's knees and feet don't count)
   * - `position`: middle of the shoulders across the picture, 0..1
   * - `framing`: the smallest free strip around the body, as a share of the picture; below 0 is cut off
   * - `height`: nose to ankles as a share of the picture's height
   * - `light`: 0..1, where this page sees the picture
   * - `connection`: readings a second
   * - `confidence`: 0..1, over about a second
   * - `arms`: shoulder to wrist, in torso lengths
   * - `area`: the player's own steps to the nearer edge of what the camera sees; not of the room
   * - `range`: how far they move to the side with ease, in torso lengths
   * - `posture`: hips to knees in torso lengths; below a half somebody sits
   */
  readonly items: Readonly<Record<CalibrationItemName, CalibrationItem>>;
  /** One instruction at a time, the most useful first. */
  readonly advice: CalibrationAdvice;
  /** The player is measured, and nothing keeps the game from seeing them. */
  readonly ready: boolean;
  readonly seated: boolean;
  /** 0..1 per part, for the outline that fills as they are seen. */
  readonly parts: Readonly<Record<BodyPart, number>>;
  readonly comfort: ComfortRange;
  /** 0..1 of the short measurement; 1 once it is done. */
  readonly progress: number;
}

/** What the camera and its connection tell; everything may be missing. */
export interface CameraConditions {
  /** How bright the picture is, 0..1. */
  readonly light?: number | null;
  /** The app's own word for a dark room. */
  readonly dark?: boolean;
  readonly readingsPerSecond?: number | null;
  readonly roundTripMs?: number | null;
  readonly jitterMs?: number | null;
  readonly readingAgeMs?: number | null;
  /** The camera is a phone somewhere else: then a weak connection is something to act on. */
  readonly remote?: boolean;
}

/** For the same player's next game: nothing of this tells who they are. In memory only. */
export interface PlayerCalibration {
  /** The made-up id from `PlayerIdentity`. */
  readonly playerId: string;
  readonly pose: KeptPose | null;
  readonly range: ComfortRange;
  readonly seated: boolean;
  readonly arms: number | null;
}

const PART_JOINTS: Readonly<Record<BodyPart, readonly BodyJoint[]>> = {
  head: ['nose'],
  torso: ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'],
  leftArm: ['leftElbow', 'leftWrist'],
  rightArm: ['rightElbow', 'rightWrist'],
  leftLeg: ['leftKnee', 'leftAnkle'],
  rightLeg: ['rightKnee', 'rightAnkle'],
};

const seenFrom = 0.5;
const confidenceTauMs = 600;
/** Legs are judged over this long: a squat is short, sitting is not. */
const postureMs = 2000;
const seatedKnee = 0.5;
const standingKnee = 0.62;
const armSamples = 30;
/** Somebody's step to the side is about as long as their torso. */
const stepLength = 1;
const darkLight = 0.1;
const dimLight = 0.2;
const weakHz = 5;
const slowHz = 10;
const weakTripMs = 250;
const slowTripMs = 120;

const item = (
  value: number | null,
  level: CalibrationLevel = 'ok',
  advice: CalibrationAdvice | null = null,
): CalibrationItem => ({ value, level, advice });

const middle = (values: readonly number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

export class CalibrationReader {
  private state: BodyState | null = null;
  private confidence: number | null = null;
  private lastT = -Infinity;
  private knees: { readonly t: number; readonly drop: number }[] = [];
  private sits = false;
  private arms: number[] = [];
  private posture: PostureChoice = 'auto';

  /** `middle`: where across the picture this player belongs; two players have a half each. */
  constructor(private readonly middle = 0.5) {}

  /** Another player: everything is learned again. */
  clear(): void {
    this.state = null;
    this.confidence = null;
    this.lastT = -Infinity;
    this.knees = [];
    this.sits = false;
    this.arms = [];
  }

  choosePosture(posture: PostureChoice): void {
    this.posture = posture;
  }
  get seated(): boolean {
    return this.posture === 'auto' ? this.sits : this.posture === 'seated';
  }
  get armLength(): number | null {
    return this.arms.length ? middle(this.arms) : null;
  }
  restore(before: Pick<PlayerCalibration, 'seated' | 'arms'>): void {
    this.sits = before.seated;
    this.arms = before.arms === null ? [] : [before.arms];
  }

  note(s: BodyState): void {
    this.state = s;
    const t = s.timestampMs;
    if (!s.picture || !(t > this.lastT)) return;
    const dt = Math.min(500, t - this.lastT);
    this.lastT = t;
    if (s.confidence !== undefined) {
      const k = this.confidence === null ? 1 : 1 - Math.exp(-dt / confidenceTauMs);
      this.confidence = (this.confidence ?? 0) + (s.confidence - (this.confidence ?? 0)) * k;
    }
    this.readLimbs(s.picture, s.placement?.aspect ?? 1, t);
  }

  private readLimbs(p: BodyPicture, aspect: number, t: number): void {
    const at = (j: BodyJoint) => (p[j].sure >= seenFrom ? { x: p[j].x * aspect, y: p[j].y } : null);
    const [ls, rs, lh, rh] = [
      at('leftShoulder'),
      at('rightShoulder'),
      at('leftHip'),
      at('rightHip'),
    ];
    if (!ls || !rs || !lh || !rh) return;
    const hipY = (lh.y + rh.y) / 2;
    const torso = Math.hypot((ls.x + rs.x - lh.x - rh.x) / 2, (ls.y + rs.y) / 2 - hipY);
    if (!(torso > 0)) return;
    const far = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y);
    for (const side of ['left', 'right'] as const) {
      const [elbow, wrist] = [at(`${side}Elbow`), at(`${side}Wrist`)];
      if (!elbow || !wrist) continue;
      const length = (far(side === 'left' ? ls : rs, elbow) + far(elbow, wrist)) / torso;
      // An arm that points at the camera looks short: only long ones say how long it is.
      if (length > 0.8 * (this.armLength ?? 0)) this.arms.push(length);
      if (this.arms.length > armSamples) this.arms.shift();
    }
    const [lk, rk] = [at('leftKnee'), at('rightKnee')];
    if (!lk || !rk) return;
    // Somebody who squats in play is not sitting. Who sits down is measured again, and then known.
    if (this.state?.hint === 'ok' && (this.state.ducking || this.state.drop > 0.25)) {
      this.knees = [];
      return;
    }
    // Measured straight down: seated thighs point at the camera.
    this.knees.push({ t, drop: ((lk.y + rk.y) / 2 - hipY) / torso });
    while (this.knees.length > 1 && t - this.knees[1]!.t >= postureMs) this.knees.shift();
    // While somebody is found and measured they stand or sit still: that is quick to tell.
    const first = this.knees.length >= 3 && this.state?.hint !== 'ok';
    if (!first && t - this.knees[0]!.t < postureMs * 0.8) return;
    const drop = middle(this.knees.map((k) => k.drop));
    if (drop < seatedKnee) this.sits = true;
    else if (drop > standingKnee) this.sits = false;
  }

  report(conditions: CameraConditions = {}, comfort: ComfortRange = NO_RANGE): CalibrationReport {
    const s = this.state;
    const p = s?.picture ?? null;
    const place = s?.placement ?? null;
    const { seated } = this;
    const hint = s?.hint ?? 'no_body';
    const measured = hint === 'ok';
    const sure = (j: BodyJoint) => p?.[j].sure ?? 0;
    const inside = (j: BodyJoint) =>
      sure(j) >= seenFrom && p![j].x >= 0 && p![j].x <= 1 && p![j].y >= 0 && p![j].y <= 1;
    const wanted = BODY_JOINTS.filter((j) => !seated || !/Knee|Ankle/.test(j));
    const bodyShare = wanted.filter(inside).length / wanted.length;
    const core = PART_JOINTS.torso.every(inside);

    const items: Record<CalibrationItemName, CalibrationItem> = {
      body: !p
        ? item(0, 'bad', 'centre')
        : !core && !measured
          ? item(bodyShare, 'bad', 'back')
          : item(bodyShare, bodyShare < 0.99 ? 'warn' : 'ok', bodyShare < 0.99 ? 'back' : null),
      position: this.position(place?.x ?? null, hint === 'move_to_middle'),
      framing: item(null),
      height: item(null),
      light: this.light(conditions, measured),
      connection: this.connection(conditions),
      confidence:
        this.confidence === null
          ? item(null)
          : item(this.confidence, this.confidence < 0.5 ? 'warn' : 'ok'),
      arms: item(this.armLength),
      area: item(null),
      range: item(comfort.side),
      posture: item(this.knees.length ? middle(this.knees.map((k) => k.drop)) : null),
    };
    if (p && !(inside('leftWrist') || inside('rightWrist')) && core)
      items.arms = item(this.armLength, 'warn', 'hands');
    if (place) {
      const least = Math.min(place.roomLeft, place.roomRight, place.roomTop, place.roomBottom);
      const sideways = Math.min(place.roomLeft, place.roomRight) === least;
      items.framing = item(
        least,
        least < 0 ? (measured ? 'warn' : 'bad') : least < 0.03 ? 'warn' : 'ok',
        least < 0.03 ? (sideways && !this.fillsPicture() ? 'centre' : 'back') : null,
      );
      const unit = place.unit ?? this.unitInPicture();
      if (unit) {
        const steps = Math.max(0, Math.min(place.roomLeft, place.roomRight) / unit / stepLength);
        const off = Math.abs(place.x - this.middle) > 0.12;
        const narrow = !seated && steps < 1;
        items.area = item(steps, narrow ? 'warn' : 'ok', narrow ? (off ? 'centre' : 'back') : null);
      }
    }
    if (p && inside('nose') && inside('leftAnkle') && inside('rightAnkle')) {
      const height = (p.leftAnkle.y + p.rightAnkle.y) / 2 - p.nose.y;
      const small = height < 0.3;
      items.height = item(height, small ? 'warn' : 'ok', small ? 'closer' : null);
    }
    // What the tracking itself asks for comes before everything that is only better.
    if (hint === 'step_back') items.framing = item(items.framing.value, 'bad', 'back');
    if (hint === 'come_closer') items.height = item(items.height.value, 'bad', 'closer');

    const first = (level: CalibrationLevel) =>
      CALIBRATION_ITEMS.map((k) => items[k]).find((i) => i.level === level && i.advice)?.advice;
    const bad = first('bad');
    const ready = measured && !CALIBRATION_ITEMS.some((k) => items[k].level === 'bad');
    return {
      items,
      // While they are measured a raised hand counts already, so that is the thing to do.
      advice: bad ?? (ready ? 'ready' : 'hands'),
      ready,
      seated,
      parts: Object.fromEntries(
        BODY_PARTS.map((part) => {
          const joints = PART_JOINTS[part];
          return [part, joints.reduce((sum, j) => sum + (inside(j) ? 1 : 0), 0) / joints.length];
        }),
      ) as Record<BodyPart, number>,
      comfort,
      progress: measured ? 1 : hint === 'stand_still' ? (s?.readyProgress ?? 0) : 0,
    };
  }

  private position(x: number | null, asked: boolean): CalibrationItem {
    if (asked) return item(x, 'bad', 'centre');
    if (x === null) return item(null);
    const off = Math.abs(x - this.middle) > 0.25;
    return item(x, off ? 'warn' : 'ok', off ? 'centre' : null);
  }

  private light(c: CameraConditions, measured: boolean): CalibrationItem {
    const value = c.light ?? null;
    const dark = c.dark === true || (value !== null && value < darkLight);
    if (!dark)
      return value !== null && value < dimLight ? item(value, 'warn', 'light') : item(value);
    // A dark picture in which the player is found well enough is no trouble.
    const fine = measured && (this.confidence ?? 0) >= 0.6;
    return item(value, fine ? 'warn' : 'bad', 'light');
  }

  private connection(c: CameraConditions): CalibrationItem {
    const hz = c.readingsPerSecond ?? null;
    const advice = c.remote ? 'connection' : null;
    const silent = c.readingAgeMs !== undefined && c.readingAgeMs !== null && c.readingAgeMs > 1500;
    const trip = c.roundTripMs ?? 0;
    if ((hz !== null && hz > 0 && hz < weakHz) || (silent && hz !== null) || trip > weakTripMs)
      return item(hz, advice ? 'bad' : 'warn', advice);
    if ((hz !== null && hz > 0 && hz < slowHz) || trip > slowTripMs || (c.jitterMs ?? 0) > 60)
      return item(hz, 'warn', advice);
    return item(hz);
  }

  /** Torso length as a share of the picture's width, before the pose is measured. */
  private unitInPicture(): number | null {
    const p = this.state?.picture;
    const aspect = this.state?.placement?.aspect;
    if (!p || !aspect) return null;
    const torso = (p.leftHip.y + p.rightHip.y - p.leftShoulder.y - p.rightShoulder.y) / 2;
    return torso > 0 ? torso / aspect : null;
  }
  /** So near that a step aside would not bring the other side into the picture. */
  private fillsPicture(): boolean {
    const p = this.state?.picture;
    return !!p && Math.abs(p.leftShoulder.x - p.rightShoulder.x) > 0.45;
  }
}
