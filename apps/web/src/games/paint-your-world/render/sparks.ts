/** Everything that flies off a brush and is gone soon: one ring of sparks, drawn in one go. */
import type { SparkLook } from '../brushes/types';
import type { RGB } from '../core/types';
import type { Program, Press, Shape } from './press';
import { strideOf } from './press';
import { cellCode, sparkLayout, sparkProgram } from './glsl';
import { halves, whole } from './strokeView';

const STRIDE = strideOf(sparkLayout);
export class Sparks {
  readonly shape: Shape;
  readonly program: Program;
  private next = 0;
  private dirty: [from: number, to: number] | null = null;
  /** Seconds: when the last one has gone. */
  private until = 0;

  constructor(
    press: Press,
    readonly most: number,
  ) {
    this.shape = press.stamps(sparkLayout, most);
    this.program = press.program('pw sparks', sparkProgram);
    this.shape.data.fill(0);
    // Born long ago: none is seen before it was sent off.
    for (let i = 0; i < most * 4; i++) this.shape.data[i * STRIDE + 12] = -1e4;
    this.shape.count = most * 6;
    this.shape.send(0, this.shape.data.length);
  }

  alive(now: number): boolean {
    return now < this.until;
  }

  emit(
    look: SparkLook,
    at: { x: number; y: number; z?: number; vx?: number; vy?: number; size?: number },
    colour: RGB,
    now: number,
    random: () => number = Math.random,
  ): void {
    const life = look.life[0] + (look.life[1] - look.life[0]) * random();
    const angle = random() * Math.PI * 2;
    const speed = look.speed * (0.3 + 0.7 * random());
    const size =
      (look.size[0] + (look.size[1] - look.size[0]) * Math.pow(random(), 1.6)) * (at.size ?? 1);
    const cell = cellCode(look.cells[Math.floor(random() * look.cells.length)]!, look.moves);
    const tints = look.tint(colour, random);
    const carry = look.carry ?? 0.25;
    const vx = Math.cos(angle) * speed + (at.vx ?? 0) * carry;
    const vy = Math.sin(angle) * speed + (at.vy ?? 0) * carry;
    const wings = look.moves === 'wings';
    const turn = wings ? Math.atan2(vy, vx) - Math.PI / 2 : random() * Math.PI * 2;
    const spin = wings ? 0 : (random() - 0.5) * 3;
    for (const part of wings ? halves : whole) {
      const base = this.next * 4 * STRIDE;
      part.forEach(([cx, cy], k) => {
        this.shape.data.set(
          [
            at.x,
            at.y,
            at.z ?? 0,
            cx,
            cy,
            vx,
            vy,
            look.gravity,
            look.swirl,
            size,
            turn,
            cell,
            now,
            life,
            look.light,
            look.gain,
            spin,
            ...tints[0],
            ...tints[1],
            ...tints[2],
          ],
          base + k * STRIDE,
        );
      });
      const end = base + 4 * STRIDE;
      if (!this.dirty) this.dirty = [base, end];
      else this.dirty = [Math.min(this.dirty[0], base), Math.max(this.dirty[1], end)];
      this.next = (this.next + 1) % this.most;
    }
    this.until = Math.max(this.until, now + life);
  }

  /** Sends what is new, before drawing. */
  flush(): void {
    if (!this.dirty) return;
    this.shape.send(this.dirty[0], this.dirty[1]);
    this.dirty = null;
  }
  clear(): void {
    for (let i = 0; i < this.most * 4; i++) this.shape.data[i * STRIDE + 12] = -1e4;
    this.dirty = [0, this.shape.data.length];
    this.until = 0;
  }
  dispose(): void {
    this.shape.dispose();
  }
}
