import type { BrushDefinition } from '../brushes';
/** Five widths from the brush's finest to its widest, its own in the middle. Pure. */
export function widthsOf(brush: Pick<BrushDefinition, 'widths'>): readonly number[] {
  const [least, most] = brush.widths;
  return [least, Math.sqrt(least), 1, Math.sqrt(most), most];
}
/** The one of them the player has now. */
export function nearestWidth(list: readonly number[], width: number): number {
  let best = 0;
  list.forEach((w, i) => {
    if (Math.abs(w - width) < Math.abs(list[best]! - width)) best = i;
  });
  return best;
}
