/**
 * Chooses which of the bodies the camera sees is the player, so someone walking past does not
 * take over. Pure; time comes in with each frame.
 *
 * - Unlocked (title and end screens): follows the person it already follows. Someone else
 *   takes over when that person has been gone a moment, or by holding a hand up (the hands-free
 *   "start"), so whoever starts the game is the one being followed.
 * - Locked (from the countdown until the round ends): follows only the locked player. While they
 *   are hidden or out of view nobody is followed, and they are taken back once someone of their
 *   size stands near the spot where they were last seen. If the lock was carried off by a passer
 *   (the model mixed the two bodies up), it returns to the person standing at the player's spot.
 *
 * Bodies are compared by where their shoulders are and by their size, both in the picture's own
 * units (x scaled by the aspect, so across and down measure the same), and distances in the
 * player's own torso lengths, so near and far players work alike.
 */
import type { TimestampMs } from '../types';
import { appearanceDistance, blendAppearance, type BodyAppearance } from './appearance';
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
  /** The player stands side-on (batting, dancing): one shoulder and one hip in view are enough. */
  readonly sideOn: boolean;
  /**
   * Unlocked: a raised hand takes over only when that person looks at least this large compared
   * with the followed one (1 = as large). 0 lets anybody, however far away, take over.
   */
  readonly raiseMinSize: number;
  /**
   * Unlocked: somebody who looks this much larger than the followed person (so stands nearer the
   * camera) for `nearerMs` takes over without raising a hand. `Infinity` switches this off.
   */
  readonly nearerSize: number;
  readonly nearerMs: number;
  /** Require a central starting position and preserve the starting shirt match. */
  readonly protectPlayer: boolean;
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
  sideOn: false,
  raiseMinSize: 0,
  nearerSize: Infinity,
  nearerMs: 700,
  protectPlayer: false,
});

/** With an audience behind the player: see `raiseMinSize` and `nearerSize`. */
export const crowdPlayerLock: Partial<PlayerLockConfig> = Object.freeze({
  raiseMinSize: 0.75,
  nearerSize: 1.3,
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
  /** Optional lighting-tolerant torso colour signature (only when the frame supplies one). */
  appearance?: BodyAppearance;
}

interface Candidate {
  d: BodyDetection;
  s: BodySignature;
}

const aspectOf = (d: BodyDetection) =>
  d.sourceHeight > 0 && d.sourceWidth > 0 ? d.sourceWidth / d.sourceHeight : 1;

/** A 5–7 Hz phone delivers a result every 143–200 ms, before jitter. */
const predictionMs = 250;
/** Near-ties in torso lengths are too ambiguous to steer from. */
const matchMargin = 0.1;
/** For a shifted view, confirm a stationary player before changing the lock's reference. */
const rotationHoldMs = 150;
/** How slowly the player's usual spot follows them: a passer is gone long before it moves. */
const homeTauMs = 6000;
/** The followed body is this far (torso lengths) from the usual spot: farther than a dodge. */
const awayGate = 2;
/** Someone must stand at the player's spot this long before the lock returns to them. */
const homeHoldMs = 300;
/** Returning to the player's spot needs a closer size match than following does. */
const homeSizeRatio = 1.35;
/** Weight of shirt colour distance (0..1) inside candidate matching costs. */
const appearanceWeight = 0.85;
/** Above this colour distance, two similar-sized people in a crowd are clearly different. */
const appearanceReject = 0.58;

export function bodySignature(
  d: BodyDetection,
  config: Pick<PlayerLockConfig, 'minVisibility' | 'shoulderToTorso'> &
    Partial<Pick<PlayerLockConfig, 'sideOn'>> = defaultPlayerLockConfig,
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

export class PlayerLock {
  private readonly cfg: PlayerLockConfig;
  private followed: Followed | null = null;
  private locked = false;
  private people = 0;
  private lastT = -Infinity;
  /** After an ambiguous frame, one plausible reading is not enough to steer. */
  private recovering = false;
  private recoveredAt: number | null = null;
  /** Keep only shoulder signatures while two paths overlap, never the camera frames. */
  private overlap: { first: BodySignature; second: BodySignature; t: number } | null = null;
  private rotation: { s: BodySignature; aspect: number; since: TimestampMs } | null = null;
  /** Another person holding a hand up, and since when (unlocked only). */
  private challenger: { x: number; y: number; size: number; since: TimestampMs } | null = null;
  /** Somebody nearer the camera than the followed person, and since when (unlocked only). */
  private nearer: { x: number; y: number; size: number; since: TimestampMs } | null = null;
  /** The pose model returns up to two people. Track both paths through a crossing. */
  private bystander: Followed | null = null;
  /** Locked only: where the player usually stands, and since when someone is there without us. */
  private home: { x: number; y: number; size: number; aspect: number; t: TimestampMs } | null =
    null;
  private homeSince: TimestampMs | null = null;

  constructor(config: Partial<PlayerLockConfig> = {}) {
    this.cfg = { ...defaultPlayerLockConfig, ...config };
  }

  /** Keep following only the current player (the round starts). */
  lock(): void {
    this.locked = true;
    this.challenger = null;
    this.nearer = null;
  }

  /** Let someone else take over again (back on the title or end screen). */
  unlock(): void {
    this.locked = false;
    this.bystander = null;
    this.overlap = null;
    this.rotation = null;
    this.home = null;
    this.homeSince = null;
    this.clearRecovery();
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
    this.nearer = null;
    this.bystander = null;
    this.home = null;
    this.homeSince = null;
    this.clearRecovery();
  }

  /** Expire the last frame without forgetting who the game is waiting for. */
  tick(nowMs: TimestampMs, lostMs: number): void {
    if (nowMs - this.lastT <= lostMs) return;
    this.people = 0;
    this.bystander = null;
    this.overlap = null;
    this.rotation = null;
    this.challenger = null;
    this.nearer = null;
    if (this.locked && this.cfg.protectPlayer) {
      this.recovering = true;
      this.recoveredAt = null;
    }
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
      const other = bodies.length === 2 && bodies.find((b) => b.d !== picked.detection);
      this.bystander = other ? this.track(picked.switched ? null : this.bystander, other, t) : null;
    }
    return picked;
  }

  private choose(bodies: readonly Candidate[], t: TimestampMs, gap: number): PlayerPick {
    const claimable =
      this.cfg.protectPlayer && !this.locked
        ? bodies.filter(({ d, s }) => Math.abs(s.x / aspectOf(d) - 0.5) <= 0.26)
        : bodies;
    const f = this.followed;
    if (!f) {
      const first = this.largest(claimable);
      if (!first) return { detection: null, switched: false };
      this.follow(first, t);
      return { detection: first.d, switched: true };
    }

    let match = this.closest(bodies, f, t);
    if (!match && this.locked && bodies.length === 1)
      match = this.shiftedAfterRotation(bodies[0]!, f, t, gap);
    else this.rotation = null;
    if (this.locked) {
      const player = this.atHome(bodies, match, f);
      if (player) {
        this.homeSince ??= t;
        if (t - this.homeSince >= homeHoldMs) {
          this.follow(player, t);
          this.clearRecovery();
          this.bystander = null;
          this.homeSince = null;
          return { detection: player.d, switched: false };
        }
      } else {
        this.homeSince = null;
        if (match) this.updateHome(match, t);
      }
    } else {
      const front = match && this.nearerPerson(claimable, match, t);
      if (front) {
        this.follow(front, t);
        return { detection: front.d, switched: true };
      }
      const raiser = this.raisedChallenger(claimable, match?.s ?? null, t);
      if (raiser) {
        this.follow(raiser, t);
        return { detection: raiser.d, switched: true };
      }
      if (!match && t - f.seenAt > this.cfg.switchAfterMs) {
        const next = this.largest(claimable);
        if (next) {
          this.follow(next, t);
          return { detection: next.d, switched: true };
        }
      }
    }
    if (this.locked && this.cfg.protectPlayer && !this.confirmRecovery(match, t))
      return { detection: null, switched: false };
    if (!match) return { detection: null, switched: false };
    this.followed = this.track(f, match, t);
    return { detection: match.d, switched: false };
  }

  private clearRecovery(): void {
    this.recovering = false;
    this.recoveredAt = null;
  }

  private confirmRecovery(match: Candidate | null, t: TimestampMs): boolean {
    if (!match) {
      this.recovering = true;
      this.recoveredAt = null;
      return false;
    }
    if (!this.recovering) return true;
    if (this.recoveredAt === null || t - this.recoveredAt > defaultBodyConfig.lostMs) {
      this.recoveredAt = t;
      return false;
    }
    // Require two separate detections beyond a burst of near-identical timestamps.
    if (t - this.recoveredAt < 25) return false;
    this.clearRecovery();
    return true;
  }

  /**
   * The lock is far from where the player stands (or lost them there) while someone of the
   * player's size stands at that spot: that is the player, and the lock followed a passer.
   */
  private atHome(
    bodies: readonly Candidate[],
    match: Candidate | null,
    f: Followed,
  ): Candidate | null {
    const h = this.home;
    if (!h) return null;
    const far = (p: { x: number; y: number }) => Math.hypot(p.x - h.x, p.y - h.y) / h.size;
    if (far(match?.s ?? f) <= awayGate) return null;
    let best: Candidate | null = null;
    for (const b of bodies) {
      if (b === match || Math.abs(aspectOf(b.d) / h.aspect - 1) > 0.02) continue;
      if (far(b.s) > this.cfg.rejoinGate || !this.sameSize(b.s.size, h.size, homeSizeRatio))
        continue;
      // If both carry shirt colours, reject a bystander wearing a clearly different shirt.
      if (
        f.appearance &&
        b.d.appearance &&
        appearanceDistance(f.appearance, b.d.appearance) > appearanceReject
      ) {
        continue;
      }
      if (!best || far(b.s) < far(best.s)) best = b;
    }
    return best;
  }

  private updateHome({ d, s }: Candidate, t: TimestampMs): void {
    const h = this.home;
    const aspect = aspectOf(d);
    if (!h || Math.abs(aspect / h.aspect - 1) > 0.02) {
      this.home = { x: s.x, y: s.y, size: s.size, aspect, t };
      return;
    }
    const k = 1 - Math.exp(-Math.min(t - h.t, defaultBodyConfig.lostMs) / homeTauMs);
    h.x += (s.x - h.x) * k;
    h.y += (s.y - h.y) * k;
    h.size += (s.size - h.size) * k;
    h.t = t;
  }

  private follow(match: Candidate, t: TimestampMs): void {
    this.followed = this.track(null, match, t);
    this.overlap = null;
    this.challenger = null;
    this.nearer = null;
  }

  private track(f: Followed | null, { d, s }: Candidate, t: TimestampMs): Followed {
    const aspect = aspectOf(d);
    if (!f || Math.abs(aspect / f.aspect - 1) > 0.02) {
      return {
        x: s.x,
        y: s.y,
        size: s.size,
        seenAt: t,
        aspect,
        vx: 0,
        vy: 0,
        ...(d.appearance ? { appearance: d.appearance } : {}),
      };
    }
    const elapsed = t - f.seenAt;
    const k = 1 - Math.exp(-elapsed / this.cfg.sizeTauMs);
    f.vx = elapsed <= predictionMs ? (s.x - f.x) / elapsed : 0;
    f.vy = elapsed <= predictionMs ? (s.y - f.y) / elapsed : 0;
    f.size += (s.size - f.size) * k;
    f.aspect = aspect;
    f.x = s.x;
    f.y = s.y;
    f.seenAt = t;
    if (d.appearance && (!this.locked || !this.cfg.protectPlayer || !f.appearance)) {
      f.appearance = f.appearance ? blendAppearance(f.appearance, d.appearance) : d.appearance;
    }
    return f;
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
    if (!this.matchesLockedAppearance(candidate, f)) return null;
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

  private matchesLockedAppearance(candidate: Candidate, player: Followed): boolean {
    return (
      !this.cfg.protectPlayer ||
      !this.locked ||
      !player.appearance ||
      !candidate.d.appearance ||
      appearanceDistance(player.appearance, candidate.d.appearance) <= appearanceReject
    );
  }

  /** The player can reverse a dodge in one sample, so also allow their last
   * position with a small penalty. A passer continues along their own path. */
  private pathCost(s: BodySignature, f: Followed, t: TimestampMs): number {
    const dt = t - f.seenAt;
    const dx = s.x - f.x;
    const dy = s.y - f.y;
    const stopped = Math.hypot(dx, dy) / f.size;
    if (dt > defaultBodyConfig.lostMs || (!f.vx && !f.vy)) return stopped;
    // A burst of very close timestamps must not project the next shoulder
    // position clear across the camera view.
    const ms = Math.min(dt, (this.cfg.rejoinGate * f.size) / Math.hypot(f.vx, f.vy));
    const moving = Math.hypot(dx - f.vx * ms, dy - f.vy * ms) / f.size;
    return f === this.followed ? Math.min(moving, stopped + 0.25) : moving;
  }

  /** A lone result during occlusion can be the passer. Keep following their
   * path even outside the player's gate. A tie leaves both paths unchanged. */
  private singleCandidate(
    b: Candidate,
    f: Followed,
    other: Followed | null,
    eligible: boolean,
    t: TimestampMs,
  ): Candidate | null {
    const s = b.s;
    if (!other || !this.sameSize(s.size, other.size)) return eligible ? b : null;
    const colorCost = (cand: Candidate, target: Followed): number =>
      target.appearance && cand.d.appearance
        ? appearanceDistance(target.appearance, cand.d.appearance) * appearanceWeight
        : 0;
    const cost =
      (eligible ? this.pathCost(s, f, t) + Math.abs(s.size - f.size) / f.size : Infinity) +
      colorCost(b, f);
    const alternative =
      this.pathCost(s, other, t) + Math.abs(s.size - other.size) / other.size + colorCost(b, other);
    if (alternative + matchMargin < cost) this.bystander = this.track(other, b, t);
    return cost + matchMargin < alternative ? b : null;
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
    const other =
      this.locked &&
      !rotated &&
      this.bystander &&
      t - this.bystander.seenAt <= defaultBodyConfig.lostMs
        ? this.bystander
        : null;
    let best: Candidate | null = null;
    let second: Candidate | null = null;
    let bestCost = Infinity;
    let secondCost = Infinity;
    for (const b of bodies) {
      const s = b.s;
      const distance = rotated
        ? this.rotatedCost(s, f, ratio)
        : Math.hypot(s.x - f.x, s.y - f.y) / f.size;
      // Only hard-reject a clearly different shirt when another candidate or bystander exists;
      // a lone player in changing room light should not be dropped solely for colour shift.
      const sameColor =
        !this.locked ||
        !f.appearance ||
        !b.d.appearance ||
        (bodies.length === 1 && !other) ||
        appearanceDistance(f.appearance, b.d.appearance) <= appearanceReject;
      const eligible = distance <= gate && (rotated || this.sameSize(s.size, f.size)) && sameColor;
      if (!this.matchesLockedAppearance(b, f)) continue;
      if (bodies.length === 1) return this.singleCandidate(b, f, other, eligible, t);
      if (!eligible) continue;
      let cost = rotated ? distance : this.pathCost(s, f, t);
      if (overlap && !other && dt <= defaultBodyConfig.lostMs) {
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
      if (f.appearance && b.d.appearance) {
        cost += appearanceDistance(f.appearance, b.d.appearance) * appearanceWeight;
      }
      if (other && bodies.length === 2) {
        // Compare both complete assignments. Nearest to the old player position
        // alone picks the passer when the two exchange places between samples.
        const remainingCand = bodies[bodies[0] === b ? 1 : 0]!;
        const remaining = remainingCand.s;
        cost +=
          this.pathCost(remaining, other, t) + Math.abs(remaining.size - other.size) / other.size;
        if (other.appearance && remainingCand.d.appearance) {
          cost +=
            appearanceDistance(other.appearance, remainingCand.d.appearance) * appearanceWeight;
        }
      }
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
      const uncertain = secondCost - bestCost < matchMargin;
      const noDirection = Math.hypot(f.vx, f.vy) * dt < 0.08 * f.size;
      if (uncertain || (!other && !overlap && touching && noDirection && dt <= predictionMs)) {
        // Hold the previous pose briefly instead of starting a move from the wrong body.
        this.overlap = { first: a, second: b, t };
        return null;
      }
    }
    return best;
  }

  private largest<B extends { s: BodySignature }>(bodies: readonly B[]): B | null {
    let best: B | null = null;
    for (const b of bodies) if (!best || b.s.size > best.s.size) best = b;
    return best;
  }

  /** Someone who stands clearly nearer the camera than the followed person, for a while. */
  private nearerPerson(
    bodies: readonly Candidate[],
    player: Candidate,
    t: TimestampMs,
  ): Candidate | null {
    const front = this.largest(bodies);
    if (!front || front === player || front.s.size < player.s.size * this.cfg.nearerSize) {
      this.nearer = null;
      return null;
    }
    const { x, y, size } = front.s;
    const prev = this.nearer;
    const same =
      prev !== null &&
      Math.hypot(x - prev.x, y - prev.y) <= this.cfg.followGate * prev.size &&
      this.sameSize(size, prev.size);
    this.nearer = { x, y, size, since: same ? prev.since : t };
    return t - this.nearer.since >= this.cfg.nearerMs ? front : null;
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
      if (player && b.s.size < player.size * this.cfg.raiseMinSize) continue;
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
