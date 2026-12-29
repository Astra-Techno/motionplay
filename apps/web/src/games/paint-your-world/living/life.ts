/**
 * How butterflies, fish, koi and fireflies move: each one looks for a place, turns towards it slowly,
 * and keeps its distance. Pools of fixed size; nothing is made while the game runs. Pure.
 */

export type Kind = 'butterfly' | 'fish' | 'koi' | 'firefly' | 'jelly';
export interface Being {
  alive: boolean;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where it is looking, radians. */
  turn: number;
  /** Where it wants to be. */
  gx: number;
  gy: number;
  /** Seconds until it thinks again. */
  think: number;
  /** Seconds since it came, and seconds since it was told to go (below 0: it stays). */
  age: number;
  leaving: number;
  /** Rests on a flower: 0 flies .. 1 sits. */
  sits: number;
  perch: number;
  size: number;
  /** Which of the pictures, and its own colours. */
  look: number;
  phase: number;
  /** 0 far .. 1 near: size and brightness. */
  near: number;
  /** The movement of the hand that called it: undo takes them together. 0 belongs to the place. */
  group: number;
}
/** Where one of them may be. */
export interface Realm {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}
export interface Lure {
  x: number;
  y: number;
  /** 0 nobody, 1 calls everyone. */
  pull: number;
}
export interface Perch {
  readonly x: number;
  readonly y: number;
}
interface Nature {
  /** Units a second, and how quickly it turns. */
  readonly speed: number;
  readonly agile: number;
  /** Keeps so far from the others. */
  readonly space: number;
  /** Seconds between two thoughts. */
  readonly thinks: readonly [number, number];
  /** How close it comes to the hand. */
  readonly around: number;
}
export const natures: Readonly<Record<Kind, Nature>> = {
  butterfly: { speed: 1.9, agile: 2.6, space: 0.8, thinks: [1.2, 3.2], around: 1 },
  fish: { speed: 1.3, agile: 1.7, space: 0.95, thinks: [2, 5], around: 1.2 },
  koi: { speed: 0.95, agile: 1.3, space: 1.25, thinks: [2.5, 6], around: 0.9 },
  firefly: { speed: 0.75, agile: 1.6, space: 0.3, thinks: [1.5, 4.5], around: 0.95 },
  jelly: { speed: 0.28, agile: 0.6, space: 1.6, thinks: [4, 9], around: 1.6 },
};

const blank = (): Being => ({
  alive: false,
  kind: 'butterfly',
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  turn: 0,
  gx: 0,
  gy: 0,
  think: 0,
  age: 0,
  leaving: -1,
  sits: 0,
  perch: -1,
  size: 1,
  look: 0,
  phase: 0,
  near: 1,
  group: 0,
});
const LEAVE = 1.4;

export class Flock {
  readonly beings: readonly Being[];
  private index = 0;
  constructor(
    readonly most: number,
    private readonly random: () => number,
  ) {
    this.beings = Array.from({ length: most }, blank);
  }

  get count(): number {
    let n = 0;
    for (const b of this.beings) if (b.alive && b.leaving < 0) n++;
    return n;
  }
  /** A new one at this place; null when there are enough already. */
  add(kind: Kind, x: number, y: number, group: number): Being | null {
    for (let i = 0; i < this.beings.length; i++) {
      const b = this.beings[this.index]!;
      this.index = (this.index + 1) % this.beings.length;
      if (b.alive) continue;
      const { random } = this;
      const a = random() * Math.PI * 2;
      Object.assign(b, blank(), {
        alive: true,
        kind,
        x,
        y,
        gx: x + Math.cos(a) * 1.6,
        gy: y + Math.sin(a) * 1.2,
        vx: Math.cos(a) * 0.8,
        vy: Math.sin(a) * 0.8,
        turn: a,
        think: 0.8 + random(),
        size: 0.8 + random() * 0.45,
        look: Math.floor(random() * 64),
        phase: random() * 6.28,
        near: random(),
        group,
      });
      return b;
    }
    return null;
  }
  /** Those that came with this movement fly away. False when there are none. */
  dismiss(group: number): boolean {
    let some = false;
    for (const b of this.beings)
      if (b.alive && b.leaving < 0 && b.group === group) {
        b.leaving = 0;
        some = true;
      }
    return some;
  }
  /** Everything near this place flies away. */
  shoo(x: number, y: number, radius: number): void {
    for (const b of this.beings)
      if (b.alive && b.leaving < 0 && Math.hypot(b.x - x, b.y - y) < radius) b.leaving = 0;
  }
  clear(): void {
    for (const b of this.beings) if (b.alive && b.leaving < 0) b.leaving = 0;
  }

  /**
   * One step. `lures` are the hands, `push` the wind at a place, `perches` the open flowers a
   * butterfly can rest on. `pace` below 1 slows everything down.
   */
  frame(
    dt: number,
    realm: (b: Being) => Realm,
    lures: readonly Lure[],
    perches: readonly Perch[],
    push: (x: number, y: number) => number,
    pace = 1,
  ): void {
    const { beings, random } = this;
    for (const b of beings) {
      if (!b.alive) continue;
      const nature = natures[b.kind];
      const room = realm(b);
      b.age += dt;
      b.think -= dt;
      if (b.leaving >= 0) {
        b.leaving += dt;
        if (b.leaving > LEAVE) {
          b.alive = false;
          continue;
        }
      }
      const wind = push(b.x, b.y);

      // ---- What it wants
      let lure: Lure | null = null;
      let near = 7;
      for (const l of lures) {
        if (l.pull <= 0) continue;
        const d = Math.hypot(l.x - b.x, l.y - b.y) / l.pull;
        if (d < near) [lure, near] = [l, d];
      }
      if (b.think <= 0) {
        b.think =
          nature.thinks[0] + random() * (nature.thinks[1] - nature.thinks[0]) * (lure ? 0.4 : 1);
        b.perch = -1;
        const a = random() * Math.PI * 2;
        if (lure) {
          const r = nature.around * (0.35 + random() * 0.9);
          b.gx = lure.x + Math.cos(a) * r;
          b.gy = lure.y + Math.sin(a) * r;
        } else if (b.kind === 'butterfly' && perches.length && random() < 0.6) {
          const at = Math.floor(random() * perches.length);
          if (!beings.some((o) => o.alive && o !== b && o.perch === at)) {
            b.perch = at;
            b.think = 5 + random() * 7;
          }
        } else {
          b.gx = room.left + (room.right - room.left) * random();
          b.gy = room.bottom + (room.top - room.bottom) * random();
        }
      }
      const perch = b.perch >= 0 ? perches[b.perch] : undefined;
      if (perch && (Math.abs(wind) > 0.25 || (lure && near < 2.4))) {
        b.perch = -1; // startled
        b.think = 0;
      } else if (perch) {
        b.gx = perch.x;
        b.gy = perch.y + 0.06;
      }

      // ---- How it gets there
      const [dx, dy] = [b.gx - b.x, b.gy - b.y];
      const d = Math.hypot(dx, dy) || 1e-4;
      const landed = perch !== undefined && d < 0.12;
      b.sits += ((landed ? 1 : 0) - b.sits) * (1 - Math.exp(-dt * 4));
      const slow = perch ? Math.min(1, d / 0.7 + 0.12) : Math.min(1, 0.4 + d * 0.35);
      const speed = nature.speed * pace * slow * (lure ? 1.5 : 1) * (landed ? 0.2 : 1);
      let [wx, wy] = [(dx / d) * speed, (dy / d) * speed];
      if (!landed) {
        // Never in a straight line.
        b.phase += dt * (b.kind === 'butterfly' ? 5 : 2) * pace;
        const sway = b.kind === 'koi' || b.kind === 'fish' ? 0.22 : 0.55;
        wx += Math.sin(b.phase * 0.9 + b.look) * sway * nature.speed * pace;
        wy += Math.cos(b.phase * 0.7 + b.look * 2) * sway * nature.speed * pace;
        for (const o of beings) {
          if (o === b || !o.alive) continue;
          const [ox, oy] = [b.x - o.x, b.y - o.y];
          const q = ox * ox + oy * oy;
          const space = nature.space * b.size;
          if (q > space * space || q < 1e-6) continue;
          const k = ((1 - Math.sqrt(q) / space) * nature.speed * 1.3) / Math.sqrt(q);
          wx += ox * k;
          wy += oy * k;
        }
      }
      if (b.kind !== 'koi') wx += wind * 7;
      if (b.leaving >= 0) wy += 1.6;
      // Stays inside; turns round before the edge.
      const edge = 0.9;
      if (b.leaving < 0) {
        if (b.x < room.left + edge) wx += (room.left + edge - b.x) * 2;
        if (b.x > room.right - edge) wx -= (b.x - room.right + edge) * 2;
        if (b.y < room.bottom + edge * 0.5) wy += (room.bottom + edge * 0.5 - b.y) * 2;
        if (b.y > room.top - edge * 0.5) wy -= (b.y - room.top + edge * 0.5) * 2;
      }
      const k = 1 - Math.exp(-dt * nature.agile * (lure ? 1.4 : 1));
      b.vx += (wx - b.vx) * k;
      b.vy += (wy - b.vy) * k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (landed) {
        b.x += (b.gx - b.x) * (1 - Math.exp(-dt * 6));
        b.y += (b.gy - b.y) * (1 - Math.exp(-dt * 6));
      } else if (Math.hypot(b.vx, b.vy) > 0.05) {
        const wish = Math.atan2(b.vy, b.vx);
        let by = wish - b.turn;
        by -= Math.round(by / (Math.PI * 2)) * Math.PI * 2;
        const most = nature.agile * 1.6 * dt;
        b.turn += Math.max(-most, Math.min(most, by * (1 - Math.exp(-dt * 5))));
      }
    }
  }
  /** 0..1: comes and goes softly. */
  static presence(b: Being): number {
    const come = Math.min(1, b.age / 0.7);
    const go = b.leaving < 0 ? 1 : Math.max(0, 1 - b.leaving / LEAVE);
    return come * come * (3 - 2 * come) * go;
  }
}
