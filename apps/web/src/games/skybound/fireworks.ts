/**
 * Fireworks for the party screens' night sky. Pure: positions are 0..1 of the drawing
 * area, time comes in as a step in seconds and randomness from a seeded generator.
 * Bursts fade in and out softly: nothing flashes or strobes.
 */

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived and seconds to live. */
  age: number;
  life: number;
  hue: number;
}

export interface FireworksOptions {
  /** Most sparks per burst (TV setting: fewer). */
  readonly sparks: number;
  /** Seconds between bursts, on average. */
  readonly every: number;
  /** Most bursts alive at once. */
  readonly most: number;
}

export const calm: FireworksOptions = { sparks: 56, every: 1.6, most: 4 };
export const lite: FireworksOptions = { sparks: 28, every: 2.4, most: 2 };
export const celebrate: FireworksOptions = { sparks: 64, every: 0.7, most: 6 };

/** Gold, pink, cyan and white, as hues (white is -1). */
const hues = [44, 330, 186, -1, 38, 300];

/** A small seeded generator (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Fireworks {
  readonly sparks: Spark[] = [];
  /** Dead sparks kept for the next burst: a party night allocates once. */
  private readonly spent: Spark[] = [];
  private wait = 0.3;
  private alive: number[] = [];
  constructor(
    private readonly random: () => number,
    public options: FireworksOptions = calm,
  ) {}

  /** Opens one burst at (x, y), drawn in the upper part of the sky. */
  burst(x: number, y: number): void {
    const n = Math.round(this.options.sparks * (0.7 + 0.3 * this.random()));
    const hue = hues[Math.floor(this.random() * hues.length)]!;
    const speed = 0.16 + 0.08 * this.random();
    const life = 1.5 + 0.6 * this.random();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.random() * 0.2;
      const v = speed * (0.75 + 0.25 * this.random());
      const spark = this.spent.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, hue: 0 };
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(a) * v;
      spark.vy = Math.sin(a) * v;
      spark.age = 0;
      spark.life = life;
      spark.hue = hue;
      this.sparks.push(spark);
    }
    this.alive.push(life);
  }

  step(dt: number): void {
    const d = Math.min(0.1, Math.max(0, dt));
    // Age the bursts in place; step runs every frame and must not allocate.
    let kept = 0;
    for (let i = 0; i < this.alive.length; i++) {
      const t = this.alive[i]! - d;
      if (t > 0) this.alive[kept++] = t;
    }
    this.alive.length = kept;
    this.wait -= d;
    if (this.wait <= 0 && this.alive.length < this.options.most) {
      this.burst(0.08 + 0.84 * this.random(), 0.1 + 0.28 * this.random());
      this.wait = this.options.every * (0.6 + 0.8 * this.random());
    }
    for (const s of this.sparks) {
      s.age += d;
      s.vy += 0.09 * d; // a little gravity
      s.vx *= 1 - 1.1 * d; // air
      s.vy *= 1 - 1.1 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const spark = this.sparks[i]!;
      if (spark.age < spark.life) continue;
      this.sparks[i] = this.sparks[this.sparks.length - 1]!;
      this.sparks.pop();
      if (this.spent.length < 512) this.spent.push(spark);
    }
  }

  /** 0..1 brightness of a spark: a soft rise, then a long fade. Never a flash. */
  static glow(s: Spark): number {
    const t = s.age / s.life;
    return Math.min(1, t / 0.12) * (1 - t) ** 1.4;
  }
}
