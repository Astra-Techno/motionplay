/** The artwork as a picture. Buttons, hands and the camera are never in it. */
import type { Background } from '../render/background';
import type { Display } from '../render/display';
import type { Depths } from '../render/depth';
import type { Picture, Press } from '../render/press';
import { bytesToCanvas } from './canvas';
import type { Size } from './exportPlan';
import { loadEventMark, paintEventMark } from '../exhibition/mark';
import { paintSignature } from './signature';

export interface PictureSource {
  readonly press: Press;
  /** The strokes, on one sheet or on several behind each other. */
  readonly painting: Depths;
  readonly ground: Background;
  /** The mode's own pictures behind and in front of the strokes. */
  readonly behind: readonly Display[];
  readonly front: readonly Display[];
  readonly now: number;
}
export interface TakenPicture {
  readonly canvas: HTMLCanvasElement;
  /** It has the larger size that was asked for. */
  readonly large: boolean;
}

/** All layers into one picture; null when this device could not do it. */
async function compose(source: PictureSource, size: Size, ink: boolean) {
  const { press, painting, ground, now } = source;
  const { width, height } = size;
  const out = press.picture('pw export', width, height, true);
  let own: Picture | null = null;
  try {
    ground.compose(out, now);
    for (const d of source.behind) d.compose(out, now);
    for (const sheet of painting.all) {
      if (!ink) {
        sheet.display.compose(out, now);
        continue;
      }
      // The strokes once more, as sharp as this size allows; their soft light needs no more detail.
      own = press.picture('pw export ink', width, height);
      const { strokes } = sheet.painting.document();
      if (!(await sheet.painting.printInto(own, strokes, now))) return null;
      sheet.display.compose(out, now, own);
      own.dispose();
    }
    for (const d of source.front) d.compose(out, now);
    const bytes = await press.read(out);
    // The ground covers everything: a hole means that the chip had no room for a picture this size.
    const middle = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 4 + 3;
    return bytes[3] === 255 && bytes[middle] === 255 ? bytesToCanvas(bytes, width, height) : null;
  } catch (err) {
    console.warn('[paint] picture not made', err);
    return null;
  } finally {
    own?.dispose();
    out.dispose();
  }
}

export async function takePicture(
  source: PictureSource,
  options: { readonly large?: Size | null; readonly signed?: boolean } = {},
): Promise<TakenPicture | null> {
  const { painting, ground } = source;
  const { strokes, truncated } = painting.document();
  // Strokes that are only in the picture can't be painted again larger, and nothing is gained by
  // blowing them up.
  const large = options.large && !truncated && strokes.length ? options.large : null;
  let canvas = large && (await compose(source, large, true));
  const isLarge = canvas !== null;
  canvas ??= await compose(source, painting.shown, false);
  if (!canvas) return null;
  await loadEventMark();
  const ctx = canvas.getContext('2d')!;
  paintEventMark(ctx, canvas, ground.isLight);
  if (options.signed) paintSignature(ctx, canvas, ground.isLight);
  return { canvas, large: isLarge };
}
