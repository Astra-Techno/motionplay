/**
 * Records the game's picture and its sound into a clip. The picture is drawn once more on a canvas
 * of the clip's own size, with the MotionPlay name in the corner. Nothing leaves the device: the
 * clip is a file in memory until somebody saves it, and gone when it is thrown away.
 */
import { BRAND } from '../brand';
import { clipName, cover, type ClipFormat, type ClipSize } from './clip';

export interface Clip {
  readonly blob: Blob;
  readonly name: string;
  readonly mime: string;
  readonly seconds: number;
  readonly width: number;
  readonly height: number;
}

/** Draws a name over every picture of the clip. */
export type PaintBrand = (
  ctx: CanvasRenderingContext2D,
  size: { readonly width: number; readonly height: number },
) => void;

export interface RecorderOptions {
  readonly picture: HTMLCanvasElement;
  readonly sound: MediaStream | null;
  readonly format: ClipFormat;
  readonly size: ClipSize;
  /** For the file's name, and beside the brand in the picture. */
  readonly label: string;
  /** Another name in the corner than the usual one. */
  readonly brand?: PaintBrand | undefined;
  readonly now?: () => number;
}

export interface ClipRecorder {
  start(): void;
  /** Right after the game has drawn, in the same turn: later the picture may be gone. */
  drawn(): void;
  /** Ends the clip; null when nothing was recorded. */
  stop(): Promise<Clip | null>;
  /** Throws away what was recorded. */
  cancel(): void;
  readonly seconds: number;
}

export function paintBrand(
  ctx: CanvasRenderingContext2D,
  size: { width: number; height: number },
  label: string,
): void {
  const u = Math.min(size.width, size.height) / 100;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';
  const [x, y] = [size.width - 4 * u, size.height - 4.4 * u];
  ctx.shadowColor = 'rgba(12, 6, 34, 0.75)';
  ctx.shadowBlur = 1.6 * u;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${5.2 * u}px 'MP Display', system-ui, sans-serif`;
  ctx.fillText(BRAND.name, x, y - 3.6 * u);
  ctx.fillStyle = '#ffd23f';
  ctx.font = `700 ${3 * u}px 'MP Text', system-ui, sans-serif`;
  ctx.fillText(label, x, y);
  ctx.restore();
}

export function createClipRecorder(o: RecorderOptions): ClipRecorder {
  const now = o.now ?? (() => performance.now());
  const canvas = document.createElement('canvas');
  canvas.width = o.size.width;
  canvas.height = o.size.height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const every = 1000 / o.size.fps;
  let startedAt = 0;
  let next = 0;
  let seconds = 0;
  let recorder: MediaRecorder | null = null;
  let parts: Blob[] = [];
  let stream: MediaStream | null = null;

  const draw = (): void => {
    const [x, y, w, h] = cover(o.picture, canvas);
    ctx.drawImage(o.picture, x, y, w, h, 0, 0, canvas.width, canvas.height);
    if (o.brand) o.brand(ctx, canvas);
    else paintBrand(ctx, canvas, o.label);
  };
  const letGo = (): void => {
    // Only the picture's own track: the sound goes on for the game.
    for (const track of stream?.getVideoTracks() ?? []) track.stop();
    stream = null;
    recorder = null;
    canvas.width = canvas.height = 0;
  };

  return {
    start() {
      ctx.fillStyle = '#180e3e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      stream = canvas.captureStream(o.size.fps);
      for (const track of o.sound?.getAudioTracks() ?? []) stream.addTrack(track);
      recorder = new MediaRecorder(stream, {
        mimeType: o.format.mime,
        videoBitsPerSecond: o.size.bitsPerSecond,
        audioBitsPerSecond: 128_000,
      });
      parts = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.start(1000);
      startedAt = next = now();
    },
    drawn() {
      if (recorder?.state !== 'recording') return;
      const t = now();
      seconds = (t - startedAt) / 1000;
      if (t < next - 2) return;
      // A device that can't keep up skips pictures instead of falling further behind.
      next = Math.max(next + every, t);
      draw();
    },
    async stop() {
      const r = recorder;
      if (!r) return null;
      seconds = (now() - startedAt) / 1000;
      const { width, height } = canvas;
      if (r.state !== 'inactive')
        await new Promise<void>((resolve) => {
          r.onstop = () => resolve();
          r.onerror = () => resolve();
          r.stop();
        });
      const type = o.format.mime.split(';')[0]!;
      const blob = new Blob(parts, { type });
      parts = [];
      letGo();
      if (!blob.size) return null;
      const name = clipName(o.label, new Date(), o.format);
      return { blob, name, mime: type, seconds, width, height };
    },
    cancel() {
      if (recorder && recorder.state !== 'inactive') {
        recorder.ondataavailable = null;
        recorder.stop();
      }
      parts = [];
      letGo();
    },
    get seconds() {
      return seconds;
    },
  };
}
