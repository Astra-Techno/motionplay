/**
 * Procedural dressing for the dance stage, from seeds instead of placement
 * tables: the far party lights and the confetti. Pure (no Babylon, no DOM),
 * so the layout is the same every visit and tests can pin it down. Confetti
 * bits live in a pool: a burst reuses bits that have landed instead of
 * allocating, and only live bits are stepped each frame.
 */
import { Pool, scatter } from '@mp/game-kit';

export interface FarLight {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/**
 * Party lights far behind the arches, spread by seed. None sits low in the
 * middle, where it would shine through the twin's head.
 */
export function farLightPlaces(count: number, seed = 20270108): FarLight[] {
  return scatter(seed, count, 36, 2).map((p) => {
    let x = p.x;
    const y = 0.8 + (p.turn / (Math.PI * 2)) * 7.4;
    if (Math.abs(x) < 5.5 && y < 6.5) x += x < 0 ? -5.5 : 5.5;
    return { x, y, size: p.scale };
  });
}

export interface ConfettiBit {
  /** Its four corners' place in the one confetti mesh. */
  readonly slot: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  angle: number;
  age: number;
}

/** Seconds a bit stays in the air at most. */
const life = 5;

export class Confetti {
  private readonly pool: Pool<ConfettiBit>;
  private readonly live: ConfettiBit[] = [];
  private seed: number;

  constructor(
    readonly capacity: number,
    seed = 7,
  ) {
    this.seed = seed;
    let slot = 0;
    this.pool = new Pool<ConfettiBit>(
      () => ({
        slot: slot++,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        angle: 0,
        age: life,
      }),
      (bit) => {
        bit.age = life;
      },
      capacity,
    );
  }

  get active(): readonly ConfettiBit[] {
    return this.live;
  }

  /** Bits ever made; proof bursts reuse the pool once it is warm. */
  get created(): number {
    return this.pool.created;
  }

  /** Paper from both sides of `x`, at platform height `y`. Seeded, so a burst is reproducible. */
  burst(x: number, y: number, amount: number): void {
    const points = scatter(this.seed++, amount, 2, 2);
    for (let i = 0; i < amount && this.live.length < this.capacity; i++) {
      const p = points[i]!;
      // scatter's four numbers, back to 0..1 each.
      const [a, b, c, d] = [
        p.x / 2 + 0.5,
        p.z / 2 + 0.5,
        (p.scale - 0.7) / 0.6,
        p.turn / (Math.PI * 2),
      ];
      const side = i % 2 ? 1 : -1;
      const bit = this.pool.acquire();
      bit.x = x + side * 2.1;
      bit.y = y;
      bit.z = 0.6 - 1.4 * a;
      bit.vx = -side * (1 - 3.6 * b) * 1.7;
      bit.vy = 9 + 5 * c;
      bit.vz = -d;
      bit.spin = 4 + 7 * a;
      bit.angle = 0;
      bit.age = 0;
      this.live.push(bit);
    }
  }

  /**
   * One step for the live bits only. Returns the slots that landed or faded
   * this step, so the mesh can shrink those squares away; landed bits go
   * back to the pool for the next burst.
   */
  advance(dt: number, floorY: number): number[] {
    const freed: number[] = [];
    for (let i = this.live.length - 1; i >= 0; i--) {
      const bit = this.live[i]!;
      bit.age += dt;
      bit.vy -= 7 * dt;
      const drag = Math.exp(-1.5 * dt);
      bit.vx *= drag;
      bit.vy *= drag;
      bit.vz *= drag;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.z += bit.vz * dt;
      bit.angle += bit.spin * dt;
      if (bit.age >= life || bit.y < floorY) {
        freed.push(bit.slot);
        this.live.splice(i, 1);
        this.pool.release(bit);
      }
    }
    return freed;
  }
}
