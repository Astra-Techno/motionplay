/** Draws the pieces of living things and the light on them: what every part of the mode shares. */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Effect } from '@babylonjs/core/Materials/effect';
import type { Picture, Press, Program, Shape } from '../render/press';
import { CORNER, Quads } from './quads';
import { GUSTS, LAMPS, quadLayout, quadProgram, stillProgram } from './shaders';

export type Tone = readonly [r: number, g: number, b: number, share: number];
const clear: Tone = [0, 0, 0, 0];
const noMirror: Tone = [0, 0, 0, 0];

/** Pieces on the graphics chip, and the pen that writes them. */
export class Sheaf {
  readonly quads: Quads;
  readonly shape: Shape;
  constructor(press: Press, most: number) {
    this.shape = press.stamps(quadLayout, most);
    this.quads = new Quads(most, this.shape.data);
  }
  send(): void {
    this.shape.count = this.quads.count * 6;
    this.shape.send(0, this.quads.count * CORNER * 4);
  }
  dispose(): void {
    this.shape.dispose();
  }
}

export class Pen {
  readonly lamps = new Float32Array(LAMPS * 4);
  readonly lampCols = new Float32Array(LAMPS * 3);
  gusts: Float32Array = new Float32Array(GUSTS * 4);
  /** How much everything moves by itself. */
  lively = 1;
  now = 0;
  sun: readonly [number, number, number] = [0.5, 0.8, 0.5];
  /** How bright everything is while a place comes and goes. */
  dim = 1;
  view: Float32Array = new Float32Array(16);
  size = { x: 8, y: 4.5 };
  /** Where the ground ends. */
  ground = 0;
  readonly program: Program;
  private readonly still: Program;

  constructor(
    readonly press: Press,
    readonly atlas: BaseTexture,
    readonly noise: BaseTexture,
  ) {
    this.program = press.program('pw living', quadProgram);
    this.still = press.program('pw living still', stillProgram);
  }

  private air(e: Effect, moves: boolean): void {
    e.setFloat('lively', moves ? this.lively : 0);
    e.setFloatArray4('gusts', moves ? this.gusts : still0);
    e.setFloatArray4('lamps', moves ? this.lamps : lamps0);
    e.setFloatArray3('lampCols', moves ? this.lampCols : cols0);
    e.setTexture('noiseMap', this.noise);
  }

  /** Inside `press.into`. `kept`: as it will always look, for a picture that stays. */
  quads(
    shape: Shape,
    o: {
      fog?: Tone;
      dim?: number;
      kept?: boolean;
      mirror?: Tone;
      foot?: number;
      rest?: number;
    } = {},
  ): void {
    const { press } = this;
    press.shape(this.program, shape, 'over', 1, (e) => {
      e.setMatrices('view', this.view);
      // Everything has long been grown in a picture that stays.
      e.setFloat('now', o.kept ? this.now + 60 : this.now);
      e.setFloat4('mirror', ...(o.mirror ?? noMirror));
      e.setFloat('rest', o.rest ?? 1);
      e.setFloat('foot', o.foot ?? 0);
      e.setFloat3('sun', ...this.sun);
      e.setFloat4('fog', ...(o.fog ?? clear));
      e.setFloat('dim', (o.dim ?? 1) * (o.kept ? 1 : this.dim));
      e.setTexture('atlas', this.atlas);
      this.air(e, !o.kept);
    });
  }
  /** A picture of grown plants; it still breathes and bends. */
  grown(from: Picture, dim: number): void {
    this.press.fill(this.still, 'over', (e) => {
      e.setTexture('from', from.texture);
      e.setFloat2('size', this.size.x, this.size.y);
      e.setFloat2('land', 0, this.ground);
      e.setFloat('now', this.now % 3600);
      e.setFloat('dim', dim * this.dim);
      this.air(e, true);
    });
  }
}
const still0 = new Float32Array(GUSTS * 4);
const lamps0 = new Float32Array(LAMPS * 4);
const cols0 = new Float32Array(LAMPS * 3);
