/**
 * The bat, stick or anything long in the player's hands, as the camera found it beside the pose
 * (the Android app looks for it: `BatFinder.java`). Pure; time comes from the caller.
 *
 * The pose model knows the hands but not what they hold. The camera's finding is a line in the
 * picture, missing whenever the bat is behind the player, points at the camera or is a blur, and
 * sometimes wrong for one reading. This keeps the believable ones and says whether there is a bat.
 */
import type { TimestampMs } from '../types';
import type { BodyDetection } from './types';

/** What the camera found in the hands in one picture; x and y are shares of the picture. */
export interface HeldThing {
  readonly handle: { readonly x: number; readonly y: number };
  readonly tip: { readonly x: number; readonly y: number };
  /** 0 = nothing seen .. 1 = sure. */
  readonly sure: number;
  /** False until the camera has seen what is behind the player: before, no bat can be found. */
  readonly roomKnown: boolean;
}

export type BatLook =
  /** Nobody looks for a bat: a browser, or an older app on the phone. */
  | 'off'
  /** The player has to step aside once, so that the camera sees the room behind. */
  | 'room'
  /** Empty hands, as far as the camera can tell. */
  | 'none'
  | 'seen';

export interface BatReading {
  readonly t: TimestampMs;
  /** From the hands to the tip in the picture: the player's right, and up. One long. */
  readonly x: number;
  readonly y: number;
}

export interface BatState {
  readonly look: BatLook;
  /** The last seconds, oldest first; only what was believed. */
  readonly readings: readonly BatReading[];
}

/** So many readings within `presentMs` make a bat; it stays one for `keepMs` after the last. */
const presentCount = 3;
const presentMs = 1500;
const keepMs = 4000;
/** A bat turns this far (degrees) between two readings only in a swing: else see it twice. */
const jump = 65;
const agree = 35;

export function degreesBetween(
  a: Pick<BatReading, 'x' | 'y'>,
  b: Pick<BatReading, 'x' | 'y'>,
): number {
  return (Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y))) * 180) / Math.PI;
}

export class BatReader {
  private readings: BatReading[] = [];
  /** One that jumped, waiting for a second that agrees. */
  private doubt: BatReading | null = null;
  private lookedAt = -Infinity;
  private unknownSince: number | null = null;
  private seen = false;

  constructor(private readonly mirror = true) {}

  reset(): void {
    this.readings = [];
    this.doubt = null;
    this.unknownSince = null;
    this.seen = false;
  }

  /**
   * `quick`: the hands are moving fast, so the bat may be anywhere. `paceMs`: the usual time between
   * two readings; a slow camera gets the time for as many readings.
   */
  update(d: BodyDetection | null, t: TimestampMs, quick = false, paceMs = 0): void {
    this.readings = this.readings.filter((r) => t - r.t <= keepMs);
    const held = d?.held;
    if (held) {
      this.lookedAt = t;
      if (held.roomKnown) this.unknownSince = null;
      else this.unknownSince ??= t;
      const now = d && held.sure > 0 ? this.read(d, held, t) : null;
      if (now) this.believe(now, held.sure, quick);
    }
    const within = Math.max(presentMs, 6 * paceMs);
    const lately = this.readings.filter((r) => t - r.t <= within).length;
    if (lately >= presentCount) this.seen = true;
    else if (this.readings.length === 0) this.seen = false;
  }

  getState(t: TimestampMs): BatState {
    const look: BatLook =
      t - this.lookedAt > keepMs
        ? 'off'
        : this.seen
          ? 'seen'
          : this.unknownSince !== null && t - this.unknownSince > 600
            ? 'room'
            : 'none';
    return { look, readings: this.readings };
  }

  private read(d: BodyDetection, held: HeldThing, t: number): BatReading | null {
    const aspect = d.sourceHeight > 0 ? d.sourceWidth / d.sourceHeight : 1;
    const x = (held.tip.x - held.handle.x) * aspect * (this.mirror ? -1 : 1);
    const y = held.handle.y - held.tip.y;
    const n = Math.hypot(x, y);
    return n > 0.01 ? { t, x: x / n, y: y / n } : null;
  }

  private believe(now: BatReading, sure: number, quick: boolean): void {
    const last = this.readings.at(-1);
    const far = last !== undefined && now.t - last.t < 700 && degreesBetween(last, now) > jump;
    if (far && !quick && sure < 0.85) {
      const twice = this.doubt !== null && degreesBetween(this.doubt, now) < agree;
      if (!twice) {
        this.doubt = now;
        return;
      }
    }
    this.doubt = null;
    this.readings = [...this.readings, now];
  }
}
