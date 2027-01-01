/** A picture file as a small logo that fits in the settings. */
import { MAX_LOGO_CHARS } from '../exhibition/settings';

/** Longest side, in pixels: smaller and smaller until the picture is small enough to be kept. */
const SIDES = [480, 340, 240, 160];

export type LogoResult = { readonly logo: string } | { readonly problem: 'unreadable' | 'too_big' };

/** The first try that fits; null when even the smallest is too big. */
export function firstThatFits(
  draw: (side: number, quality: number) => string,
  most = MAX_LOGO_CHARS,
): string | null {
  for (const side of SIDES)
    for (const quality of [0.9, 0.7]) {
      const data = draw(side, quality);
      if (data.length <= most) return data;
    }
  return null;
}

export async function pictureToLogo(file: Blob): Promise<LogoResult> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const logo = firstThatFits((side, quality) => {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight, 1));
      canvas.width = Math.max(1, Math.round((img.naturalWidth || side) * k));
      canvas.height = Math.max(1, Math.round((img.naturalHeight || side) * k));
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      // WebP keeps see-through logos small; a browser that can't write it answers with PNG.
      return canvas.toDataURL('image/webp', quality);
    });
    return logo ? { logo } : { problem: 'too_big' };
  } catch {
    return { problem: 'unreadable' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
