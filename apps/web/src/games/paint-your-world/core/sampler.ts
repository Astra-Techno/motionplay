/**
 * Turns the places of a hand into a smooth line. New points come by distance, never by frame: a hand
 * that stands still adds nothing, a slow device and a fast one draw the same line. Pure.
 */
export interface Sample {
  x: number;
  y: number;
  z: number;
  /** Length of the line up to here. */
  s: number;
  /** Smoothed pace of the hand here, units a second. */
  v: number;
  /** ms. */
  t: number;
}

export interface SamplerOptions {
  /** The hand must move this far before a line begins. */
  readonly startAfter: number;
  /** Distance between the bends the hand sets. */
  readonly knot: number;
  /** Longest distance between two samples on the curve. */
  readonly step: number;
  /** A jump longer than this is never joined (units). */
  readonly breakAt: number;
}
export const defaultSampler: SamplerOptions = {
  startAfter: 0.09,
  knot: 0.16,
  step: 0.055,
  breakAt: 3.2,
};

interface Knot {
  x: number;
  y: number;
  z: number;
  v: number;
  t: number;
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Point on a centripetal Catmull-Rom curve between b and c. */
function curve(a: Knot, b: Knot, c: Knot, d: Knot, u: number): { x: number; y: number; z: number } {
  const gap = (p: Knot, q: Knot): number =>
    Math.max(1e-3, Math.sqrt(Math.hypot(p.x - q.x, p.y - q.y)));
  const t1 = gap(a, b);
  const t2 = t1 + gap(b, c);
  const t3 = t2 + gap(c, d);
  const t = mix(t1, t2, u);
  const at = (k: 'x' | 'y'): number => {
    const a1 = (a[k] * (t1 - t) + b[k] * t) / t1;
    const a2 = (b[k] * (t2 - t) + c[k] * (t - t1)) / (t2 - t1);
    const a3 = (c[k] * (t3 - t) + d[k] * (t - t2)) / (t3 - t2);
    const b1 = (a1 * (t2 - t) + a2 * t) / t2;
    const b2 = (a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1);
    return (b1 * (t2 - t) + b2 * (t - t1)) / (t2 - t1);
  };
  return { x: at('x'), y: at('y'), z: mix(b.z, c.z, u) };
}

export class StrokeSampler {
  /** The line so far. The last ones, from `settled` on, still move with the hand. */
  readonly samples: Sample[] = [];
  settled = 0;
  private readonly knots: Knot[] = [];
  private begun = false;
  private origin: Knot | null = null;
  private pace = 0;
  private last: Knot | null = null;

  constructor(private readonly o: SamplerOptions = defaultSampler) {}

  get length(): number {
    return this.samples.at(-1)?.s ?? 0;
  }

  /**
   * The hand is here now. False when it jumped: the line ends where it was, and the caller begins a
   * new one, so a lost hand never leaves a straight line across the picture.
   */
  add(x: number, y: number, z: number, t: number): boolean {
    const now: Knot = { x, y, z, v: this.pace, t };
    const last = this.last;
    if (last) {
      const d = Math.hypot(x - last.x, y - last.y);
      if (d > this.o.breakAt) return false;
      const dt = Math.max(1, t - last.t);
      this.pace += ((d / dt) * 1000 - this.pace) * (1 - Math.exp(-dt / 90));
      now.v = this.pace;
    }
    this.last = now;
    if (!this.begun) {
      this.origin ??= now;
      if (Math.hypot(x - this.origin.x, y - this.origin.y) < this.o.startAfter) return true;
      this.begun = true;
      this.knots.push(this.origin);
    }
    const from = this.knots.at(-1)!;
    if (Math.hypot(x - from.x, y - from.y) >= this.o.knot) {
      this.knots.push(now);
      this.settle();
    }
    this.tail(now);
    return true;
  }

  /** Begins a line that goes on exactly where another one was cut, with its bend. */
  static continued(from: StrokeSampler): StrokeSampler {
    const next = new StrokeSampler(from.o);
    next.begun = true;
    next.pace = from.pace;
    next.last = from.last;
    next.knots.push(...from.knots.slice(-3));
    const at = from.samples.at(-1);
    if (at) next.samples.push({ ...at, s: 0 });
    next.settled = next.samples.length;
    return next;
  }

  /** The bend before the newest one can't change any more. */
  private settle(): void {
    const k = this.knots;
    if (k.length < 3) return;
    const [b, c, d] = [k.at(-3)!, k.at(-2)!, k.at(-1)!];
    const a = k.at(-4) ?? b;
    this.samples.length = this.settled;
    if (!this.samples.length) this.push(b, b);
    this.between(a, b, c, d);
    this.settled = this.samples.length;
    if (k.length > 8) k.splice(0, k.length - 5);
  }

  /** From the last fixed bend to the hand, drawn anew every time. */
  private tail(now: Knot): void {
    this.samples.length = this.settled;
    const k = this.knots;
    if (!this.samples.length) this.push(k[0]!, k[0]!);
    const c = k.at(-1)!;
    const b = k.at(-2);
    if (b) this.between(k.at(-3) ?? b, b, c, now);
    if (now !== c && Math.hypot(now.x - c.x, now.y - c.y) > 1e-3)
      this.between(b ?? c, c, now, { ...now, x: 2 * now.x - c.x, y: 2 * now.y - c.y });
  }

  private between(a: Knot, b: Knot, c: Knot, d: Knot): void {
    const long = Math.hypot(c.x - b.x, c.y - b.y);
    const n = Math.max(1, Math.ceil(long / this.o.step));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      this.push(curve(a, b, c, d, u), { v: mix(b.v, c.v, u), t: mix(b.t, c.t, u) });
    }
  }

  private push(p: { x: number; y: number; z: number }, q: { v: number; t: number }): void {
    const last = this.samples.at(-1);
    const d = last ? Math.hypot(p.x - last.x, p.y - last.y) : 0;
    if (last && d < 1e-5) return;
    this.samples.push({ x: p.x, y: p.y, z: p.z, s: (last?.s ?? 0) + d, v: q.v, t: q.t });
  }
}
