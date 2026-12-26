/** What the twin needs to know about the guest in front of the camera. Pure. */
import type { BodySkeleton } from '@mp/game-kit';

const other: Readonly<Record<string, string>> = { left: 'right', right: 'left' };
const swapSide = (name: string) => name.replace(/^(left|right)/, (s) => other[s]!);

/** The guest as in a mirror: the twin faces them, so its left hand answers their right hand. */
export function mirrored(s: BodySkeleton): BodySkeleton {
  return {
    joints: Object.fromEntries(
      Object.entries(s.joints).map(([name, j]) => [swapSide(name), { ...j, x: -j.x }]),
    ) as unknown as BodySkeleton['joints'],
    face: s.face && { ...s.face, x: -s.face.x },
  };
}

/** Metres from shoulders to hips: what the camera's body lengths are worth. */
const torso = 0.5;
/** Smaller hops than this are the hips' own dance. */
const least = 0.07;

/**
 * How far the guest is off the floor. A dancer who comes nearer looks taller too, but slowly: only
 * what goes up quickly counts.
 */
export class Hop {
  private ground: number | null = null;

  /** `rise` in body lengths; the answer in metres. */
  advance(dt: number, rise: number): number {
    this.ground ??= rise;
    const slow = rise > this.ground ? 1.6 : 0.12;
    this.ground += (rise - this.ground) * (1 - Math.exp(-dt / slow));
    return Math.max(0, rise - this.ground - least) * torso;
  }
  reset(): void {
    this.ground = null;
  }
}

/** Seconds of lively dancing that light all three arches. */
export const fullAfter = 19;
/** Standing about is not dancing. */
const idle = 0.12;

/** Fills as the guest dances: a third for every arch. */
export class Power {
  value = 0;
  private arches = 0;

  /** `energy` is how lively the twin moves, 0 to 1. Returns the arch just lit (1 to 3), or 0. */
  advance(dt: number, energy: number): number {
    const lively = Math.max(0, energy - idle) / (1 - idle);
    this.value = Math.min(1, this.value + (Math.sqrt(lively) * dt) / fullAfter);
    const now = Math.floor(this.value * 3 + 1e-9);
    if (now <= this.arches) return 0;
    return (this.arches = now);
  }
  get stars(): number {
    return this.arches;
  }
  reset(): void {
    this.value = 0;
    this.arches = 0;
  }
}
