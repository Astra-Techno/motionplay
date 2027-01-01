/** What a creative mode is, and the ones that need nothing but the brushes. */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import type { BodySide } from '@mp/game-kit';
import type { Circle } from './core/gestures';
import type { BackgroundId, BrushId, PaintMode, PaletteId, SymmetryKind } from './core/types';
import type { Stage } from './render/background';
import type { OwnDeed } from './core/undo';
import type { Depths } from './render/depth';
import type { Picture, Press } from './render/press';
import type { Sparks } from './render/sparks';
import type { Tools } from './state';
import { celebration } from './celebration';
import { galaxyCreator } from './galaxy';
import { living } from './living';

/** A hand on the canvas, in the stage's units. */
export interface Hand {
  readonly side: BodySide;
  readonly x: number;
  readonly y: number;
  /** Units a second. */
  readonly vx: number;
  readonly vy: number;
  /** The brush is down. */
  readonly painting: boolean;
  /** How long it has stayed where it is, ms. */
  readonly stillMs: number;
}

/**
 * A picture of the mode's own, as large as the canvas, behind or in front of the strokes. The mode
 * draws into it with `press.into(layer.picture, ...)`; it gets the same soft light as the strokes
 * and is part of every saved picture.
 */
export interface ModeLayer {
  /** Changes when the screen turns: ask for it every frame. */
  readonly picture: Picture;
  /** From the stage's units to the picture. */
  readonly view: Float32Array;
  /** Movement of finished light, 0 for none (default). */
  alive: number;
  /** Share of light that spills over (default like the strokes). */
  bloom: number;
  /** Nothing is in it now: it is not shown, and costs nothing. */
  blank: boolean;
  /** It hides all that is behind it: the background need not be drawn. */
  covers: boolean;
  /** Set to false in a frame that left the picture as it was; true again with the next frame. */
  moved: boolean;
}

export interface ModeContext {
  /** Makes a layer; it goes away with the mode. */
  readonly layer: (where: 'behind' | 'front') => ModeLayer;
  /** What the event background is: a place of the mode's own, or a picture; null for the plain one. */
  readonly stage: (stage: Stage | null, picture: string | null) => void;
  readonly scene: Scene;
  readonly press: Press;
  readonly painting: Depths;
  readonly sparks: Sparks;
  readonly atlas: BaseTexture;
  readonly noise: BaseTexture;
  readonly tools: Tools;
  /** Half the size of what is seen, in units. */
  readonly extent: { readonly x: number; readonly y: number };
  /** Seconds since the session began. */
  readonly now: () => number;
  /** 0 low .. 3 ultra. */
  readonly detail: () => 0 | 1 | 2 | 3;
  readonly calm: () => boolean;
  readonly random: () => number;
}

/** One mode at work. Everything is optional: without any of it, hands simply paint. */
export interface ModeRun {
  /** Called every frame, before anything is drawn. */
  frame?(now: number, dt: number): void;
  /** True: the mode did something of its own with this hand, and no stroke is drawn. */
  hand?(hand: Hand, dt: number): boolean;
  circle?(circle: Circle, side: BodySide): void;
  erase?(x: number, y: number, radius: number): void;
  clear?(): void;
  /** Takes the newest of the mode's own things back; false when nothing was left of it. */
  undo?(): boolean;
  /** There is something of the mode's own to take back. */
  canUndo?(): boolean;
  /** The newest thing that `undo` would take back: the newest goes first, strokes included. */
  last?(): OwnDeed | null;
  /** False when the mode has made something: the picture can be saved and cleared. */
  empty?(): boolean;
  /** The player has done this already (ids of core/hints.ts). */
  did?(what: string): boolean;
  dispose?(): void;
}

/** Something a mode can grow or make besides strokes; chosen in the brush panel. */
export interface ElementDefinition {
  readonly id: string;
  readonly name: { readonly en: string; readonly ta: string };
  /** Its cell in the atlas, for the menu. */
  readonly cell: number;
  /** A small picture of its own, instead of the cell. */
  readonly picture?: string;
}
/** A place of a mode; chosen in the background panel. */
export interface PlaceDefinition {
  readonly id: string;
  readonly name: { readonly en: string; readonly ta: string };
  /** A small picture of it. */
  readonly picture?: string;
}

export interface ModeDefinition {
  readonly id: PaintMode;
  readonly name: { readonly en: string; readonly ta: string };
  readonly line: { readonly en: string; readonly ta: string };
  /** What it begins with. */
  readonly start: {
    readonly brush: BrushId;
    readonly palette: PaletteId;
    readonly background: BackgroundId;
    readonly symmetry: SymmetryKind;
    readonly guides?: boolean;
  };
  readonly elements?: readonly ElementDefinition[];
  readonly places?: readonly PlaceDefinition[];
  /** The brushes that suit it; all of them without this. */
  readonly brushes?: readonly BrushId[];
  setup?(context: ModeContext): ModeRun;
}

export const modes: readonly ModeDefinition[] = [
  {
    id: 'free',
    name: { en: 'Free Paint', ta: 'சுதந்திர ஓவியம்' },
    line: { en: 'Your studio, your rules', ta: 'உங்கள் விருப்பம் போல வரையுங்கள்' },
    start: { brush: 'neon', palette: 'auto', background: 'blue', symmetry: 'none' },
  },
  living,
  galaxyCreator,
  {
    id: 'symmetry',
    name: { en: 'Magic Symmetry', ta: 'மாயக் கோலம்' },
    line: { en: 'One movement, a whole mandala', ta: 'ஒரு அசைவில் ஒரு முழு கோலம்' },
    start: { brush: 'gold', palette: 'festival', background: 'black', symmetry: 'mandala' },
  },
  celebration,
];
export const modeOf = (id: PaintMode): ModeDefinition =>
  modes.find((m) => m.id === id) ?? modes[0]!;
