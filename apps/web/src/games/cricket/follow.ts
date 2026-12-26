/**
 * The batter holds his bat the way the player holds theirs, while he waits for the ball. Pure.
 *
 * The camera says about 7 to 20 times a second where the bat points in its flat picture, now and
 * then not at all. Copying that would make the bat twitch, so the bat on the screen is pulled
 * towards the last reading like on a spring: it always moves, and stops, softly. How far the bat
 * leans to or from the camera is not in the picture; a lifted bat goes back behind the batter.
 */
import type { BatState } from '@mp/game-kit';
import type { P } from './strokes';

/** How stiff the spring is (a second): 63 % of the way in about 150 ms, and never past it. */
const pull = 13;
/** A change smaller than this (as a length on the unit circle) is only the reading's noise. */
const still = 0.09;
/** Coming to the player's bat, and back to his own way of waiting. */
const joinMs = 450;
const leaveMs = 700;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** From the flat picture to the batter's space: x to the off side, y up, z to the bowler. */
export function heldAs(x: number, y: number): P {
  const back = 0.16 + 0.45 * clamp01(y + 0.4);
  const k = Math.sqrt(1 - back * back);
  return [x * k, y * k, -back];
}

export class BatFollower {
  /** 0 = he waits in his own way .. 1 = his bat is where the player's is. */
  weight = 0;
  private at: [number, number, number] = [0.02, -0.98, -0.16];
  private speed: [number, number, number] = [0, 0, 0];
  private target: P = [0.02, -0.98, -0.16];
  private aim: { x: number; y: number } | null = null;

  /** `mirrored`: the batter stands left-handed. */
  update(ms: number, bat: BatState | null | undefined, mirrored: boolean): void {
    const last = bat?.look === 'seen' ? bat.readings.at(-1) : undefined;
    this.weight = clamp01(this.weight + (last ? ms / joinMs : -ms / leaveMs));
    if (last) {
      const x = mirrored ? -last.x : last.x;
      if (!this.aim || Math.hypot(x - this.aim.x, last.y - this.aim.y) > still) {
        this.aim = { x, y: last.y };
        this.target = heldAs(x, last.y);
        if (this.weight <= ms / joinMs) {
          // Nothing of this bat was drawn yet: begin where it is.
          this.at = [...this.target];
          this.speed = [0, 0, 0];
        }
      }
    } else if (this.weight === 0) this.aim = null;
    // A critically damped spring, in steps small enough for any frame rate.
    for (let left = Math.min(ms, 200); left > 0; left -= 8) {
      const dt = Math.min(8, left) / 1000;
      for (let i = 0; i < 3; i++) {
        const force = pull * pull * (this.target[i]! - this.at[i]!) - 2 * pull * this.speed[i]!;
        this.speed[i]! += force * dt;
        this.at[i]! += this.speed[i]! * dt;
      }
    }
  }

  /** From the hands to the tip, one long. */
  get direction(): P {
    const [x, y, z] = this.at;
    const n = Math.hypot(x, y, z) || 1;
    return [x / n, y / n, z / n];
  }
}
