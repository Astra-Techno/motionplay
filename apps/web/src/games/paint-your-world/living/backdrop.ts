/** The place itself: far, near and close pictures painted once, and the air between them. */
import type { Picture } from '../render/press';
import type { RGB } from '../core/types';
import type { Pen, Tone } from './pen';
import type { Sheaf } from './pen';
import type { Dresser, Sheet } from './places';
import type { Scenery } from './plants';
import { seeded } from './quads';
import { airProgram, frameProgram, hazeProgram, landProgram, skyProgram } from './shaders';

export class Backdrop {
  private far: Picture | null = null;
  private near: Picture | null = null;
  private frame: Picture | null = null;
  constructor(
    private readonly pen: Pen,
    private readonly builder: Sheaf,
  ) {
    // Asked for now, so that they are ready when they are needed.
    pen.press.program('pw living haze', hazeProgram);
    pen.press.program('pw living frame', frameProgram);
  }
  private readonly programs = (s: Scenery) => {
    const { press } = this.pen;
    const { id, sky, ground, air } = s.place;
    return {
      sky: press.program(`pw sky ${id}`, skyProgram(sky)),
      land: press.program(`pw land ${id}`, landProgram(ground)),
      air: press.program(`pw air ${id}`, airProgram(air)),
      haze: press.program('pw living haze', hazeProgram),
      frame: press.program('pw living frame', frameProgram),
    };
  };
  /** The programs of this place can draw (they are made in the background). */
  ready(s: Scenery): boolean {
    const p = this.programs(s);
    return (
      [p.sky, p.land, p.air, p.haze, p.frame, this.pen.program].every((x) =>
        x.wrapper.effect.isReady(),
      ) && this.pen.atlas.isReady()
    );
  }

  /** Paints the place for this size. The same place always looks the same. */
  paint(s: Scenery, width: number, height: number): void {
    const { pen, builder } = this;
    const { press } = pen;
    const { size } = s;
    this.dispose();
    this.far = press.picture('pw far', width, height);
    this.near = press.picture('pw near', width, height, true);
    // Close leaves are out of focus.
    this.frame = press.picture('pw close', Math.ceil(width / 3), Math.ceil(height / 3), true);
    const sheets: Record<Sheet, Picture> = { far: this.far, near: this.near, frame: this.frame };
    const p = this.programs(s);
    for (const [program, to] of [
      [p.sky, this.far],
      [p.land, this.near],
    ] as const)
      press.into(to, () =>
        press.fill(program, 'copy', (e) => {
          e.setFloat2('size', size.x, size.y);
          e.setFloat2('land', 0, pen.ground);
          e.setFloat('now', 0);
          e.setTexture('noiseMap', pen.noise);
        }),
      );
    let seed = 5;
    const dresser: Dresser = {
      ...{ size, unit: s.unit, land: s.land, rich: s.rich },
      quads(to: Sheet, fog: Tone, draw) {
        builder.quads.clear();
        draw(builder.quads, seeded(seed++));
        builder.send();
        press.into(sheets[to], () => pen.quads(builder.shape, { kept: true, fog }));
      },
      haze(to: Sheet, tone: RGB, y: number, tall: number, strength: number) {
        press.into(sheets[to], () =>
          press.fill(p.haze, 'over', (e) => {
            e.setFloat2('size', size.x, size.y);
            e.setFloat3('tone', ...tone);
            e.setFloat4('band', y, tall, strength, (seed++ * 0.37) % 1);
            e.setTexture('noiseMap', pen.noise);
          }),
        );
      },
    };
    s.place.dress(dresser);
  }

  /** The view with everything in it that moves. Inside `press.into`. */
  view(s: Scenery, lean: readonly [number, number], calm: boolean, fine: number): void {
    const { pen } = this;
    if (!this.far || !this.near) return;
    pen.press.fill(this.programs(s).air, 'copy', (e) => {
      e.setTexture('farMap', this.far!.texture);
      e.setTexture('nearMap', this.near!.texture);
      e.setTexture('noiseMap', pen.noise);
      e.setFloat2('size', pen.size.x, pen.size.y);
      e.setFloat2('land', 0, pen.ground);
      e.setFloat2('lean', lean[0], lean[1]);
      e.setFloat('now', pen.now % 3600);
      e.setFloat('calm', calm ? 0.35 : 1);
      e.setFloat('fine', fine);
      e.setFloatArray4('lamps', pen.lamps);
      e.setFloatArray3('lampCols', pen.lampCols);
    });
  }
  /** Leaves close to the viewer. Inside `press.into`. */
  close(s: Scenery, lean: readonly [number, number]): void {
    if (!this.frame) return;
    this.pen.press.fill(this.programs(s).frame, 'over', (e) => {
      e.setTexture('from', this.frame!.texture);
      e.setFloat2('lean', lean[0], lean[1]);
      e.setFloat('dim', this.pen.dim);
    });
  }
  dispose(): void {
    this.far?.dispose();
    this.near?.dispose();
    this.frame?.dispose();
    this.far = this.near = this.frame = null;
  }
}
