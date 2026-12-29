/**
 * One stroke as it is drawn: a ribbon along the hand's way and stamps beside it. The points written
 * before stay as they are; only the end near the hand is written again.
 */
import { brushOf } from '../brushes';
import type { BrushDefinition, StampLook } from '../brushes/types';
import { colourAt, hueAt, resolvePalette, type PaletteDefinition } from '../core/palettes';
import { copiesOf, type Turn } from '../core/symmetry';
import { POINT_FLOATS, type ArtworkStroke, type StrokeStyle } from '../core/types';
import type { Press, Shape } from './press';
import { ribbonLayout, stampLayout } from './glsl';
import { strideOf } from './press';

/** One place on the line, ready to draw. */
export interface LinePoint {
  x: number;
  y: number;
  z: number;
  w: number;
  /** Units along the whole movement. */
  s: number;
  /** Seconds since the session began. */
  t: number;
  /** Units a second, where `t` does not tell it: a stroke that is painted once more. */
  pace?: number;
}

export const MOST_POINTS = 520;
const RIBBON = strideOf(ribbonLayout);
const STAMP = strideOf(stampLayout);
const ERASER_WIDTH = 0.5;

/** Small seeded generator: the same stroke gets the same flowers every time it is drawn. */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Direction of the line at a point, from its neighbours. */
function along(points: readonly LinePoint[], i: number): [number, number] {
  const a = points[Math.max(0, i - 1)]!;
  const b = points[Math.min(points.length - 1, i + 1)]!;
  const [x, y] = [b.x - a.x, b.y - a.y];
  const long = Math.hypot(x, y);
  return long > 1e-6 ? [x / long, y / long] : [1, 0];
}
/** How sharply the line bends here: + to the left; 1 / radius. */
function bend(points: readonly LinePoint[], i: number): number {
  if (i < 2 || i > points.length - 3) return 0;
  const [ax, ay] = along(points, i - 1);
  const [bx, by] = along(points, i + 1);
  const long = Math.max(1e-4, points[i + 1]!.s - points[i - 1]!.s);
  return Math.asin(Math.max(-1, Math.min(1, ax * by - ay * bx))) / long;
}

/** Writes points `from` on as pairs across the line. Pure: only numbers into `out`. */
export function writeRibbon(
  out: Float32Array,
  points: readonly LinePoint[],
  from: number,
  look: { half: number; colour: (s: number) => readonly [number, number, number] },
): void {
  for (let i = from; i < points.length; i++) {
    const p = points[i]!;
    const [dx, dy] = along(points, i);
    const half = look.half * p.w;
    const k = bend(points, i);
    const [r, g, b] = look.colour(p.s);
    const prev = points[Math.max(0, i - 1)]!;
    const pace = p.pace ?? (i ? (p.s - prev.s) / Math.max(0.004, p.t - prev.t) : 0);
    for (const side of [1, -1] as const) {
      // The inside of a tight bend never folds over itself.
      const inner = k * side > 0 ? Math.min(half, 0.96 / Math.abs(k)) : half;
      const at = (i * 2 + (side > 0 ? 0 : 1)) * RIBBON;
      out[at] = p.x;
      out[at + 1] = p.y;
      out[at + 2] = p.z;
      out[at + 3] = -dy;
      out[at + 4] = dx;
      out[at + 5] = side;
      out[at + 6] = inner;
      out[at + 7] = p.s;
      out[at + 8] = p.w;
      out[at + 9] = p.t;
      out[at + 10] = pace;
      out[at + 11] = r;
      out[at + 12] = g;
      out[at + 13] = b;
    }
  }
}

const corners = [
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
] as const;

/** One layer of stamps; each knows how far along the line it has got. */
interface StampRow {
  readonly look: StampLook;
  readonly random: () => number;
  next: number;
}

export class StrokeView {
  readonly brush: BrushDefinition;
  readonly turns: readonly Turn[];
  readonly points: LinePoint[] = [];
  /** Points before this one never change again. */
  settled = 0;
  /** Seconds: when the hand let go. */
  endedAt: number | null = null;
  /** Seconds: when it stopped moving because it became part of the picture. */
  frozenAt: number | null = null;
  readonly ribbon: Shape | null;
  under: Shape | null = null;
  over: Shape | null = null;
  private readonly palette: PaletteDefinition;
  private readonly rows: StampRow[];
  readonly openEnds: [start: boolean, end: boolean];
  readonly from: number;

  constructor(
    private readonly press: Press,
    readonly id: number,
    readonly group: number,
    readonly style: StrokeStyle,
    options: { from?: number; seamStart?: boolean; points?: number } = {},
  ) {
    this.brush = brushOf(style.brush);
    this.turns = copiesOf(style.symmetry);
    this.palette = resolvePalette(style);
    this.from = options.from ?? 0;
    this.openEnds = [!options.seamStart, true];
    const most = Math.min(MOST_POINTS, options.points ?? MOST_POINTS) + 8;
    this.ribbon = style.erase || this.brush.ribbon ? press.ribbon(ribbonLayout, most) : null;
    this.rows = style.erase
      ? []
      : (this.brush.stamps ?? [])
          .filter((look) => !look.extra || style.effects)
          .map((look, i) => {
            const random = seeded(style.seed * 31 + i * 7 + 1);
            return { look, random, next: this.from + look.every * (0.2 + 0.6 * random()) };
          });
  }

  get length(): number {
    return (this.points.at(-1)?.s ?? this.from) - this.from;
  }
  get empty(): boolean {
    return this.points.length < 2;
  }
  /** Half the drawn width at width factor 1. */
  get half(): number {
    if (this.style.erase) return ERASER_WIDTH * this.style.width;
    return this.brush.width * this.style.width * (this.brush.ribbon?.halo ?? 1);
  }
  /** What it costs to draw once more. */
  get cost(): number {
    return this.brush.cost * this.turns.length * Math.max(1, this.length / 12);
  }

  /** The line again from `settled` on, as the sampler has it now. */
  follow(points: readonly LinePoint[], settled: number): void {
    const from = Math.max(0, this.settled - 1);
    this.points.length = Math.min(this.points.length, this.settled);
    for (let i = this.points.length; i < points.length; i++) this.points.push(points[i]!);
    this.settled = settled;
    if (this.ribbon) {
      writeRibbon(this.ribbon.data, this.points, from, {
        half: this.half,
        colour: (s) => this.colour(s),
      });
      const n = this.points.length;
      this.ribbon.count = n > 1 ? (n - 1) * 6 : 0;
      this.ribbon.send(from * 2 * RIBBON, n * 2 * RIBBON);
    }
    if (this.rows.length) this.stamp();
  }
  /** Nothing moves any more: stamps right up to the end. */
  end(now: number, seam = false): void {
    this.settled = this.points.length;
    if (this.rows.length) this.stamp();
    this.endedAt = now;
    this.openEnds[1] = !seam;
  }

  colour(s: number): readonly [number, number, number] {
    return colourAt(this.palette, hueAt(this.style, this.palette, s));
  }

  private stamp(): void {
    const until = this.points[this.settled - 1]?.s ?? this.from;
    for (const row of this.rows) {
      while (row.next < until) {
        this.addStamp(row, row.next);
        row.next += row.look.every * (0.7 + 0.6 * row.random());
      }
    }
  }
  private addStamp(row: StampRow, s: number): void {
    const { look, random } = row;
    // The points are close together, so the nearest one before is near enough to start from.
    let i = this.settled - 1;
    while (i > 1 && this.points[i - 1]!.s > s) i--;
    const [a, b] = [this.points[Math.max(0, i - 1)]!, this.points[i]!];
    const u = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 0;
    const [dx, dy] = along(this.points, i);
    const wide = this.brush.width * this.style.width;
    const off = (random() * 2 - 1) * look.spread * wide;
    const slip = (random() * 2 - 1) * look.spread * wide * 0.4;
    const x = a.x + (b.x - a.x) * u - dy * off + dx * slip;
    const y = a.y + (b.y - a.y) * u + dx * off + dy * slip;
    const [least, most] = look.size;
    // Many small ones and a few large ones look grown, not printed.
    const size = (least + (most - least) * Math.pow(random(), 1.7)) * this.style.width;
    const turn =
      look.turn === 'random'
        ? random() * Math.PI * 2
        : look.turn === 'along'
          ? Math.atan2(dy, dx) - Math.PI / 2 + (random() - 0.5) * 0.9
          : (random() - 0.5) * 0.7;
    const cell = look.cells[Math.floor(random() * look.cells.length)]!;
    const [A, B, C] = look.tint(this.colour(s), random);
    const shape = this.room(look.under === true);
    const at = (shape.count / 6) * 4 * STAMP;
    const born = a.t + (b.t - a.t) * u;
    corners.forEach(([cx, cy], k) => {
      shape.data.set(
        [
          x,
          y,
          a.z,
          cx,
          cy,
          size,
          turn,
          cell,
          born,
          look.grow,
          look.sway,
          look.light,
          look.gain,
          ...A,
          ...B,
          ...C,
        ],
        at + k * STAMP,
      );
    });
    shape.count += 6;
    shape.send(at, at + 4 * STAMP);
  }
  /** Room for one more stamp: the buffer doubles when it is full. */
  private room(under: boolean): Shape {
    const now = under ? this.under : this.over;
    if (now && (now.count / 6 + 1) * 4 * STAMP <= now.data.length) return now;
    const next = this.press.stamps(stampLayout, now ? (now.data.length / 4 / STAMP) * 2 : 32);
    if (now) {
      next.data.set(now.data);
      next.count = now.count;
      next.send(0, now.data.length);
      now.dispose();
    }
    if (under) this.under = next;
    else this.over = next;
    return next;
  }

  /** The stroke as data, to keep. */
  toStroke(): ArtworkStroke {
    const points = new Float32Array(this.points.length * POINT_FLOATS);
    this.points.forEach((p, i) => points.set([p.x, p.y, p.z, p.w, p.t * 1000], i * POINT_FLOATS));
    return {
      ...this.style,
      id: this.id,
      group: this.group,
      from: this.from,
      seams: [!this.openEnds[0], !this.openEnds[1]],
      points,
    };
  }

  dispose(): void {
    this.ribbon?.dispose();
    this.under?.dispose();
    this.over?.dispose();
    this.under = this.over = null;
  }
}
