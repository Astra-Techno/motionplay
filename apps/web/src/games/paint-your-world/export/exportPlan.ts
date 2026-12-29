/** What a saved picture is called and how large it may be. Pure. */

export type PictureFormat = 'png' | 'jpeg';
/** JPEG is for sharing: small, and no difference to be seen. */
export const JPEG_QUALITY = 0.92;

/** paint-your-world-2026-12-31-180512.png: no name, no place, only the time. */
export function pictureName(at: Date, format: PictureFormat): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  const time = `${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
  return `paint-your-world-${day}-${time}.${format === 'png' ? 'png' : 'jpg'}`;
}

export interface Strength {
  readonly tier: string;
  /** The longest side of a picture on this graphics chip. */
  readonly maxTexture: number;
  /** GB, where the browser tells. */
  readonly memory?: number | undefined;
}
export interface Size {
  readonly width: number;
  readonly height: number;
}
/** The size of a large picture; null when this device should stay with the normal one. */
export function largeSize(normal: Size, device: Strength): Size | null {
  const { tier, memory } = device;
  if (tier === 'lite' || (memory !== undefined && memory < 2)) return null;
  const modest = tier === 'low' || tier === 'medium' || (memory !== undefined && memory < 4);
  const long = Math.min(modest ? 2560 : 3840, device.maxTexture);
  const k = long / Math.max(normal.width, normal.height);
  // A little larger is not worth the wait.
  if (k < 1.2) return null;
  const even = (v: number): number => Math.round((v * k) / 2) * 2;
  return { width: even(normal.width), height: even(normal.height) };
}
