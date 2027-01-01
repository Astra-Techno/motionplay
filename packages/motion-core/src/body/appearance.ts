/**
 * Lightweight, privacy-safe torso appearance signature for disambiguating similarly sized
 * people in a crowded room. Pure; operates on raw RGBA pixel buffers in memory only.
 * Nothing is stored on disk or uploaded, and signatures are discarded when a lock resets.
 */
import { BODY, type BodyDetection } from './types';

/** Normalized RGBA pixel buffer (matches Canvas/ImageData layout without needing DOM types). */
export interface PixelFrame {
  readonly data: Uint8ClampedArray | Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** Compact shirt/torso colour signature: 8 soft hue bins + chromaticity + neutral share. */
export interface BodyAppearance {
  /** Hue histogram of the coloured pixels (sums to 1, or all 0 without any); bin 0 is red. */
  readonly hueBins: readonly number[];
  /** Mean chromaticity (r, g, b divided by r+g+b) of the coloured pixels, lighting-tolerant. */
  readonly chroma: readonly [number, number, number];
  /** Share of grey (white / grey / black), 0..1; a pale pixel counts partly. */
  readonly neutralShare: number;
  /** Mean lightness of that grey share (0..1), to tell black shirts from white shirts. */
  readonly neutralLuma: number;
  /** Number of pixels sampled. */
  readonly samples: number;
}

const HUE_BINS = 8;
const GRID_X = 8;
const GRID_Y = 8;
const MIN_VISIBILITY = 0.4;
/** Below this saturation a pixel counts as grey, above `COLOURED` as coloured, between as both. */
const GREY = 0.05;
const COLOURED = 0.45;
/** The colour of a nearly black pixel is noise: it counts from this brightness on (0..255)... */
const DARK = 20;
/** ...and in full from here. */
const BRIGHT = 70;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Hue 0..1 of an RGB colour. */
function hueOf(r: number, g: number, b: number, max: number, delta: number): number {
  if (delta <= 0) return 0;
  if (max === r) return ((g - b) / delta + (g < b ? 6 : 0)) / 6;
  if (max === g) return ((b - r) / delta + 2) / 6;
  return ((r - g) / delta + 4) / 6;
}

/**
 * Samples the inner torso region (shoulders to hips, inset so background edges are excluded).
 * Returns null if torso joints are not visible or frame dimensions are invalid.
 */
export function extractTorsoAppearance(
  frame: PixelFrame,
  detection: BodyDetection,
): BodyAppearance | null {
  if (frame.width <= 0 || frame.height <= 0 || frame.data.length < frame.width * frame.height * 4) {
    return null;
  }
  const ls = detection.landmarks[BODY.leftShoulder];
  const rs = detection.landmarks[BODY.rightShoulder];
  const lh = detection.landmarks[BODY.leftHip];
  const rh = detection.landmarks[BODY.rightHip];
  if (
    !ls ||
    !rs ||
    !lh ||
    !rh ||
    Math.min(ls.visibility, rs.visibility, lh.visibility, rh.visibility) < MIN_VISIBILITY
  ) {
    return null;
  }
  const minX = Math.min(ls.x, rs.x, lh.x, rh.x);
  const maxX = Math.max(ls.x, rs.x, lh.x, rh.x);
  const minY = Math.min(ls.y, rs.y);
  const maxY = Math.max(lh.y, rh.y);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 0.02 || h < 0.02) return null;

  // Inset inward so arms and background walls behind the shoulders don't pollute the shirt colour.
  const x0 = Math.max(0, Math.floor((minX + w * 0.2) * frame.width));
  const x1 = Math.min(frame.width - 1, Math.ceil((maxX - w * 0.2) * frame.width));
  const y0 = Math.max(0, Math.floor((minY + h * 0.15) * frame.height));
  const y1 = Math.min(frame.height - 1, Math.ceil((maxY - h * 0.15) * frame.height));
  if (x1 <= x0 || y1 <= y0) return null;

  // `TorsoAppearance.java` does the same sums for the Android app. Both are checked against
  // android/app/src/test/resources/torso-colours.txt: change the two together.
  const bins = new Array<number>(HUE_BINS).fill(0);
  const chroma = [0, 0, 0];
  let coloured = 0;
  let neutral = 0;
  let neutralLuma = 0;
  const samples = GRID_X * GRID_Y;

  for (let gy = 0; gy < GRID_Y; gy++) {
    const py = Math.round(y0 + ((y1 - y0) * (gy + 0.5)) / GRID_Y);
    for (let gx = 0; gx < GRID_X; gx++) {
      const px = Math.round(x0 + ((x1 - x0) * (gx + 0.5)) / GRID_X);
      const idx = (py * frame.width + px) * 4;
      const r = frame.data[idx]!;
      const g = frame.data[idx + 1]!;
      const b = frame.data[idx + 2]!;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const saturation = max > 0 ? (max - min) / max : 0;
      // No hard line between grey and coloured: a little less light must not change the answer.
      const weight =
        clamp01((saturation - GREY) / (COLOURED - GREY)) * clamp01((max - DARK) / (BRIGHT - DARK));
      neutral += 1 - weight;
      neutralLuma += ((1 - weight) * (max + min)) / 510;
      if (weight <= 0) continue;
      coloured += weight;
      const sum = r + g + b;
      chroma[0]! += (weight * r) / sum;
      chroma[1]! += (weight * g) / sum;
      chroma[2]! += (weight * b) / sum;
      // Each pixel is shared by the three nearest hues, and the last one is next to the first, so
      // a small shift in hue is a small change everywhere on the circle.
      const at = hueOf(r, g, b, max, max - min) * HUE_BINS;
      const near = Math.floor(at + 0.5);
      const d = at - near;
      bins[(near + HUE_BINS - 1) % HUE_BINS]! += (weight * (0.5 - d) * (0.5 - d)) / 2;
      bins[near % HUE_BINS]! += weight * (0.75 - d * d);
      bins[(near + 1) % HUE_BINS]! += (weight * (0.5 + d) * (0.5 + d)) / 2;
    }
  }
  return {
    hueBins: coloured > 0 ? bins.map((v) => v / coloured) : bins,
    chroma:
      coloured > 0
        ? [chroma[0]! / coloured, chroma[1]! / coloured, chroma[2]! / coloured]
        : [1 / 3, 1 / 3, 1 / 3],
    neutralShare: neutral / samples,
    neutralLuma: neutral > 0 ? neutralLuma / neutral : 0,
    samples,
  };
}

/**
 * Exponentially blends a new appearance observation into a tracked one so the lock adapts
 * smoothly to slight lighting shifts without drifting onto a passer-by.
 */
export function blendAppearance(
  prev: BodyAppearance,
  next: BodyAppearance,
  alpha = 0.08,
): BodyAppearance {
  const k = Math.min(1, Math.max(0, alpha));
  const inv = 1 - k;
  const hueBins = prev.hueBins.map((v, i) => v * inv + (next.hueBins[i] ?? 0) * k);
  const sum = hueBins.reduce((a, b) => a + b, 0);
  return {
    hueBins: sum > 0 ? hueBins.map((v) => v / sum) : hueBins,
    chroma: [
      prev.chroma[0] * inv + next.chroma[0] * k,
      prev.chroma[1] * inv + next.chroma[1] * k,
      prev.chroma[2] * inv + next.chroma[2] * k,
    ],
    neutralShare: prev.neutralShare * inv + next.neutralShare * k,
    neutralLuma: prev.neutralLuma * inv + next.neutralLuma * k,
    samples: next.samples,
  };
}

/**
 * Normalized clothing colour distance in [0, 1]: 0 = identical, 1 = completely different.
 * The coloured part of both shirts is compared by hue and chromaticity, the grey part by its
 * brightness, and what is coloured on one and grey on the other counts as different. The three
 * shares add up to 1, so there is no step anywhere between them.
 */
export function appearanceDistance(a: BodyAppearance, b: BodyAppearance): number {
  let bc = 0;
  for (let i = 0; i < Math.min(a.hueBins.length, b.hueBins.length); i++) {
    bc += Math.sqrt(Math.max(0, a.hueBins[i]! * b.hueBins[i]!));
  }
  // Hue histogram Bhattacharyya distance (0 = identical distribution, 1 = disjoint).
  const hue = Math.sqrt(Math.max(0, 1 - Math.min(1, bc)));
  const chroma = Math.min(
    1,
    Math.hypot(a.chroma[0] - b.chroma[0], a.chroma[1] - b.chroma[1], a.chroma[2] - b.chroma[2]) *
      2.2,
  );
  const bothColoured = Math.min(1 - a.neutralShare, 1 - b.neutralShare);
  const bothGrey = Math.min(a.neutralShare, b.neutralShare);
  return clamp01(
    bothColoured * (hue * 0.7 + chroma * 0.3) +
      bothGrey * Math.abs(a.neutralLuma - b.neutralLuma) +
      Math.abs(a.neutralShare - b.neutralShare) * 0.85,
  );
}

/** What a shirt says about a person. "No colour" is `unknown`, which is never a match. */
export type ColourVerdict = 'same' | 'different' | 'unclear' | 'unknown';

/** Up to this distance a shirt counts as the same one in other light. */
export const COLOUR_SAME = 0.34;
/** From this distance on it is another shirt. */
export const COLOUR_DIFFERENT = 0.5;

export function compareColour(
  known: BodyAppearance | null | undefined,
  seen: BodyAppearance | null | undefined,
): ColourVerdict {
  if (!known || !seen) return 'unknown';
  const d = appearanceDistance(known, seen);
  return d <= COLOUR_SAME ? 'same' : d >= COLOUR_DIFFERENT ? 'different' : 'unclear';
}
