/** Wind from the hands: a quick sweep makes a gust that bends plants and lets them spring back. Pure. */
import type { BodySide } from '@mp/game-kit';

/** Units a second that count as a sweep, and how far it must go. */
const FAST = 13;
const FAR = 2.2;

interface Gust {
  x: number;
  y: number;
  push: number;
  speed: number;
  /** Seconds since it began. */
  age: number;
}

export class Wind {
  /** x, y, push, 1/reach² for four gusts: two of the hands, two of the last sweeps. */
  readonly data = new Float32Array(16);
  private readonly gusts: Gust[] = [0, 1, 2, 3].map(() => ({
    x: 0,
    y: 0,
    push: 0,
    speed: 0,
    age: 99,
  }));
  private readonly run = { left: 0, right: 0 };
  private readonly rest = { left: 0, right: 0 };
  private next = 0;

  /**
   * A hand moves. True once for a sweep: leaves should fly now. While a hand sweeps it should not
   * plant anything (`sweeping`).
   */
  hand(side: BodySide, x: number, y: number, vx: number, vy: number, dt: number): boolean {
    const g = this.gusts[side === 'left' ? 0 : 1]!;
    g.x = x;
    g.y = y;
    // Whatever a hand passes leans a little with it.
    const wish = Math.max(-0.5, Math.min(0.5, vx * 0.035));
    g.push += (wish - g.push) * (1 - Math.exp(-dt * 7));
    g.age = 0;
    this.rest[side] = Math.max(0, this.rest[side] - dt);
    const pace = Math.hypot(vx, vy);
    if (pace < FAST) {
      this.run[side] = Math.max(0, this.run[side] - dt * FAST);
      return false;
    }
    this.run[side] += pace * dt;
    if (this.run[side] < FAR || this.rest[side] > 0) return false;
    this.rest[side] = 0.9;
    this.run[side] = 0;
    this.blow(x, y, Math.sign(vx || 1) * Math.min(1, 0.45 + Math.abs(vx) * 0.02));
    return true;
  }
  sweeping(side: BodySide): boolean {
    return this.run[side] > FAR * 0.45;
  }
  blow(x: number, y: number, strength: number): void {
    const g = this.gusts[2 + this.next]!;
    this.next = 1 - this.next;
    Object.assign(g, { x, y, age: 0, speed: strength * 7 });
  }

  frame(dt: number, calm: boolean): void {
    this.gusts.forEach((g, i) => {
      g.age += dt;
      if (i < 2) {
        if (g.age > dt * 1.5) g.push *= Math.exp(-dt * 4);
      } else {
        // A soft spring: over to one side, back past the middle, and to rest.
        const steps = Math.max(1, Math.ceil(dt / 0.02));
        for (let k = 0; k < steps; k++) {
          const h = dt / steps;
          g.speed += (-g.push * 13 - g.speed * 2.3) * h;
          g.push += g.speed * h;
        }
      }
      const reach = i < 2 ? 1.5 : 6.5;
      const share = calm ? 0.3 : 1;
      // What nobody could see is nothing, and costs nothing.
      const push = Math.abs(g.push) < 0.0005 ? 0 : g.push * share;
      this.data.set([g.x, g.y, push, 1 / (reach * reach)], i * 4);
    });
  }
  /** Everything stands still again. */
  get quiet(): boolean {
    return this.gusts.every((g) => Math.abs(g.push) < 0.004 && Math.abs(g.speed) < 0.02);
  }
}
