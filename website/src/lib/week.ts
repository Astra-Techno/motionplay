/**
 * The weekly challenge: reach targets with your hands for half a minute. Everybody gets the same
 * targets in the same week, so the scores can be compared, and every week has another twist. In the
 * code and in contracts/stars.json they are stars. Pure: time and hands come from outside.
 */
export const roundMs = 30_000;
/** What makes this week different. */
export const twists = ['classic', 'chilli', 'hands'] as const;
export type Twist = (typeof twists)[number];

/** Weeks are counted from this Monday, in UTC, so the whole world changes over together. */
const firstMonday = Date.UTC(2026, 11, 28);
const weekMs = 7 * 24 * 3600 * 1000;
export const weekOf = (now: number): number =>
  Math.max(0, Math.floor((now - firstMonday) / weekMs));
export const twistOf = (week: number): Twist => twists[week % twists.length]!;
export const weekEnds = (week: number): number => firstMonday + (week + 1) * weekMs;

export type Hand = 'left' | 'right';
export interface Star {
  readonly id: number;
  /** From the middle of the shoulders, x to the right and y up; 1 is about as far as an arm reaches. */
  readonly x: number;
  readonly y: number;
  /** When it comes and goes (ms from the start). */
  readonly from: number;
  readonly until: number;
  readonly kind: 'star' | 'gold' | 'chilli';
  /** In the week of the hands: only this hand can catch it. */
  readonly hand: Hand | null;
}
export const worth = { star: 1, gold: 3, chilli: -2 } as const;

/** Small seeded generator (mulberry32), as in the games. */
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

/** All stars of a round, in the order they come. */
export function starsOf(week: number): Star[] {
  const random = seeded(7919 * (week + 1));
  const twist = twistOf(week);
  const out: Star[] = [];
  let at = 400;
  let last = { x: 0, y: 0.6 };
  for (let id = 0; at < roundMs - 900; id++) {
    // Never on top of the last one, and within reach of somebody who stands still.
    let x: number;
    let y: number;
    do {
      const angle = Math.PI * (random() * 1.1 - 0.05);
      const far = 0.68 + 0.32 * random();
      x = Math.cos(angle) * far;
      y = Math.sin(angle) * 0.92 * far;
    } while (Math.hypot(x - last.x, y - last.y) < 0.4);
    last = { x, y };
    const roll = random();
    const kind = twist === 'chilli' && roll < 0.28 ? 'chilli' : roll > 0.9 ? 'gold' : 'star';
    const speed = at / roundMs;
    out.push({
      id,
      x,
      y,
      from: at,
      until: at + (kind === 'gold' ? 1300 : 2100) - 500 * speed,
      kind,
      hand: twist === 'hands' ? (x < 0 === random() < 0.85 ? 'left' : 'right') : null,
    });
    at += 900 - 380 * speed;
  }
  return out;
}
/** The best anybody can do in a week; more than that was not played. */
export const mostIn = (week: number): number =>
  starsOf(week).reduce((n, s) => n + Math.max(0, worth[s.kind]), 0);

/** Where a hand (or a finger on the screen) is, measured like the stars. */
export interface Touch {
  readonly x: number;
  readonly y: number;
  readonly hand: Hand | null;
}
export interface Caught {
  readonly star: Star;
  readonly points: number;
}

export class WeekRound {
  points = 0;
  time = 0;
  /** What the server counts again: [star, milliseconds from the start], in the order caught. */
  readonly caught: [id: number, at: number][] = [];
  private readonly gone = new Set<number>();
  readonly stars: readonly Star[];
  constructor(week: number) {
    this.stars = starsOf(week);
  }
  get over(): boolean {
    return this.time >= roundMs;
  }
  get live(): Star[] {
    return this.stars.filter(
      (s) => s.from <= this.time && this.time < s.until && !this.gone.has(s.id),
    );
  }
  /** `reach` is how near a hand must come. */
  advance(ms: number, touches: readonly Touch[], reach = 0.24): Caught[] {
    this.time = Math.min(roundMs, this.time + Math.max(0, ms));
    const out: Caught[] = [];
    for (const star of this.live) {
      const hit = touches.some(
        (t) =>
          (star.hand === null || t.hand === null || t.hand === star.hand) &&
          Math.hypot(t.x - star.x, t.y - star.y) < reach,
      );
      if (!hit) continue;
      this.gone.add(star.id);
      this.caught.push([star.id, Math.round(this.time)]);
      const points = worth[star.kind];
      this.points = Math.max(0, this.points + points);
      out.push({ star, points });
    }
    return out;
  }
}
