/**
 * The film of how a picture was painted: which stroke is where at which moment. The strokes come in
 * their real order and pace, pauses are cut out, and all of it is squeezed into the wished length.
 * Pure.
 */
import { POINT_FLOATS, type ArtworkStroke } from '../core/types';

export type FilmLength = 15 | 30 | 60 | 'all';
type Line = Pick<ArtworkStroke, 'points'>;

/** Longest pause that stays, ms. */
const PAUSE = 260;
/** Seconds of empty canvas before the first stroke. */
const LEAD = 0.4;
/** Seconds of the finished picture. */
export const HOLD = 2;
/** A short doodle is never stretched further than this; its film is shorter instead. */
const SLOWEST = 0.6;
/** Seconds: the longest film, so that it still fits into the device's memory. */
export const LONGEST = 300;
/** Bytes of the largest film. The app takes 200 MB at most. */
const MOST_BYTES = 140 * 1024 * 1024;

export interface FilmPlan {
  /** Length of the film. */
  readonly seconds: number;
  /** From here on nothing is painted any more. */
  readonly paintedAt: number;
  /** How many times faster than it was painted. */
  readonly speed: number;
  /** Film seconds of every point, stroke by stroke. */
  readonly times: readonly Float32Array[];
}

export function planFilm(strokes: readonly Line[], length: FilmLength | number): FilmPlan {
  // Real times, in ms. A stroke that was placed by the program may carry any time: then it follows
  // the one before it.
  let before = -Infinity;
  const real = strokes.map(({ points }) => {
    const n = Math.floor(points.length / POINT_FLOATS);
    const t = new Float64Array(n);
    let last = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = points[i * POINT_FLOATS + 4]!;
      last = t[i] = Number.isFinite(v) ? Math.max(last, v) : Math.max(last, 0);
    }
    const end = t[n - 1] ?? 0;
    if (end < before - 60) {
      const late = before - t[0]!;
      for (let i = 0; i < n; i++) t[i]! += late;
    }
    before = Math.max(before, t[n - 1] ?? before);
    return t;
  });

  // Where nobody painted: cut down to a breath.
  const all = new Float64Array(real.reduce((n, t) => n + t.length, 0));
  let at = 0;
  for (const t of real) {
    all.set(t, at);
    at += t.length;
  }
  all.sort();
  const cuts: { readonly from: number; readonly cut: number }[] = [];
  let cut = all[0] ?? 0;
  for (let i = 1; i < all.length; i++) {
    const gap = all[i]! - all[i - 1]!;
    if (gap <= PAUSE) continue;
    cut += gap - PAUSE;
    cuts.push({ from: all[i]!, cut });
  }
  const shortened = (t: number): number => {
    let [lo, hi] = [0, cuts.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cuts[mid]!.from <= t) lo = mid + 1;
      else hi = mid;
    }
    return t - (lo ? cuts[lo - 1]!.cut : (all[0] ?? 0));
  };
  const total = all.length ? shortened(all[all.length - 1]!) / 1000 : 0;

  const most = length === 'all' ? LONGEST : length;
  const room = Math.max(1, most - LEAD - HOLD);
  const speed = total ? Math.max(length === 'all' ? 1 : SLOWEST, total / room) : 1;
  const paintedAt = LEAD + total / speed;
  const times = real.map((t) => Float32Array.from(t, (v) => LEAD + shortened(v) / 1000 / speed));
  return { seconds: Math.min(most, paintedAt + HOLD), paintedAt, speed, times };
}

/** Points of a stroke that are painted by now, going on from an earlier count. */
export function pointsBy(times: Float32Array, second: number, from = 0): number {
  let n = from;
  while (n < times.length && times[n]! <= second) n++;
  return n;
}

export interface FilmFormat {
  readonly mime: string;
  readonly extension: 'mp4' | 'webm';
}
const mp4: readonly FilmFormat[] = [
  { mime: 'video/mp4;codecs="avc1.42E01F,mp4a.40.2"', extension: 'mp4' },
  { mime: 'video/mp4;codecs="avc1.42E01F,opus"', extension: 'mp4' },
];
const vp9: FilmFormat = { mime: 'video/webm;codecs="vp9,opus"', extension: 'webm' };
const vp8: FilmFormat = { mime: 'video/webm;codecs="vp8,opus"', extension: 'webm' };
const rest: readonly FilmFormat[] = [
  { mime: 'video/webm', extension: 'webm' },
  { mime: 'video/mp4', extension: 'mp4' },
];
/** The best format this browser says it can write; VP9 only where the device has the strength. */
export function filmFormat(
  supported: (mime: string) => boolean,
  strong: boolean,
): FilmFormat | null {
  const list = [...mp4, ...(strong ? [vp9, vp8] : [vp8, vp9]), ...rest];
  return list.find((f) => supported(f.mime)) ?? null;
}

export interface FilmSize {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly bitsPerSecond: number;
}
/** 1080 lines where the canvas has them and the device is strong, else 720. */
export function filmSize(
  canvas: { readonly width: number; readonly height: number },
  strong: boolean,
  seconds: number,
): FilmSize {
  const short = strong && Math.min(canvas.width, canvas.height) >= 1000 ? 1080 : 720;
  const shape = Math.max(9 / 16, Math.min(16 / 9, canvas.width / Math.max(1, canvas.height)));
  const long = Math.round((short * Math.max(shape, 1 / shape)) / 2) * 2;
  const wide = shape >= 1;
  // Thin glowing lines on dark ground need more than a face does.
  const wish = short === 1080 ? 12_000_000 : 7_000_000;
  const bitsPerSecond = Math.round(Math.min(wish, (MOST_BYTES * 8) / Math.max(1, seconds)));
  return { width: wide ? long : short, height: wide ? short : long, fps: 30, bitsPerSecond };
}
