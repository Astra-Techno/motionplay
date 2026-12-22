/**
 * Chooses which of the bodies the camera sees is the player, so someone walking past does not
 * take over. Pure; time comes in with each frame.
 *
 * - Unlocked (title and end screens): follows the person it already follows. Someone else
 *   takes over when that person has been gone a moment, or by holding a hand up (the hands-free
 *   "start"), so whoever starts the game is the one being followed.
 * - Locked (from the countdown until the round ends): follows only the locked player. While they
 *   are hidden or out of view nobody is followed, and they are taken back once someone of their
 *   size stands near the spot where they were last seen.
 *
 * Bodies are compared by where their shoulders are and by their size, both in the picture's own
 * units (x scaled by the aspect, so across and down measure the same), and distances in the
 * player's own torso lengths, so near and far players work alike.
 */
import type { TimestampMs } from '../types';
import { defaultBodyConfig } from './config';
import { BODY, type BodyDetection } from './types';

export interface PlayerLockConfig {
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
  /** Unlocked: the followed person gone this long lets someone else take over. */
  readonly switchAfterMs: number;
  /** Unlocked: another person holding a hand up this long takes over. */
  readonly raiseSwitchMs: number;
  /** How fast the remembered size follows the player (time constant). */
  readonly sizeTauMs: number;
}

export const defaultPlayerLockConfig: PlayerLockConfig = Object.freeze({
  minVisibility: 0.5,
  shoulderToTorso: 1.4,
  followGate: 0.6,
  followSpeed: 6,
  rejoinGate: 1.5,
  sizeRatio: 1.6,
  switchAfterMs: 500,
  raiseSwitchMs: 500,
  sizeTauMs: 500,
});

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

export interface PlayerLockView {
  readonly locked: boolean;
  /** Someone is followed right now (false while a locked player is out of view). */
  readonly following: boolean;
  /** Bodies in the last frame with both shoulders seen. */
  readonly people: number;
}

export interface PlayerPick {
  /** The player's body, or null when the player is not in this frame. */
  readonly detection: BodyDetection | null;
  /** A different person is followed from this frame on: measure them from scratch. */
  readonly switched: boolean;
}

interface Followed {
  x: number;
  y: number;
  size: number;
  seenAt: TimestampMs;
  aspect: number;
  /** Last shoulder velocity in picture units per ms. Used for matching only. */
  vx: number;
  vy: number;
}

interface Candidate {
  d: BodyDetection;
  s: BodySignature;
}

const aspectOf = (d: BodyDetection) =>
  d.sourceHeight > 0 && d.sourceWidth > 0 ? d.sourceWidth / d.sourceHeight : 1;

/** Don't predict through a long gap or put a delay in the single-player input path. */
const predictionMs = 100;
/** For a shifted view, confirm a stationary player before changing the lock's reference. */
const rotationHoldMs = 150;

export function bodySignature(
  d: BodyDetection,
  config: Pick<PlayerLockConfig, 'minVisibility' | 'shoulderToTorso'> = defaultPlayerLockConfig,
): BodySignature | null {
  const aspect = aspectOf(d);
  const point = (i: number) => {
    const p = d.landmarks[i];
    return p && p.visibility >= config.minVisibility ? { x: p.x * aspect, y: p.y } : null;
  };
  const ls = point(BODY.leftShoulder);
  const rs = point(BODY.rightShoulder);
  if (!ls || !rs) return null;
  const x = (ls.x + rs.x) / 2;
  const y = (ls.y + rs.y) / 2;
  const lh = point(BODY.leftHip);
  const rh = point(BODY.rightHip);
  const size =
    lh && rh
      ? Math.hypot(x - (lh.x + rh.x) / 2, y - (lh.y + rh.y) / 2)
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

export class PlayerLock {
  private readonly cfg: PlayerLockConfig;
  private followed: Followed | null = null;
  private locked = false;
  private people = 0;
  private lastT = -Infinity;
  /** Keep only shoulder signatures while two paths overlap, never the camera frames. */
  private overlap: { first: BodySignature; second: BodySignature; t: number } | null = null;
  private rotation: { s: BodySignature; aspect: number; since: TimestampMs } | null = null;
  /** Another person holding a hand up, and since when (unlocked only). */
  private challenger: { x: number; y: number; size: number; since: TimestampMs } | null = null;
  /**
   * Where the other people stood when the player was last picked. At a few frames a second a
   * quick sideways step can land the player nearer a bystander's spot than their own last one;
   * a body still standing where a bystander was is that bystander.
   */
  private others: { list: BodySignature[]; t: TimestampMs } | null = null;

  constructor(config: Partial<PlayerLockConfig> = {}) {
    this.cfg = { ...defaultPlayerLockConfig, ...config };
  }

  /** Keep following only the current player (the round starts). */
  lock(): void {
    this.locked = true;
    this.challenger = null;
  }

  /** Let someone else take over again (back on the title or end screen). */
  unlock(): void {
    this.locked = false;
    this.overlap = null;
    this.rotation = null;
  }

  /** Forget the player entirely (a new player, "re-centre"). */
  reset(): void {
    this.followed = null;
    this.overlap = null;
    this.rotation = null;
    this.people = 0;
    this.lastT = -Infinity;
    this.locked = false;
    this.challenger = null;
    this.others = null;
  }

  /** Expire the last frame without forgetting who the game is waiting for. */
  tick(nowMs: TimestampMs, lostMs: number): void {
    if (nowMs - this.lastT <= lostMs) return;
    this.people = 0;
    this.others = null;
    this.overlap = null;
    this.rotation = null;
    this.challenger = null;
  }

  getView(): PlayerLockView {
    return {
      locked: this.locked,
      following: this.people > 0 && this.followed?.seenAt === this.lastT,
      people: this.people,
    };
  }

  /** Picks the player among the bodies of one frame. */
  pick(detections: readonly BodyDetection[], timestampMs: TimestampMs): PlayerPick {
    const t = timestampMs;
    if (t <= this.lastT) return { detection: null, switched: false };
    const gap = t - this.lastT;
    this.lastT = t;
    const bodies: Candidate[] = [];
    for (const d of detections) {
      const s = bodySignature(d, this.cfg);
      if (s) bodies.push({ d, s });
    }
    this.people = bodies.length;
    const picked = this.choose(bodies, t, gap);
    if (picked.detection) {
      const list = bodies.filter((b) => b.d !== picked.detection).map((b) => b.s);
      this.others = { list, t };
    }
    return picked;
  }

  private choose(bodies: readonly Candidate[], t: TimestampMs, gap: number): PlayerPick {
    const f = this.followed;
    if (!f) {
      const first = this.largest(bodies);
      if (!first) return { detection: null, switched: false };
      this.follow(first, t);
      return { detection: first.d, switched: true };
    }

    let match = this.closest(bodies, f, t);
    if (!match && this.locked && bodies.length === 1)
      match = this.shiftedAfterRotation(bodies[0]!, f, t, gap);
    else this.rotation = null;
    if (!this.locked) {
      const raiser = this.raisedChallenger(bodies, match?.s ?? null, t);
      if (raiser) {
        this.follow(raiser, t);
        return { detection: raiser.d, switched: true };
      }
      if (!match && t - f.seenAt > this.cfg.switchAfterMs) {
        const next = this.largest(bodies);
        if (next) {
          this.follow(next, t);
          return { detection: next.d, switched: true };
        }
      }
    }
    if (!match) return { detection: null, switched: false };
    this.keep(f, match, t);
    return { detection: match.d, switched: false };
  }

  private follow({ s, d }: Candidate, t: TimestampMs): void {
    this.followed = { x: s.x, y: s.y, size: s.size, seenAt: t, aspect: aspectOf(d), vx: 0, vy: 0 };
    this.overlap = null;
    this.challenger = null;
  }

  private keep(f: Followed, match: Candidate, t: TimestampMs): void {
    const aspect = aspectOf(match.d);
    if (Math.abs(aspect / f.aspect - 1) > 0.02) {
      // BodyMotion remeasures the standing pose on the same frame. Keep the round locked.
      this.follow(match, t);
      return;
    }
    const { s } = match;
    const elapsed = t - f.seenAt;
    const k = 1 - Math.exp(-elapsed / this.cfg.sizeTauMs);
    f.vx = elapsed <= predictionMs ? (s.x - f.x) / elapsed : 0;
    f.vy = elapsed <= predictionMs ? (s.y - f.y) / elapsed : 0;
    f.size += (s.size - f.size) * k;
    f.aspect = aspect;
    f.x = s.x;
    f.y = s.y;
    f.seenAt = t;
  }

  private sameSize(a: number, b: number, ratio = this.cfg.sizeRatio): boolean {
    const r = a > b ? a / b : b / a;
    return r <= ratio;
  }

  /** Compare the player's position in the new picture before passing it to BodyMotion. */
  private rotatedCost(
    s: BodySignature,
    f: Followed,
    ratio: number,
    maxRatio = this.cfg.sizeRatio,
  ): number {
    // Some cameras crop to maintain the subject size. Others swap width and height,
    // changing all distances from the centre by the old/new frame height ratio.
    const crop = this.sameSize(s.size, f.size, maxRatio)
      ? Math.hypot(s.x - f.x * ratio, s.y - f.y) / f.size
      : Infinity;
    const scale = Math.sqrt(ratio);
    const size = f.size * scale;
    if (!this.sameSize(s.size, size, maxRatio)) return crop;
    const x = (f.x - f.aspect / 2) * scale + (f.aspect * ratio) / 2;
    const y = (f.y - 0.5) * scale + 0.5;
    return Math.min(crop, Math.hypot(s.x - x, s.y - y) / size);
  }

  /** A phone turn may shift the aim. Extend the gate to at most one torso for a lone,
   * steady player, with a tighter size check than during normal movement. */
  private shiftedAfterRotation(
    candidate: Candidate,
    f: Followed,
    t: TimestampMs,
    gap: number,
  ): Candidate | null {
    const previous = this.rotation;
    this.rotation = null;
    const { s } = candidate;
    const aspect = aspectOf(candidate.d);
    const ratio = aspect / f.aspect;
    if (Math.abs(ratio - 1) <= 0.02) return null;
    const { stillTolerance, lostMs } = defaultBodyConfig;
    const sizeRatio = Math.min(this.cfg.sizeRatio, 1 + stillTolerance);
    if (this.rotatedCost(s, f, ratio, sizeRatio) > Math.min(1, this.cfg.rejoinGate)) return null;
    const stable =
      previous &&
      previous.aspect === aspect &&
      gap <= lostMs &&
      Math.hypot(s.x - previous.s.x, s.y - previous.s.y, s.size - previous.s.size) <=
        previous.s.size * stillTolerance;
    if (stable && t - previous.since >= rotationHoldMs) return candidate;
    this.rotation = stable ? previous : { s, aspect, since: t };
    return null;
  }

  /** Gate by actual displacement. Prediction only ranks competing detections. */
  private closest(bodies: readonly Candidate[], f: Followed, t: TimestampMs): Candidate | null {
    const c = this.cfg;
    const dt = t - f.seenAt;
    const ratio = bodies.length ? aspectOf(bodies[0]!.d) / f.aspect : 1;
    const rotated = Math.abs(ratio - 1) > 0.02;
    const gate = rotated
      ? c.followGate
      : Math.min(c.followGate + (c.followSpeed * dt) / 1000, Math.max(c.followGate, c.rejoinGate));
    const overlap = rotated ? null : this.overlap;
    this.overlap = null;
    const predict = dt <= predictionMs && !rotated ? dt : 0;
    const px = f.x + f.vx * predict;
    const py = f.y + f.vy * predict;
    let best: Candidate | null = null;
    let second: Candidate | null = null;
    let bestCost = Infinity;
    let secondCost = Infinity;
    const claimed = this.claimedByOthers(bodies, { x: px, y: py }, t, rotated);
    for (const b of bodies) {
      const s = b.s;
      if (!rotated && !this.sameSize(s.size, f.size)) continue;
      if (claimed.has(b)) continue;
      const distance = rotated
        ? this.rotatedCost(s, f, ratio)
        : Math.hypot(s.x - f.x, s.y - f.y) / f.size;
      if (distance > gate) continue;
      if (bodies.length === 1) return b;
      let cost = rotated ? distance : Math.hypot(s.x - px, s.y - py) / f.size;
      if (overlap && dt <= predictionMs) {
        // Which candidate's path passed through a shoulder position in the ambiguous frame?
        const fraction = (overlap.t - f.seenAt) / dt;
        const x = f.x + (s.x - f.x) * fraction;
        const y = f.y + (s.y - f.y) * fraction;
        const error = Math.min(
          Math.hypot(overlap.first.x - x, overlap.first.y - y),
          Math.hypot(overlap.second.x - x, overlap.second.y - y),
        );
        cost = 0.2 * cost + error / ((1 - fraction) * f.size);
      }
      cost += Math.abs(s.size - f.size) / f.size;
      if (cost < bestCost) {
        second = best;
        secondCost = bestCost;
        best = b;
        bestCost = cost;
      } else if (cost < secondCost) {
        second = b;
        secondCost = cost;
      }
    }
    if (this.locked && best && second) {
      const a = best.s;
      const b = second.s;
      const touching = Math.hypot(a.x - b.x, a.y - b.y) < 0.5 * f.size;
      const uncertain = secondCost - bestCost < 0.1;
      const noDirection = Math.hypot(px - f.x, py - f.y) < 0.08 * f.size;
      if (uncertain || (!overlap && touching && noDirection && dt <= predictionMs)) {
        // Hold the previous pose briefly instead of starting a move from the wrong body.
        this.overlap = { first: a, second: b, t };
        return null;
      }
    }
    return best;
  }

  /**
   * Each bystander claims the one body nearest their last spot, if it is clearly nearer them than
   * where the player is expected (`p`). Ties go to the player, so crossings stay with prediction.
   */
  private claimedByOthers(
    bodies: readonly Candidate[],
    p: { x: number; y: number },
    t: TimestampMs,
    rotated: boolean,
  ): Set<Candidate> {
    const claimed = new Set<Candidate>();
    const o = this.others;
    if (rotated || bodies.length < 2 || !o || t - o.t > defaultBodyConfig.lostMs) return claimed;
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
      Math.hypot(a.x - b.x, a.y - b.y);
    for (const other of o.list) {
      let nearest: Candidate | null = null;
      for (const b of bodies)
        if (!nearest || dist(b.s, other) < dist(nearest.s, other)) nearest = b;
      if (nearest && dist(nearest.s, other) < 0.5 * dist(nearest.s, p)) claimed.add(nearest);
    }
    return claimed;
  }

  private largest<B extends { s: BodySignature }>(bodies: readonly B[]): B | null {
    let best: B | null = null;
    for (const b of bodies) if (!best || b.s.size > best.s.size) best = b;
    return best;
  }

  /** Someone other than the followed person who has held a hand up long enough. */
  private raisedChallenger<B extends { s: BodySignature }>(
    bodies: readonly B[],
    player: BodySignature | null,
    t: TimestampMs,
  ): B | null {
    if (player?.handUp) {
      this.challenger = null; // the player is starting the game themselves
      return null;
    }
    const prev = this.challenger;
    let found: B | null = null;
    for (const b of bodies) {
      if (b.s === player || !b.s.handUp) continue;
      // The same person as last frame, if they are near where the hand was raised.
      if (prev && Math.hypot(b.s.x - prev.x, b.s.y - prev.y) <= this.cfg.followGate * prev.size) {
        found = b;
        break;
      }
      found ??= b;
    }
    if (!found) {
      this.challenger = null;
      return null;
    }
    const s = found.s;
    const same =
      prev !== null &&
      Math.hypot(s.x - prev.x, s.y - prev.y) <= this.cfg.followGate * prev.size &&
      this.sameSize(s.size, prev.size);
    this.challenger = { x: s.x, y: s.y, size: s.size, since: same ? prev.since : t };
    return t - this.challenger.since >= this.cfg.raiseSwitchMs ? found : null;
  }
}
