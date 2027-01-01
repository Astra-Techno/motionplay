/**
 * What an artwork is made of. Pure data: no Babylon, no Vue. Places are in the stage's units (16 x 9
 * around the middle, +y up), so an artwork is the same on every screen. Times are ms since the
 * session began.
 */
import type { BodySide } from '@mp/game-kit';

export type PaintMode = 'free' | 'living' | 'galaxy' | 'symmetry' | 'celebration';

export type BrushId =
  | 'neon'
  | 'liquid'
  | 'fire'
  | 'water'
  | 'galaxy'
  | 'flower'
  | 'butterfly'
  | 'rainbow'
  | 'gold'
  | 'crystal'
  | 'snow'
  | 'electric'
  | 'ink'
  | 'confetti'
  | 'kolam';

export type PaletteId =
  | 'auto'
  | 'rainbow'
  | 'sunset'
  | 'ocean'
  | 'galaxy'
  | 'forest'
  | 'festival'
  | 'gold'
  | 'pastel'
  | 'mono'
  | 'rose'
  | 'sky'
  | 'mint'
  | 'lemon'
  | 'violet'
  | 'coral'
  | 'event';

export type BackgroundId =
  'black' | 'blue' | 'studio' | 'space' | 'nature' | 'water' | 'festival' | 'event';

export type SymmetryKind =
  | 'none'
  | 'mirror-x'
  | 'mirror-y'
  | 'four'
  | 'six'
  | 'eight'
  | 'twelve'
  | 'mandala'
  | 'kolam'
  | 'rangoli';

export interface SymmetryConfiguration {
  readonly kind: SymmetryKind;
}

/** One place the brush went through. */
export interface StrokePoint {
  readonly x: number;
  readonly y: number;
  /** Towards the viewer is below 0; 0 is the canvas. */
  readonly z: number;
  /** Width factor from the hand's pace: around 1. */
  readonly w: number;
  readonly t: number;
}

/** Everything that decides how a stroke looks, apart from where it went. */
export interface StrokeStyle {
  readonly brush: BrushId;
  readonly palette: PaletteId;
  /** Width factor chosen by the player: 1 is the brush's own. */
  readonly width: number;
  readonly symmetry: SymmetryKind;
  readonly hand: BodySide | 'pointer';
  /** Beauty mode: extra particles and moving colours. */
  readonly effects: boolean;
  readonly erase: boolean;
  readonly seed: number;
}

/** Numbers of one point in `ArtworkStroke.points`. */
export const POINT_FLOATS = 5;

export interface ArtworkStroke extends StrokeStyle {
  readonly id: number;
  /** Pieces of one movement share a group: undo takes them together. */
  readonly group: number;
  /** Length of the movement before this piece, so that a pattern runs on across the seam. */
  readonly from: number;
  /** This end goes on in the piece before, or after. */
  readonly seams: readonly [start: boolean, end: boolean];
  /** x, y, z, w, t of every point. */
  readonly points: Float32Array;
}

export interface ArtworkDocument {
  readonly version: 1;
  readonly mode: PaintMode;
  readonly background: BackgroundId;
  readonly title: string;
  readonly strokes: readonly ArtworkStroke[];
  /**
   * Early strokes are only in the picture any more, not as movements: the artwork is whole, but it
   * can't be painted again from the start.
   */
  readonly truncated: boolean;
}

export type RGB = readonly [r: number, g: number, b: number];
