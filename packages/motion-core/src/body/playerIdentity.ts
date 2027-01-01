/**
 * Who the player of this session is, as far as a body tells: a made-up id, the shirt's coarse
 * colour, how large they look, a few proportions and where they stand. Worked out from the pose and
 * 64 pixels of the shirt, kept in memory only. No face, no picture, nothing that names a person.
 */
import { blendAppearance, compareColour, type BodyAppearance } from './appearance';
import { aspectOf } from './personMatch';
import { BODY, type BodyDetection } from './types';

/** Lengths as a share of the torso; null until they were seen. */
export interface BodyProportions {
  readonly shoulders: number | null;
  readonly hips: number | null;
  readonly legs: number | null;
}

export interface PlayerIdentity {
  /** Made up for this session, like "p3". */
  readonly id: string;
  /** Average of several readings; null when the camera gives no colours. */
  readonly appearance: BodyAppearance | null;
  /** How many readings are in that average. */
  readonly samples: number;
  /** Torso length as a share of the picture's height, at the spot. */
  readonly size: number;
  readonly proportions: BodyProportions;
  /** The usual spot (middle of the shoulders, x times the aspect), and the picture's shape then. */
  readonly home: { readonly x: number; readonly y: number; readonly aspect: number } | null;
}

/**
 * `sure`: this is the player. `unsure`: they are hidden or cannot be told apart right now.
 * `lost`: gone for longer, or nobody is known yet.
 */
export type PlayerCertainty = 'sure' | 'unsure' | 'lost';

const noProportions: BodyProportions = Object.freeze({ shoulders: null, hips: null, legs: null });
/** So many readings make up the first average of the shirt. */
const firstSamples = 8;
/** After that the colour follows the light this slowly. */
const colourTauMs = 15_000;
const shapeTauMs = 3000;

export const newIdentity = (id: string, size: number): PlayerIdentity => ({
  id,
  appearance: null,
  samples: 0,
  size,
  proportions: noProportions,
  home: null,
});

/** One reading that certainly shows the player, `dt` after the last one. */
export function learnIdentity(
  who: PlayerIdentity,
  d: BodyDetection,
  dt: number,
  minVisibility: number,
): PlayerIdentity {
  const seen = d.appearance;
  let { appearance, samples } = who;
  // A reading that does not fit is not learned: it may be a hand, a shadow or somebody in front.
  if (seen && (samples < 3 || compareColour(appearance, seen) !== 'different')) {
    const k = samples < firstSamples ? 1 / (samples + 1) : 1 - Math.exp(-dt / colourTauMs);
    appearance = appearance ? blendAppearance(appearance, seen, k) : seen;
    samples++;
  }
  const now = proportionsOf(d, minVisibility);
  const k = 1 - Math.exp(-dt / shapeTauMs);
  const mix = (a: number | null, b: number | null) =>
    a === null ? b : b === null ? a : a + (b - a) * k;
  return {
    ...who,
    appearance,
    samples,
    proportions: {
      shoulders: mix(who.proportions.shoulders, now.shoulders),
      hips: mix(who.proportions.hips, now.hips),
      legs: mix(who.proportions.legs, now.legs),
    },
  };
}

export function proportionsOf(d: BodyDetection, minVisibility: number): BodyProportions {
  const aspect = aspectOf(d);
  const at = (i: number) => {
    const p = d.landmarks[i];
    return p && p.visibility >= minVisibility ? { x: p.x * aspect, y: p.y } : null;
  };
  const ls = at(BODY.leftShoulder),
    rs = at(BODY.rightShoulder),
    lh = at(BODY.leftHip),
    rh = at(BODY.rightHip),
    la = at(BODY.leftAnkle),
    ra = at(BODY.rightAnkle);
  if (!ls || !rs || !lh || !rh) return noProportions;
  const hip = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const torso = Math.hypot((ls.x + rs.x) / 2 - hip.x, (ls.y + rs.y) / 2 - hip.y);
  if (!(torso > 0)) return noProportions;
  return {
    shoulders: Math.hypot(ls.x - rs.x, ls.y - rs.y) / torso,
    hips: Math.hypot(lh.x - rh.x, lh.y - rh.y) / torso,
    legs:
      la && ra ? Math.hypot((la.x + ra.x) / 2 - hip.x, (la.y + ra.y) / 2 - hip.y) / torso : null,
  };
}

/**
 * 0 when two bodies are built alike, 1 when they clearly are not. Somebody who turns or squats looks
 * narrower or shorter, so only what is larger than known counts for the widths, and legs count less
 * when they look short.
 */
export function shapeGap(known: BodyProportions, seen: BodyProportions): number {
  const wider = (a: number | null, b: number | null) =>
    a !== null && b !== null && a > 0 ? Math.max(0, b / a - 1.1) / 0.5 : 0;
  const legs =
    known.legs !== null && seen.legs !== null && known.legs > 0 && seen.legs > 0
      ? Math.max(0, seen.legs / known.legs - 1.08) / 0.35 +
        Math.max(0, known.legs / seen.legs - 1.2) / 0.7
      : 0;
  return Math.min(
    1,
    Math.max(wider(known.shoulders, seen.shoulders), wider(known.hips, seen.hips), legs),
  );
}
