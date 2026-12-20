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
}

export function bodySignature(
  d: BodyDetection,
  config: Pick<PlayerLockConfig, 'minVisibility' | 'shoulderToTorso'> = defaultPlayerLockConfig,
): BodySignature | null {
  const aspect = d.sourceHeight > 0 ? d.sourceWidth / d.sourceHeight : 1;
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
  /** Another person holding a hand up, and since when (unlocked only). */
  private challenger: { x: number; y: number; size: number; since: TimestampMs } | null = null;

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
  }

  /** Forget the player entirely (a new player, "re-centre"). */
  reset(): void {
    this.followed = null;
    this.locked = false;
    this.challenger = null;
  }

  getView(): PlayerLockView {
    return {
      locked: this.locked,
      following: this.followed !== null && this.followed.seenAt === this.lastT,
      people: this.people,
    };
  }

  /** Picks the player among the bodies of one frame. */
  pick(detections: readonly BodyDetection[], timestampMs: TimestampMs): PlayerPick {
    const t = timestampMs;
    if (t > this.lastT) this.lastT = t;
    const bodies: { d: BodyDetection; s: BodySignature }[] = [];
    for (const d of detections) {
      const s = bodySignature(d, this.cfg);
      if (s) bodies.push({ d, s });
    }
    this.people = bodies.length;
    const f = this.followed;
    if (!f) {
      const first = this.largest(bodies);
      if (!first) return { detection: null, switched: false };
      this.follow(first.s, t);
      return { detection: first.d, switched: true };
    }

    const match = this.closest(bodies, f, t);
    if (!this.locked) {
      const raiser = this.raisedChallenger(bodies, match?.s ?? null, t);
      if (raiser) {
        this.follow(raiser.s, t);
        return { detection: raiser.d, switched: true };
      }
      if (!match && t - f.seenAt > this.cfg.switchAfterMs) {
        const next = this.largest(bodies);
        if (next) {
          this.follow(next.s, t);
          return { detection: next.d, switched: true };
        }
      }
    }
    if (!match) return { detection: null, switched: false };
    this.keep(f, match.s, t);
    return { detection: match.d, switched: false };
  }

  private follow(s: BodySignature, t: TimestampMs): void {
    this.followed = { x: s.x, y: s.y, size: s.size, seenAt: t };
    this.challenger = null;
  }

  private keep(f: Followed, s: BodySignature, t: TimestampMs): void {
    const k = 1 - Math.exp(-Math.max(0, t - f.seenAt) / this.cfg.sizeTauMs);
    f.size += (s.size - f.size) * k;
    f.x = s.x;
    f.y = s.y;
    f.seenAt = t;
  }

  private sameSize(a: number, b: number): boolean {
    const r = a > b ? a / b : b / a;
    return r <= this.cfg.sizeRatio;
  }

  /** The body nearest the followed person's last place, if any is close enough. */
  private closest<B extends { s: BodySignature }>(
    bodies: readonly B[],
    f: Followed,
    t: TimestampMs,
  ): B | null {
    const c = this.cfg;
    const gone = Math.max(0, t - f.seenAt) / 1000;
    const gate = Math.min(
      c.followGate + c.followSpeed * gone,
      Math.max(c.followGate, c.rejoinGate),
    );
    let best: B | null = null;
    let bestCost = Infinity;
    for (const b of bodies) {
      if (!this.sameSize(b.s.size, f.size)) continue;
      const cost = Math.hypot(b.s.x - f.x, b.s.y - f.y) / f.size;
      if (cost <= gate && cost < bestCost) {
        best = b;
        bestCost = cost;
      }
    }
    return best;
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
