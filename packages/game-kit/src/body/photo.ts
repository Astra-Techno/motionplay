/**
 * A small square photo of the player's head and shoulders, for a game's scoreboard. Pure math
 * here; the page takes the picture from the camera it already has (never uploaded).
 */
import { inject, type InjectionKey } from 'vue';
import type { BodyPlacement } from '@mp/motion-core';

/** A part of the camera picture, as shares of its width (x, w) and height (y, h). */
export interface PictureBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Head and shoulders in the camera's own (not mirrored) picture, square in pixels, moved inside
 * the picture where it would stick out. Null until the player has been measured.
 * `placement` is mirrored like everything after BodyMotion; `mirrored` says the camera was.
 */
export function headBox(placement: BodyPlacement, mirrored = true): PictureBox | null {
  const { unit, aspect } = placement;
  if (unit === null || !(unit > 0) || !(aspect > 0)) return null;
  const torso = unit * aspect; // the torso length as a share of the height
  const h = Math.min(1, torso * 1.05);
  const w = Math.min(1, h / aspect);
  const cx = mirrored ? 1 - placement.x : placement.x;
  // roomTop is the free picture above the head: the head starts there.
  const cy = placement.roomTop + torso * 0.42;
  const clamp = (v: number, size: number) => Math.max(0, Math.min(1 - size, v));
  return { x: clamp(cx - w / 2, w), y: clamp(cy - h / 2, h), w, h };
}

/** Takes the player's photo as a small JPEG data URL, or null when there is no camera picture. */
export type TakePhoto = () => Promise<string | null>;

export const PHOTO_KEY: InjectionKey<TakePhoto> = Symbol('photo');

/** For a game's overlay: null with the keyboard. */
export function usePlayerPhoto(): TakePhoto {
  return inject(PHOTO_KEY, () => Promise.resolve(null));
}

/** Draws the box of a picture into a square JPEG of `size` pixels. */
export function cropToJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  box: PictureBox,
  size = 192,
): string | null {
  if (!(width > 0 && height > 0)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return null;
  // Shown like a mirror, the way players see themselves.
  g.translate(size, 0);
  g.scale(-1, 1);
  g.drawImage(
    source,
    box.x * width,
    box.y * height,
    box.w * width,
    box.h * height,
    0,
    0,
    size,
    size,
  );
  try {
    const url = canvas.toDataURL('image/jpeg', 0.82);
    return url.startsWith('data:image/jpeg') ? url : null;
  } catch {
    return null;
  }
}
