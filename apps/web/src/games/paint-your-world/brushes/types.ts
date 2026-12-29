/**
 * What a brush is. The engine draws any brush from this description: a ribbon with a program of its
 * own, stamps along the way, and sparks that fly off. A new brush is one file and one line in the
 * list.
 */
import type { BrushId, PaletteId, RGB, SymmetryKind } from '../core/types';

/** `light` adds up and glows; `matter` covers what lies under it. */
export type Substance = 'light' | 'matter';

export interface RibbonLook {
  /**
   * GLSL body of `vec4 brush(Ribbon r)`; returns colour (already times cover) and cover.
   * r.side -1..1 across, r.s units along, r.w width factor, r.age seconds, r.col colour,
   * r.len length of the line, r.pace units a second, r.run length in half widths of the brush (for
   * patterns that grow with it), r.at the place on the canvas, r.across the direction of the + side
   * and r.up how far it is upwards;
   * `noise(vec2)` gives four kinds of noise, `rnd(float)` a number 0..1, `glow(vec3)` turns light
   * into colour and a little cover. `rich` is 0 on slow devices, `beauty` 1 with beauty mode,
   * `onLight` 1 on a white background.
   */
  readonly glsl: string;
  /** The drawn ribbon is this many times wider than the brush: room for a glow. */
  readonly halo: number;
  /** Units over which the ends come to a point. */
  readonly taper: number;
}

export type StampMove = 'sway' | 'wings' | 'paper' | 'flame';

export interface StampLook {
  /** Units of line for one stamp. */
  readonly every: number;
  /** Cells of the atlas to pick from (see docs/paint-your-world/ASSET_GUIDE.md). */
  readonly cells: readonly number[];
  /** Size in units, before the player's width. */
  readonly size: readonly [min: number, max: number];
  /** How far from the line, in brush widths. */
  readonly spread: number;
  /**
   * random: any way up; along: with the line; upright: a little either way; out: grows away from
   * the line; up: stands on the line.
   */
  readonly turn: 'random' | 'along' | 'upright' | 'out' | 'up';
  /** Seconds to grow. */
  readonly grow: number;
  /** 0 to 1: moves in the wind. For wings: how often they fold. */
  readonly sway: number;
  /** wings fold about the middle of the picture, paper tumbles and settles, a flame licks. */
  readonly moves?: StampMove;
  /** Evenly spaced and right on the line, as ornaments are. */
  readonly even?: boolean;
  /** Two colours and an accent for the stamp, from the stroke's colour there. */
  readonly tint: (colour: RGB, random: () => number) => readonly [RGB, RGB, RGB];
  /** 0 covers, 1 is pure light. */
  readonly light: number;
  /** Brightness of the colours. */
  readonly gain: number;
  /** Below the ribbon. */
  readonly under?: boolean;
  /** Only with beauty mode on. */
  readonly extra?: boolean;
}

export interface SparkLook {
  /** Sparks for one unit of line. */
  readonly rate: number;
  readonly cells: readonly number[];
  readonly size: readonly [min: number, max: number];
  readonly life: readonly [min: number, max: number];
  /** Units a second. */
  readonly speed: number;
  /** Units a second per second, + falls. */
  readonly gravity: number;
  /** Swims sideways as it goes. */
  readonly swirl: number;
  /** wings fly ahead, paper tumbles. */
  readonly moves?: 'wings' | 'paper';
  /** Share of the hand's pace it takes along (a quarter without this). */
  readonly carry?: number;
  readonly light: number;
  readonly gain: number;
  readonly tint: (colour: RGB, random: () => number) => readonly [RGB, RGB, RGB];
}

/** How a brush sounds (see audio/). */
export type BrushVoice =
  'chime' | 'pad' | 'piano' | 'harp' | 'water' | 'nature' | 'percussion' | 'none';

export interface BrushDefinition {
  readonly id: BrushId;
  readonly name: { readonly en: string; readonly ta: string };
  readonly substance: Substance;
  /** The colours it begins with. */
  readonly palette: PaletteId;
  /** Half the width in units at width 1, and how far the player can change it. */
  readonly width: number;
  readonly widths: readonly [min: number, max: number];
  readonly opacity: number;
  /** Width by the pace of the hand: slow and fast. */
  readonly pace: readonly [slow: number, fast: number];
  /** Seconds until a stroke has finished growing and may become part of the picture. */
  readonly settles: number;
  readonly ribbon?: RibbonLook;
  readonly stamps?: readonly StampLook[];
  readonly sparks?: SparkLook;
  readonly voice: BrushVoice;
  /** 1 light, 3 heavy: decides how many stay alive on a slow device. */
  readonly cost: 1 | 2 | 3;
  readonly symmetry?: SymmetryKind;
}
