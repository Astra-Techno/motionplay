/**
 * How one body is compared with another, for `PlayerLock` and `MultiPlayerLock` alike, so both use
 * the same limits. Pure: where the shoulders are, how large the torso is, which way the person is
 * moving, the coarse shirt colour and the body's proportions. No face, no picture.
 *
 * Positions are in the picture's own units (x scaled by the aspect, so across and down measure the
 * same). Costs and gates are in the person's own torso lengths, so near and far people work alike.
 */
import type { TimestampMs } from '../types';
import { appearanceDistance, type BodyAppearance } from './appearance';
import { defaultBodyConfig } from './config';
import { BODY, type BodyDetection } from './types';

export interface PersonLimits {
  /** Joints below this visibility are not used. */
  readonly minVisibility: number;
  /** Shoulder width times this stands in for the torso length when the hips are not seen. */
  readonly shoulderToTorso: number;
  /** The followed body may move this far (torso lengths) between two frames and stay the same. */
  readonly followGate: number;
  /** ...plus this much per second between frames (fast steps, dropped frames). */
  readonly followSpeed: number;
  /**
   * A player who was not seen is taken back (as the same person) up to this far from where they
   * were last seen. Farther away is someone new, or the player starting over.
   */
  readonly rejoinGate: number;
  /** Largest size change (ratio) that still counts as the same person. */
  readonly sizeRatio: number;
  /** How fast the remembered size follows the player (time constant). */
  readonly sizeTauMs: number;
  /** The player stands side-on (batting, dancing): one shoulder and one hip in view are enough. */
  readonly sideOn: boolean;
}

export const defaultPersonLimits: PersonLimits = Object.freeze({
  minVisibility: 0.5,
  shoulderToTorso: 1.4,
  followGate: 0.6,
  followSpeed: 6,
  rejoinGate: 1.5,
  sizeRatio: 1.6,
  sizeTauMs: 500,
  sideOn: false,
});

/** A 5–7 Hz phone delivers a result every 143–200 ms, before jitter. */
export const PREDICTION_MS = 250;
/** Near-ties in torso lengths are too ambiguous to steer from. */
export const MATCH_MARGIN = 0.1;
/** Weight of shirt colour distance (0..1) inside candidate matching costs. */
export const COLOUR_WEIGHT = 0.85;
/** The picture was turned or the camera switched when its shape changes by more than this. */
const ASPECT_CHANGE = 0.02;

/** One body reduced to what tells people apart. */
export interface BodySignature {
  /** Middle of the shoulders; x is scaled by the picture's aspect. */
  readonly x: number;
  readonly y: number;
  /** Torso length (or its stand-in), same units. */
  readonly size: number;
  /** A wrist above the nose. */
  readonly handUp: boolean;
}

/** One person followed from reading to reading. */
export interface PersonTrack {
  x: number;
  y: number;
  size: number;
  seenAt: TimestampMs;
  aspect: number;
  /** Last shoulder velocity in picture units per ms. Used for matching only. */
  vx: number;
  vy: number;
  /** Where this person was first seen. */
  readonly bornX: number;
  readonly bornY: number;
  /** How far from the player that was, torso lengths. */
  bornApart?: number;
  /** Shirt colour, when the camera gave one. In memory only. */
  appearance?: BodyAppearance;
}

export interface Candidate {
  readonly d: BodyDetection;
  readonly s: BodySignature;
}

export const aspectOf = (d: BodyDetection): number =>
  d.sourceHeight > 0 && d.sourceWidth > 0 ? d.sourceWidth / d.sourceHeight : 1;

export const aspectChanged = (a: number, b: number): boolean => Math.abs(a / b - 1) > ASPECT_CHANGE;

export function bodySignature(
  d: BodyDetection,
  config: Pick<PersonLimits, 'minVisibility' | 'shoulderToTorso'> &
    Partial<Pick<PersonLimits, 'sideOn'>> = defaultPersonLimits,
): BodySignature | null {
  const aspect = aspectOf(d);
  const point = (i: number) => {
    const p = d.landmarks[i];
    return p && p.visibility >= config.minVisibility ? { x: p.x * aspect, y: p.y } : null;
  };
  /** Both joints; side-on the model's guess stands in for the hidden one. */
  const pair = (a: number, b: number) => {
    const p = point(a),
      q = point(b);
    if (p && q) return [p, q] as const;
    if (!config.sideOn || (!p && !q)) return null;
    const guess = (i: number) => ({ x: d.landmarks[i]!.x * aspect, y: d.landmarks[i]!.y });
    return [p ?? guess(a), q ?? guess(b)] as const;
  };
  const shoulders = pair(BODY.leftShoulder, BODY.rightShoulder);
  if (!shoulders) return null;
  const [ls, rs] = shoulders;
  const x = (ls.x + rs.x) / 2;
  const y = (ls.y + rs.y) / 2;
  const hips = pair(BODY.leftHip, BODY.rightHip);
  const size = hips
    ? Math.hypot(x - (hips[0].x + hips[1].x) / 2, y - (hips[0].y + hips[1].y) / 2)
    : Math.hypot(ls.x - rs.x, ls.y - rs.y) * config.shoulderToTorso;
  if (!(size > 0)) return null;
  const nose = point(BODY.nose);
  const top = nose?.y ?? y - size / 2;
  const up = (i: number): boolean => {
    const w = point(i);
    return w !== null && w.y < top;
  };
  return { x, y, size, handUp: up(BODY.leftWrist) || up(BODY.rightWrist) };
}

export const sizeRatio = (a: number, b: number): number => (a > b ? a / b : b / a);

/** Distance between two positions in torso lengths of `size`. */
export const apart = (
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
  size: number,
): number => Math.hypot(a.x - b.x, a.y - b.y) / size;

/** How far somebody last seen `dt` ago may be from there now, torso lengths. */
export function gateAfter(
  limits: Pick<PersonLimits, 'followGate' | 'followSpeed' | 'rejoinGate'>,
  dt: number,
): number {
  return Math.min(
    limits.followGate + (limits.followSpeed * dt) / 1000,
    Math.max(limits.followGate, limits.rejoinGate),
  );
}

/** Moves a track on to this reading; without one, or in a turned picture, a new one begins. */
export function trackPerson(
  f: PersonTrack | null,
  { d, s }: Candidate,
  t: TimestampMs,
  sizeTauMs: number,
): PersonTrack {
  const aspect = aspectOf(d);
  if (!f || aspectChanged(aspect, f.aspect)) {
    return {
      x: s.x,
      y: s.y,
      size: s.size,
      seenAt: t,
      aspect,
      vx: 0,
      vy: 0,
      bornX: s.x,
      bornY: s.y,
      ...(d.appearance ? { appearance: d.appearance } : {}),
    };
  }
  const elapsed = t - f.seenAt;
  f.vx = elapsed > 0 && elapsed <= PREDICTION_MS ? (s.x - f.x) / elapsed : 0;
  f.vy = elapsed > 0 && elapsed <= PREDICTION_MS ? (s.y - f.y) / elapsed : 0;
  f.size += (s.size - f.size) * (1 - Math.exp(-elapsed / sizeTauMs));
  f.aspect = aspect;
  f.x = s.x;
  f.y = s.y;
  f.seenAt = t;
  return f;
}

/**
 * How badly a body fits a person's path, torso lengths. `reversing`: a player can turn back in the
 * middle of a dodge, so their last position counts too, with a small penalty. A passer goes on.
 */
export function pathCost(
  s: BodySignature,
  f: PersonTrack,
  t: TimestampMs,
  rejoinGate: number,
  reversing: boolean,
): number {
  const dt = t - f.seenAt;
  const dx = s.x - f.x;
  const dy = s.y - f.y;
  const stopped = Math.hypot(dx, dy) / f.size;
  if (dt > defaultBodyConfig.lostMs || (!f.vx && !f.vy)) return stopped;
  // A burst of very close timestamps must not project the next shoulder
  // position clear across the camera view.
  const ms = Math.min(dt, (rejoinGate * f.size) / Math.hypot(f.vx, f.vy));
  const moving = Math.hypot(dx - f.vx * ms, dy - f.vy * ms) / f.size;
  return reversing ? Math.min(moving, stopped + 0.25) : moving;
}

/** The part of a match that does not depend on where the person is: size and shirt. */
export function looksCost({ d, s }: Candidate, f: PersonTrack): number {
  const colour = f.appearance && d.appearance ? appearanceDistance(f.appearance, d.appearance) : 0;
  return Math.abs(s.size - f.size) / f.size + colour * COLOUR_WEIGHT;
}
