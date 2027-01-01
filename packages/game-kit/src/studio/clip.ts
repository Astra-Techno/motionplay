/**
 * What a recorded clip is made of: the file format this browser can write, the size this device can
 * manage, and what stands where in the picture. Pure, so that it can be tested without a recorder.
 */
import { BRAND } from '../brand';

export interface ClipFormat {
  readonly mime: string;
  readonly extension: 'mp4' | 'webm';
}

/** MP4 first: phones and messengers play it everywhere. Not every WebView can write it. */
const formats: readonly ClipFormat[] = [
  { mime: 'video/mp4;codecs="avc1.42E01F,mp4a.40.2"', extension: 'mp4' },
  { mime: 'video/mp4;codecs="avc1.42E01F,opus"', extension: 'mp4' },
  { mime: 'video/webm;codecs="h264,opus"', extension: 'webm' },
  { mime: 'video/webm;codecs="vp8,opus"', extension: 'webm' },
  { mime: 'video/webm;codecs="vp9,opus"', extension: 'webm' },
  { mime: 'video/webm', extension: 'webm' },
  { mime: 'video/mp4', extension: 'mp4' },
];

/** The best format this browser says it can write; null when it can't record at all. */
export function chooseFormat(
  supported: ((mime: string) => boolean) | null = typeof MediaRecorder === 'undefined'
    ? null
    : (mime) => MediaRecorder.isTypeSupported(mime),
): ClipFormat | null {
  return (supported && formats.find((f) => supported(f.mime))) ?? null;
}

export interface ClipSize {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly bitsPerSecond: number;
}
/** Short side, pictures a second and bits a second, best first. */
const levels = [
  [720, 30, 5_000_000],
  [540, 24, 3_000_000],
  [360, 20, 1_600_000],
] as const;

/**
 * The size of a clip: upright on an upright screen, and smaller on a device that is already busy.
 * `fps`: pictures the game draws now; `trackingHz`: readings of the player (0 without a camera).
 * Following the player goes first: a sharp video of a twin that lags behind is worth nothing.
 */
export function chooseSize(
  screen: { readonly width: number; readonly height: number },
  now: { readonly fps: number; readonly trackingHz: number },
): ClipSize {
  const slowReadings = now.trackingHz > 0 && now.trackingHz < 10;
  const level = now.fps >= 40 && !slowReadings ? 0 : now.fps >= 20 && !slowReadings ? 1 : 2;
  const [short, fps, bitsPerSecond] = levels[level]!;
  // Video wants even sides; the shape follows the screen, but never thinner than 9 to 16.
  const shape = Math.max(9 / 16, Math.min(16 / 9, screen.width / Math.max(1, screen.height)));
  const even = (v: number) => Math.round(v / 2) * 2;
  return shape >= 1
    ? { width: even(short * shape), height: short, fps, bitsPerSecond }
    : { width: short, height: even(short / shape), fps, bitsPerSecond };
}

export type Box = readonly [x: number, y: number, width: number, height: number];
/** The part of a picture that fills a frame of another shape, cut evenly at the edges. */
export function cover(
  picture: { readonly width: number; readonly height: number },
  frame: { readonly width: number; readonly height: number },
): Box {
  const scale = Math.max(frame.width / picture.width, frame.height / picture.height);
  const [w, h] = [frame.width / scale, frame.height / scale];
  return [(picture.width - w) / 2, (picture.height - h) / 2, w, h];
}

/** motionplay-dance-2027-01-08-1605.mp4: no name, no place, only the time. */
export function clipName(label: string, at: Date, format: ClipFormat): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const safe = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${BRAND.file}-${safe}-${day}-${two(at.getHours())}${two(at.getMinutes())}.${format.extension}`;
}
