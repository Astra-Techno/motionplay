/**
 * The one sign that counts while a round runs: the forearms crossed in an X in front of the chest,
 * held still. No game has it as a move: hands above the head are a set in Wall Volley, a charge in
 * Motion Warriors and an answer in Brain Jump; both hands at the face are a guard; folded arms and
 * hands on a bat do not cross above the elbows. Pure.
 */
import type { BodyState } from '@mp/motion-core';
import { PX } from './pointer';

export const PAUSE_HOLD_MS = 1500;
/** After a pause, or when a round has just begun. */
const REST_MS = 2000;
/** The wrists may drift, but not wave (body units a second). */
const STILL = 1.6;

interface P {
  readonly x: number;
  readonly y: number;
}
const turn = (a: P, b: P, c: P): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const meet = (a: P, b: P, c: P, d: P): boolean =>
  turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

export function armsCrossed(body: BodyState): boolean {
  const j = body.hint === 'ok' ? body.joints : null;
  if (!j || body.raised || body.bothRaised) return false;
  const { leftShoulder: ls, rightShoulder: rs, leftElbow: le, rightElbow: re } = j;
  const { leftWrist: lw, rightWrist: rw } = j;
  if (![ls, rs, le, re, lw, rw].every((p) => p.visible)) return false;
  // Facing the screen, each elbow on its own side: a mixed-up left and right is no X.
  if ((rs.x - ls.x) / PX < 0.4 || re.x - le.x < 0.25 * PX) return false;
  const shoulders = (ls.y + rs.y) / 2;
  for (const [w, e] of [
    [lw, le],
    [rw, re],
  ] as const) {
    const height = (w.y - shoulders) / PX;
    // Folded arms lie flat; these point up. Not in front of the face, not in the lap.
    if (height < -0.5 || height > 0.5 || (e.y - w.y) / PX < 0.16) return false;
  }
  return (lw.x - rw.x) / PX > 0.14 && meet(le, lw, re, rw);
}

export class PauseSign {
  private ms = 0;
  private rest = 0;
  private used = false;
  private at: P | null = null;
  private t = -Infinity;
  private speed = 0;

  get progress(): number {
    return Math.min(1, this.ms / PAUSE_HOLD_MS);
  }
  reset(rest = REST_MS): void {
    this.ms = 0;
    this.used = false;
    this.rest = rest;
    this.at = null;
  }
  /** True once, when the sign was held long enough. */
  update(body: BodyState, dtMs: number): boolean {
    this.rest = Math.max(0, this.rest - dtMs);
    const on = armsCrossed(body) && this.still(body, dtMs);
    if (!on) {
      this.ms = Math.max(0, this.ms - dtMs * 3);
      if (this.ms === 0) this.used = false;
      return false;
    }
    if (this.used || this.rest > 0) return false;
    this.ms += dtMs;
    if (this.ms < PAUSE_HOLD_MS) return false;
    this.ms = 0;
    this.used = true;
    return true;
  }
  private still(body: BodyState, dtMs: number): boolean {
    const j = body.joints!;
    const now = {
      x: (j.leftWrist.x + j.rightWrist.x) / 2,
      y: (j.leftWrist.y + j.rightWrist.y) / 2,
    };
    const before = this.at;
    if (body.timestampMs !== this.t || !before) {
      const dt = before ? body.timestampMs - this.t : 0;
      this.speed =
        before && dt > 0 ? Math.hypot(now.x - before.x, now.y - before.y) / PX / (dt / 1000) : 0;
      this.at = now;
      this.t = body.timestampMs;
    } else this.speed = Math.max(0, this.speed - dtMs / 200); // nothing new: calmer by itself
    return this.speed < STILL;
  }
}
