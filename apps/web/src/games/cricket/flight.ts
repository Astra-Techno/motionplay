/**
 * Where the ball is. Pure. The batter stands at z = 0 and looks along +z at the bowler; x is to
 * their right, y up. One unit is about 0.7 m: the figures are drawn large for a TV across the room,
 * and the pitch is shorter than a real one, so the bowler is easy to see.
 */
import type { BodySide } from '@mp/game-kit';

export interface Vec {
  x: number;
  y: number;
  z: number;
}

/** Where the bowler lets go, where the ball bounces, and where the bat should meet it. */
export const releaseAt: Vec = { x: 0.6, y: 2.95, z: 12.5 };
export const bounceZ = 4.2;
export const contactAt: Vec = { x: 0.42, y: 1.05, z: 1.1 };
export const ballRadius = 0.11;

/** A real pitch, from crease to crease: what a ball's speed on the screen is worked out from. */
const pitchMetres = 17.7;
export const kmh = (flightMs: number): number => Math.round((pitchMetres / flightMs) * 3600);

/** The ball eases off as it reaches the bat, so a swing seen a moment later still meets it. */
const easeFromMs = -220;
const easeToMs = 380;
const nearSpeed = 0.0034; // metres per ms beside the bat
const pastSpeed = 0.009;

/**
 * The ball hangs in front of the bat for `forMs`, or the batter would have to hit it behind him,
 * and then goes on as if it had only just come. It slows down and speeds up, without a jump.
 */
const hangs = 110;
const waited = (ms: number, forMs: number): number =>
  ms < forMs ? hangs * (1 - Math.exp(-ms / hangs)) : hangs + easeOut(ms - forMs);
const easeOut = (ms: number): number => ms - hangs * (1 - Math.exp(-ms / hangs));

/**
 * The ball `ms` after it should be hit (minus: before), when it left the hand `flightMs` earlier.
 * For a left-hander everything is the mirror image. `waitMs`: with a slow camera the ball waits so
 * much longer in front of the bat, because the swing is seen later.
 */
export function delivery(ms: number, flightMs: number, side: BodySide, waitMs = 0): Vec {
  if (waitMs > 0 && ms > 0) ms = waited(ms, easeToMs + waitMs);
  const m = side === 'right' ? 1 : -1;
  const near = contactAt.z - nearSpeed * easeFromMs;
  let z: number;
  if (ms < easeFromMs) {
    // From the hand to the slow stretch in the time that is left, without a jump in speed.
    const total = flightMs + easeFromMs;
    const u = Math.max(0, (ms + flightMs) / total);
    const far = releaseAt.z - near;
    // Even speed at first, then easing to the speed beside the bat at the very end.
    const b = (1 - (nearSpeed * total) / far) / 5;
    z = releaseAt.z - far * ((1 + b) * u - b * u ** 6);
  } else if (ms <= easeToMs) z = contactAt.z - nearSpeed * ms;
  else z = contactAt.z - nearSpeed * easeToMs - pastSpeed * (ms - easeToMs);
  const along = (releaseAt.z - z) / (releaseAt.z - contactAt.z);
  const x = releaseAt.x + (contactAt.x - releaseAt.x) * along;
  return { x: x * m, y: heightAt(z), z };
}

/** Down from the hand to the bounce, then up to the bat and over a little top. */
function heightAt(z: number): number {
  if (z >= bounceZ) {
    const u = (releaseAt.z - z) / (releaseAt.z - bounceZ);
    return ballRadius + (releaseAt.y - ballRadius) * (1 - u * u * 0.75 - u * 0.25);
  }
  const d = bounceZ - z;
  const reach = bounceZ - contactAt.z;
  // Highest a little behind the bat.
  const top = reach + 0.8;
  const h = (contactAt.y - ballRadius) / (1 - ((reach - top) / top) ** 2);
  return Math.max(ballRadius, ballRadius + h * (1 - ((d - top) / top) ** 2));
}

/** A hit ball: from where the bat met it, `turn` degrees to the right of straight. */
export interface Shot {
  readonly from: Vec;
  readonly turn: number;
  /** Degrees above the ground. */
  readonly loft: number;
  /** How far it goes, in metres. */
  readonly far: number;
}
/** The rope: an ellipse round the middle of the field. */
export const rope = { z: 8, across: 50, along: 43 } as const;
const gravity = 9.8;

export function shotAt(s: Shot, seconds: number): Vec {
  const t = Math.max(0, seconds);
  const a = (s.turn * Math.PI) / 180;
  const up = (s.loft * Math.PI) / 180;
  let out: number, y: number;
  if (s.loft >= 20) {
    // Through the air: as fast as it takes to land that far away, and gone after that.
    const v = Math.sqrt((s.far * gravity) / Math.sin(2 * up));
    out = v * Math.cos(up) * t;
    y = Math.max(ballRadius, s.from.y + v * Math.sin(up) * t - (gravity / 2) * t * t);
  } else {
    // Along the ground: a few low bounces, slowing down evenly.
    const last = 1.2 + s.far / 26;
    const u = Math.min(1, t / last);
    out = s.far * (1 - (1 - u) ** 2);
    const fade = Math.exp(-t * 2.6);
    y = ballRadius + Math.abs(Math.cos(t * 5.5)) * (s.from.y - ballRadius) * fade;
  }
  return { x: s.from.x + Math.sin(a) * out, y, z: s.from.z + Math.cos(a) * out };
}
