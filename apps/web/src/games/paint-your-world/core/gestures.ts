/** Deliberate gestures: each must be held, fires once, and then rests. Pure. */
import type { BodySide } from '@mp/game-kit';
import type { HandsReading } from './hands';

/** Something held on purpose. `progress` fills while it is held and drains when it slips. */
export class Hold {
  private ms = 0;
  private rest = 0;
  private armed = true;
  constructor(
    public needMs: number,
    private readonly cooldownMs = 900,
  ) {}

  get progress(): number {
    return this.armed ? Math.min(1, this.ms / this.needMs) : 0;
  }
  /** True once, in the frame the hold is complete. */
  update(on: boolean, dtMs: number): boolean {
    this.rest = Math.max(0, this.rest - dtMs);
    if (!on) {
      // A reading that slips for a moment does not start the hold all over.
      this.ms = Math.max(0, this.ms - dtMs * 2.5);
      if (this.ms === 0) this.armed = true;
      return false;
    }
    if (!this.armed || this.rest > 0) return false;
    this.ms += dtMs;
    if (this.ms < this.needMs) return false;
    this.reset();
    return true;
  }
  /** Used up: it must be let go before it counts again. */
  reset(): void {
    this.ms = 0;
    this.armed = false;
    this.rest = this.cooldownMs;
  }
}

/** A hand that stays in one place. */
export class Still {
  private x = 0;
  private y = 0;
  private ms = 0;
  constructor(private readonly radius = 0.34) {}
  /** How long it has stayed, ms. */
  update(x: number, y: number, dtMs: number): number {
    if (Math.hypot(x - this.x, y - this.y) > this.radius) {
      this.x = x;
      this.y = y;
      this.ms = 0;
    } else {
      this.ms += dtMs;
      // The middle follows slowly, so a trembling hand is still.
      this.x += (x - this.x) * 0.03;
      this.y += (y - this.y) * 0.03;
    }
    return this.ms;
  }
  reset(): void {
    this.ms = 0;
    this.x = this.y = Infinity;
  }
}

export interface Circle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}
/** A round movement: the path turned once around, and stayed about as far from its middle. */
export class CircleFinder {
  private readonly path: { x: number; y: number; t: number }[] = [];
  private restUntil = 0;
  add(x: number, y: number, t: number): Circle | null {
    const last = this.path.at(-1);
    if (last && Math.hypot(x - last.x, y - last.y) < 0.16) return null;
    if (last && Math.hypot(x - last.x, y - last.y) > 2.4) this.path.length = 0;
    this.path.push({ x, y, t });
    while (this.path.length > 90 || (this.path[0] && t - this.path[0].t > 4500)) this.path.shift();
    if (t < this.restUntil || this.path.length < 10) return null;
    // From the newest point back, until the path has gone round.
    for (let from = this.path.length - 9; from >= 0; from--) {
      const start = this.path[from]!;
      if (Math.hypot(start.x - x, start.y - y) > 0.85) continue;
      const found = round(this.path, from);
      if (!found) continue;
      this.path.length = 0;
      this.restUntil = t + 900;
      return found;
    }
    return null;
  }
  reset(): void {
    this.path.length = 0;
  }
}
/** The path from this point on. Runs in every frame: nothing is made for it. */
function round(path: readonly { x: number; y: number }[], from: number): Circle | null {
  const n = path.length - from;
  let [x, y, radius] = [0, 0, 0];
  for (let i = from; i < path.length; i++) {
    x += path[i]!.x / n;
    y += path[i]!.y / n;
  }
  const far = (i: number): number => Math.hypot(path[i]!.x - x, path[i]!.y - y);
  for (let i = from; i < path.length; i++) radius += far(i) / n;
  if (radius < 0.45 || radius > 3.6) return null;
  let uneven = 0;
  for (let i = from; i < path.length; i++) uneven += (far(i) - radius) ** 2 / n;
  if (Math.sqrt(uneven) / radius > 0.3) return null;
  let turned = 0;
  for (let i = from + 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    let d = Math.atan2(b.y - y, b.x - x) - Math.atan2(a.y - y, a.x - x);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    turned += d;
  }
  return Math.abs(turned) > 5.2 ? { x, y, radius } : null;
}

export type Activation = 'continuous' | 'gesture' | 'one-hand';

export interface PenSettings {
  readonly activation: Activation;
  /** The hand that paints; in one-hand control the other one helps. */
  readonly hand: BodySide;
  /** The other hand paints too. */
  readonly both: boolean;
  /** Only this one hand can be used: no gesture may need the other. */
  readonly single: boolean;
}
export interface Pens {
  readonly left: boolean;
  readonly right: boolean;
  /** Gesture Paint is switched on. */
  readonly on: boolean;
  /** 0..1 of the gesture that switches it. */
  readonly progress: number;
}

/** Decides which hands paint right now. */
export class PenControl {
  private on = false;
  private readonly raise = new Hold(550, 700);
  private readonly dwell = new Hold(1300, 500);
  private readonly quiet: Record<BodySide, number> = { left: 0, right: 0 };

  /** No brush touches the canvas for a moment: a menu just closed, or painting begins. */
  rest(ms: number): void {
    this.quiet.left = Math.max(this.quiet.left, ms);
    this.quiet.right = Math.max(this.quiet.right, ms);
  }
  reset(): void {
    this.on = false;
    this.rest(400);
  }

  update(
    hands: HandsReading,
    s: PenSettings,
    dtMs: number,
    still: Readonly<Record<BodySide, number>> = { left: 0, right: 0 },
  ): Pens {
    const main = s.hand;
    const helper: BodySide = main === 'left' ? 'right' : 'left';
    for (const side of ['left', 'right'] as const)
      this.quiet[side] = Math.max(0, this.quiet[side] - dtMs);
    let progress = 0;
    let allowed: boolean;
    if (s.activation === 'continuous') allowed = this.on = true;
    else if (s.single) {
      // One arm only: holding it still lifts the brush and sets it down again.
      if (this.dwell.update(hands[main].active && still[main] > 250, dtMs)) this.on = !this.on;
      progress = this.dwell.progress;
      allowed = this.on;
    } else if (s.activation === 'gesture') {
      if (this.raise.update(hands[helper].raised, dtMs)) this.on = !this.on;
      progress = this.raise.progress;
      allowed = this.on;
    } else allowed = this.on = hands[helper].up;
    const ready = (side: BodySide): boolean =>
      allowed && hands[side].active && this.quiet[side] === 0 && !hands.together;
    const second = s.both && !s.single && s.activation !== 'one-hand';
    // A raised helper switches the brush; it must not draw a line on its way up.
    const busy = s.activation === 'gesture' && hands[helper].raised;
    const pens = { [main]: ready(main), [helper]: second && !busy && ready(helper) } as Record<
      BodySide,
      boolean
    >;
    return { left: pens.left, right: pens.right, on: this.on, progress };
  }
}
