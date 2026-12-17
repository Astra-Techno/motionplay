/** Rules only: no 3D, so they are easy to test. Lanes: -1 left, 0 middle, 1 right. */
export type Lane = -1 | 0 | 1;

export interface Star {
  readonly id: number;
  readonly lane: Lane;
  /** World height; stars fall from `TOP` to `CATCH_Y`. */
  y: number;
}

export const TOP = 5;
export const CATCH_Y = -2.6;
const FALL_PER_SECOND = 3.2;
const EVERY_MS = 1500;

export class StarRules {
  stars: Star[] = [];
  private nextIn = 0;
  private id = 0;
  private lastLane: Lane = 0;

  constructor(private readonly random: () => number) {}

  reset(): void {
    this.stars = [];
    this.nextIn = 0;
    this.lastLane = 0;
  }

  /** Moves everything and returns how many stars the player caught. */
  update(dtMs: number, player: Lane): number {
    this.nextIn -= dtMs;
    if (this.nextIn <= 0) {
      this.nextIn += EVERY_MS;
      // Never the same lane twice: the player keeps moving.
      const others = ([-1, 0, 1] as const).filter((l) => l !== this.lastLane);
      this.lastLane = others[this.random() < 0.5 ? 0 : 1]!;
      this.stars.push({ id: ++this.id, lane: this.lastLane, y: TOP });
    }
    for (const s of this.stars) s.y -= (FALL_PER_SECOND * dtMs) / 1000;
    const landed = this.stars.filter((s) => s.y <= CATCH_Y);
    this.stars = this.stars.filter((s) => s.y > CATCH_Y);
    return landed.filter((s) => s.lane === player).length;
  }
}
