/** Taking back goes backwards in time, whoever made the last thing: the brush or the mode. Pure. */

export interface StrokeDeed {
  /** When it was finished, seconds. */
  readonly at: number;
  /** An eraser's: when it came down. */
  readonly rubbedFrom: number | null;
}
export interface OwnDeed {
  readonly at: number;
  /** It took things away: an eraser or "Clear". */
  readonly took: boolean;
}

/** A mode may see a movement begin one frame earlier than the brush. */
const FRAME = 0.12;

/** What goes now. Both: the eraser, or "Clear", took strokes and things in one movement. */
export function whatGoes(
  stroke: StrokeDeed | null,
  own: OwnDeed | null,
): { readonly stroke: boolean; readonly own: boolean } {
  if (!stroke || !own) return { stroke: stroke !== null, own: own !== null };
  const from = stroke.rubbedFrom ?? stroke.at;
  if (own.took && own.at >= from - FRAME && own.at <= stroke.at + 0.001)
    return { stroke: true, own: true };
  return { stroke: stroke.at > own.at, own: own.at >= stroke.at };
}
