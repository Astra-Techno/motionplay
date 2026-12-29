/** The artwork as a picture file on this device. Buttons and hands are never in it. */
import type { Game } from '@mp/game-kit';
import type { Background } from '../render/background';
import type { Display } from '../render/display';
import type { Painting } from '../render/painting';
import type { Press } from '../render/press';
import { bytesToCanvas } from './canvas';

export interface PictureJob {
  readonly press: Press;
  readonly painting: Painting;
  /** From the back to the front. */
  readonly displays: readonly Display[];
  readonly ground: Background;
  readonly now: number;
  readonly format: 'png' | 'jpeg';
  readonly game: Game;
}

/** paint-your-world-2026-12-31-1805.png: no name, only the time. */
export function pictureName(at: Date, format: 'png' | 'jpeg'): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const time = `${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
  return `paint-your-world-${day}-${time}.${format === 'png' ? 'png' : 'jpg'}`;
}

export async function takePicture(
  job: Omit<PictureJob, 'format' | 'game'>,
): Promise<HTMLCanvasElement> {
  const { press, painting, displays, ground, now } = job;
  const { width, height } = painting.shown;
  const out = press.picture('pw export', width, height, true);
  try {
    ground.compose(out, now);
    for (const display of displays) display.compose(out, now);
    return bytesToCanvas(await press.read(out), width, height);
  } finally {
    out.dispose();
  }
}

/** Where it went, in words; '' when it could not be saved. */
export async function savePicture(job: PictureJob): Promise<string> {
  const canvas = await takePicture(job);
  const mime = `image/${job.format}`;
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, mime, 0.94));
  if (!blob) return '';
  const { width, height } = canvas;
  const name = pictureName(new Date(), job.format);
  const saved = await job.game.studio.save({ blob, name, mime, seconds: 0, width, height });
  return saved.ok ? (saved.where ?? 'gallery') : '';
}
