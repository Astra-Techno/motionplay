/** The artwork as a picture. Buttons, hands and the camera are never in it. */
import type { Background } from '../render/background';
import type { Display } from '../render/display';
import type { Painting } from '../render/painting';
import type { Picture, Press } from '../render/press';
import { bytesToCanvas } from './canvas';
import type { Size } from './exportPlan';
import { loadEventMark, paintEventMark } from '../exhibition/mark';
import { paintSignature } from './signature';

export interface PictureSource {
  readonly press: Press;
  readonly painting: Painting;
  readonly ground: Background;
  /** The strokes, and the mode's own pictures behind and in front of them. */
  readonly strokes: Display;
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
  const { press, painting, ground, strokes, now } = source;
  const { width, height } = size;
  const out = press.picture('pw export', width, height, true);
  let own: Picture | null = null;
  try {
    ground.compose(out, now);
    for (const d of source.behind) d.compose(out, now);
    if (ink) {
      // The strokes once more, as sharp as this size allows; their soft light needs no more detail.
      own = press.picture('pw export ink', width, height);
      if (!(await painting.printInto(own, painting.document().strokes, now))) return null;
      strokes.compose(out, now, own);
      own.dispose();
    } else strokes.compose(out, now);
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
