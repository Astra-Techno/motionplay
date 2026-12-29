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

/** Compact shirt/torso colour signature: 8-bin hue histogram + chromaticity + neutral share. */
export interface BodyAppearance {
  /** Normalized 8-bin hue histogram for saturated pixels (sums to 1 when chromatic pixels exist). */
  readonly hueBins: readonly number[];
  /** Mean chromaticity (r, g, b divided by r+g+b), lighting-tolerant. */
  readonly chroma: readonly [number, number, number];
  /** Share of low-saturation pixels (white / grey / black shirts), 0..1. */
  readonly neutralShare: number;
  /** Mean luminance of low-saturation pixels (0..1), to tell black shirts from white shirts. */
  readonly neutralLuma: number;
  /** Number of pixels sampled. */
  readonly samples: number;
}

const HUE_BINS = 8;
const MIN_SATURATION = 0.2;
const GRID_X = 8;
const GRID_Y = 8;
const MIN_VISIBILITY = 0.4;

/** Converts 0..255 RGB to { hue in [0,1), sat in [0,1], luma in [0,1] }. */
function rgbToHslQuick(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = max > 0 ? delta / max : 0; // HSV saturation separates pastel/vivid shirts better in dim rooms
  let h = 0;
  if (delta > 1e-5) {
    if (max === rn) h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / delta + 2) / 6;
    else h = ((rn - gn) / delta + 4) / 6;
  }
  return { h, s, l };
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

  const bins = new Array<number>(HUE_BINS).fill(0);
  let chromaR = 0;
  let chromaG = 0;
  let chromaB = 0;
  let chromatic = 0;
  let neutral = 0;
  let neutralLumaSum = 0;
  let samples = 0;

  for (let gy = 0; gy < GRID_Y; gy++) {
    const py = Math.round(y0 + ((y1 - y0) * (gy + 0.5)) / GRID_Y);
    for (let gx = 0; gx < GRID_X; gx++) {
      const px = Math.round(x0 + ((x1 - x0) * (gx + 0.5)) / GRID_X);
      const idx = (py * frame.width + px) * 4;
      const r = frame.data[idx]!;
      const g = frame.data[idx + 1]!;
      const b = frame.data[idx + 2]!;
      const sum = r + g + b;
      if (sum < 15) {
        // Very dark pixel (black shirt or deep shadow).
        neutral++;
        neutralLumaSum += 0;
        samples++;
        continue;
      }
      chromaR += r / sum;
      chromaG += g / sum;
      chromaB += b / sum;
      const hsl = rgbToHslQuick(r, g, b);
      if (hsl.s < MIN_SATURATION) {
        neutral++;
        neutralLumaSum += hsl.l;
      } else {
        chromatic++;
        const bin = Math.min(HUE_BINS - 1, Math.floor(hsl.h * HUE_BINS));
        bins[bin]! += hsl.s;
      }
      samples++;
    }
  }
  if (samples < 8) return null;
  const binSum = bins.reduce((a, b) => a + b, 0);
  const hueBins = binSum > 0 ? bins.map((v) => v / binSum) : bins;
  const denom = Math.max(1, samples);
  return {
    hueBins,
    chroma:
      chromatic > 0 ? [chromaR / denom, chromaG / denom, chromaB / denom] : [1 / 3, 1 / 3, 1 / 3],
    neutralShare: neutral / samples,
    neutralLuma: neutral > 0 ? neutralLumaSum / neutral : 0,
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
 * Combines hue histogram overlap (Bhattacharyya), chromaticity delta, and neutral shirt tone.
 */
export function appearanceDistance(a: BodyAppearance, b: BodyAppearance): number {
  const neutralDiff = Math.abs(a.neutralShare - b.neutralShare);
  const lumaDiff = Math.abs(a.neutralLuma - b.neutralLuma);
  // Both shirts mostly black/white/grey: compare brightness (black vs white shirt).
  if (a.neutralShare >= 0.65 && b.neutralShare >= 0.65) {
    return Math.min(1, neutralDiff * 0.4 + lumaDiff * 0.9);
  }
  // One coloured shirt, one neutral (black/white/grey) shirt: clearly distinct.
  if (Math.min(a.neutralShare, b.neutralShare) < 0.3 && Math.max(a.neutralShare, b.neutralShare) > 0.7) {
    return Math.min(1, 0.55 + neutralDiff * 0.45);
  }
  // Hue histogram Bhattacharyya distance (0 = identical distribution, 1 = disjoint).
  let bc = 0;
  for (let i = 0; i < Math.min(a.hueBins.length, b.hueBins.length); i++) {
    bc += Math.sqrt(Math.max(0, a.hueBins[i]! * b.hueBins[i]!));
  }
  const hueDist = Math.sqrt(Math.max(0, 1 - Math.min(1, bc)));
  const chromaDist = Math.min(
    1,
    Math.hypot(a.chroma[0] - b.chroma[0], a.chroma[1] - b.chroma[1], a.chroma[2] - b.chroma[2]) *
      2.2,
  );
  return Math.min(1, hueDist * 0.6 + chromaDist * 0.25 + neutralDiff * 0.15);
}
