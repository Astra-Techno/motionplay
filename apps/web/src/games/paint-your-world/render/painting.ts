/**
 * The artwork: strokes on their way into one picture. New strokes are alive and move; once there are
 * more than this device can keep alive, the oldest becomes part of the picture for good. The last
 * ones can still be taken back, because the picture without them is kept as well. So an hour of
 * painting needs no more memory than a minute, and nothing the player made is ever thrown away.
 */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Effect } from '@babylonjs/core/Materials/effect';
import { brushOf } from '../brushes';
import { StrokeSampler, type Sample } from '../core/sampler';
import { copiesOf, type Turn } from '../core/symmetry';
import {
  POINT_FLOATS,
  type ArtworkStroke,
  type StrokeStyle,
  type SymmetryKind,
} from '../core/types';
import { MOST_COPIES, eraserGlsl, programName, ribbonProgram, stampProgram } from './glsl';
import type { Picture, Press, Program, Shape } from './press';
import type { Sparks } from './sparks';
import { MOST_POINTS, StrokeView, type LinePoint } from './strokeView';

export interface Limits {
  /** Movements that can be taken back. */
  readonly undo: number;
  /** What may stay alive, in cost units (see `StrokeView.cost`). */
  readonly alive: number;
  /** Points kept to paint the artwork again (replay, large export). */
  readonly points: number;
  /** Brushes leave their finest parts out. */
  readonly simple?: boolean;
}

interface Common {
  readonly group: number;
  /** Counted over all canvases that lie behind each other. */
  readonly order: number;
  /** When it was finished, seconds. */
  readonly at: number;
}
type Entry =
  | (Common & { readonly kind: 'stroke'; readonly view: StrokeView })
  | (Common & { readonly kind: 'clear' });
/** The last thing that can be taken back. */
export interface LastEntry {
  readonly group: number;
  readonly order: number;
  readonly at: number;
  /** An eraser's: when it came down. */
  readonly rubbedFrom: number | null;
}
/** Numbers that several paintings share, so that all of them know what came first. */
export class Ticket {
  id = 1;
  group = 1;
  order = 1;
}
/** A finished movement and its place among all of them. */
export interface KeptStroke {
  readonly stroke: ArtworkStroke;
  readonly order: number;
}

/** A line that is being drawn right now. */
export interface Drawing {
  readonly style: StrokeStyle;
  readonly group: number;
  sampler: StrokeSampler;
  view: StrokeView;
  widths: number[];
  sparksAt: number;
}

/** Pixels of the picture, and half its size in the stage's units. */
export interface CanvasSize {
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
}
/** From the stage's units to the picture, seen straight from the front. */
export const flatView = (size: { readonly x: number; readonly y: number }): Float32Array =>
  new Float32Array([1 / size.x, 0, 0, 0, 0, 1 / size.y, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);

/** The points of a kept stroke, ready to draw; born at `t`, one after the other. */
export function lineOf(stroke: ArtworkStroke, n: number, t: number): LinePoint[] {
  const { points } = stroke;
  const line: LinePoint[] = [];
  let s = stroke.from;
  for (let i = 0; i < n; i++) {
    const at = i * POINT_FLOATS;
    const [x, y, z, w] = [points[at]!, points[at + 1]!, points[at + 2]!, points[at + 3]!];
    const last = line[i - 1];
    const d = last ? Math.hypot(x - last.x, y - last.y) : 0;
    s += d;
    // As quick as the hand was then.
    const pace = last ? (d * 1000) / Math.max(4, points[at + 4]! - points[at - 1]!) : 0;
    line.push({ x, y, z, w, s, t: t + i * 0.004, pace });
  }
  return line;
}

export interface PaintingOptions {
  readonly size: CanvasSize;
  readonly atlas: BaseTexture;
  readonly noise: BaseTexture;
  readonly limits: () => Limits;
  readonly sparks: Sparks | null;
  readonly ticket?: Ticket;
}

export class Painting {
  /** What is seen: the picture and everything alive on it. */
  shown: Picture;
  /** Everything that no longer moves. */
  private still: Picture;
  /** The same without what can be taken back. */
  private base: Picture;
  private readonly entries: Entry[] = [];
  /** So many entries from the front are in `still` already. */
  private baked = 0;
  private readonly undone: Entry[][] = [];
  private readonly drawings = new Set<Drawing>();
  private readonly strokes: KeptStroke[] = [];
  private pointCount = 0;
  private wasCut = false;
  private readonly ticket: Ticket;
  private matrix: Float32Array;
  size: CanvasSize;
  private readonly turnData = new Float32Array(MOST_COPIES * 4);
  private now = 0;
  /** The background is white: brushes that would vanish on it draw darker. */
  onLight = false;
  private gone = false;
  /** `shown` differs from `still`. */
  private mixed = true;
  /** Grows with every change of what is kept. */
  revision = 0;

  constructor(
    private readonly press: Press,
    private readonly o: PaintingOptions,
  ) {
    this.size = o.size;
    this.ticket = o.ticket ?? new Ticket();
    const { width, height } = o.size;
    this.shown = press.picture('pw shown', width, height);
    this.still = press.picture('pw still', width, height);
    this.base = press.picture('pw base', width, height);
    this.matrix = flatView(o.size);
  }

  /** Another screen shape or picture quality: the artwork stays where it is. */
  resize(size: CanvasSize): void {
    const was = this.size;
    const fit = (old: Picture, name: string): Picture => {
      const next = this.press.picture(name, size.width, size.height);
      this.press.refit(old, next, was, size);
      old.dispose();
      return next;
    };
    this.still = fit(this.still, 'pw still');
    this.base = fit(this.base, 'pw base');
    this.shown.dispose();
    this.shown = this.press.picture('pw shown', size.width, size.height);
    this.size = size;
    this.matrix = flatView(size);
    this.mixed = true;
  }

  /** Nothing was ever painted here, or nothing of it can come back. */
  get unused(): boolean {
    const { entries, undone, drawings, pointCount, wasCut } = this;
    return !entries.length && !undone.length && !drawings.size && !pointCount && !wasCut;
  }
  get last(): LastEntry | null {
    const e = this.entries.at(-1);
    if (!e) return null;
    let rubbedFrom: number | null = null;
    if (e.kind === 'stroke' && e.view.style.erase) {
      // A long movement is several pieces.
      const first = this.entries.find((o) => o.group === e.group);
      rubbedFrom = (first?.kind === 'stroke' && first.view.points[0]?.t) || e.at;
    }
    return { group: e.group, order: e.order, at: e.at, rubbedFrom };
  }
  get canUndo(): boolean {
    return this.entries.length > 0;
  }
  get canRedo(): boolean {
    return this.undone.length > 0;
  }
  get isEmpty(): boolean {
    if (this.drawings.size) return false;
    const last = this.entries.at(-1);
    if (last) return last.kind === 'clear';
    if (this.wasCut) return false;
    // Strokes that were taken back are still kept for a while.
    let back = 0;
    for (const list of this.undone) for (const e of list) if (e.kind === 'stroke') back++;
    return this.strokes.length <= back;
  }
  /** What the diagnostics and the tests look at. */
  get stats(): { alive: number; kept: number; points: number; strokes: number; cut: boolean } {
    return {
      alive: this.entries.length - this.baked,
      kept: this.entries.length,
      points: this.pointCount,
      strokes: this.strokes.length,
      cut: this.wasCut,
    };
  }

  // ---- Drawing a line

  begin(style: StrokeStyle, group = this.ticket.group++): Drawing {
    this.forgetUndone();
    if (style.erase) this.bakeAll(); // only what is in the picture can be rubbed out
    return this.open(style, group, new StrokeSampler(), {});
  }
  private open(
    style: StrokeStyle,
    group: number,
    sampler: StrokeSampler,
    options: { from?: number; seamStart?: boolean },
  ): Drawing {
    const view = new StrokeView(this.press, this.ticket.id++, group, style, options);
    const drawing: Drawing = { style, group, sampler, view, widths: [], sparksAt: 0 };
    this.drawings.add(drawing);
    return drawing;
  }

  /** The hand is here. False: it jumped, so this line has ended and a new one must begin. */
  move(d: Drawing, x: number, y: number, z: number, now: number): boolean {
    if (!this.drawings.has(d)) return false;
    if (!d.sampler.add(x, y, z, now * 1000)) {
      this.end(d, now);
      return false;
    }
    this.follow(d);
    if (d.sampler.samples.length > MOST_POINTS - 60) this.split(d, now);
    return true;
  }

  private follow(d: Drawing): void {
    const { samples, settled } = d.sampler;
    if (samples.length < 2) return;
    const { pace } = brushOf(d.style.brush);
    const from = Math.max(0, d.view.settled - 1);
    const point = (s: Sample, i: number): LinePoint => {
      // Slow and quick hands draw differently, but the width never jumps.
      const k = Math.min(1, s.v / 11);
      const wish = pace[0] + (pace[1] - pace[0]) * k * (2 - k);
      const before = d.widths[i - 1] ?? wish;
      const w = before + (wish - before) * 0.16;
      d.widths[i] = w;
      return { x: s.x, y: s.y, z: s.z, w, s: d.view.from + s.s, t: s.t / 1000 };
    };
    d.widths.length = Math.min(d.widths.length, from);
    const points = d.view.points.slice(0, from);
    for (let i = from; i < samples.length; i++) points.push(point(samples[i]!, i));
    d.view.follow(points, settled);
    this.mixed = true;
  }

  /** A line without an end becomes several pieces that nobody can tell apart. */
  private split(d: Drawing, now: number): void {
    const next = StrokeSampler.continued(d.sampler);
    const width = d.widths.at(-1);
    d.view.end(now, true);
    this.keep(d.view);
    d.sampler = next;
    d.view = new StrokeView(this.press, this.ticket.id++, d.group, d.style, {
      from: d.view.from + d.view.length,
      seamStart: true,
    });
    d.widths = width === undefined ? [] : [width];
  }

  end(d: Drawing, now: number): void {
    if (!this.drawings.delete(d)) return;
    if (d.view.empty) {
      d.view.dispose();
      return;
    }
    d.view.end(now);
    this.keep(d.view);
  }
  endAll(now: number): void {
    for (const d of [...this.drawings]) this.end(d, now);
  }

  /** A stroke that is there already: from a saved artwork, or placed by a mode. */
  add(stroke: ArtworkStroke, now: number, instant = true): void {
    const view = this.viewOf(stroke, now, instant);
    if (view) this.keep(view, stroke);
  }
  private viewOf(stroke: ArtworkStroke, now: number, instant: boolean): StrokeView | null {
    const n = Math.min(MOST_POINTS, stroke.points.length / POINT_FLOATS);
    if (n < 2) return null;
    const view = new StrokeView(this.press, this.ticket.id++, stroke.group, stroke, {
      from: stroke.from,
      seamStart: stroke.seams[0],
      points: n,
    });
    this.ticket.group = Math.max(this.ticket.group, stroke.group + 1);
    // Grown up already, or growing from now on.
    view.follow(lineOf(stroke, n, instant ? now - 60 : now), n);
    view.end(now, stroke.seams[1]);
    return view;
  }

  /** A kept stroke once more, growing point by point (see export/replay.ts). */
  repeat(stroke: ArtworkStroke): Drawing {
    if (stroke.erase) this.bakeAll();
    const { from, seams } = stroke;
    this.ticket.group = Math.max(this.ticket.group, stroke.group + 1);
    return this.open(stroke, stroke.group, new StrokeSampler(), { from, seamStart: seams[0] });
  }
  /** It has got as far as these points. */
  repeatTo(d: Drawing, points: readonly LinePoint[]): void {
    // The last ones still bend with what follows, as they did under the hand.
    d.view.follow(points, Math.max(d.view.settled, points.length - 3));
    this.mixed = true;
  }
  repeatEnd(d: Drawing, stroke: ArtworkStroke, now: number): void {
    if (!this.drawings.delete(d)) return;
    if (d.view.empty) return d.view.dispose();
    d.view.end(now, stroke.seams[1]);
    this.keep(d.view, stroke);
  }
  /** Has the programs for these strokes made, so that none is drawn too early. */
  prepare(strokes: readonly StrokeStyle[]): void {
    this.press.program('pw stamps', stampProgram);
    const kinds = new Map(strokes.map((s) => [s.erase ? 'erase' : s.brush, s]));
    for (const style of kinds.values()) this.ribbonOf(style);
  }
  private ribbonOf(style: StrokeStyle): Program | null {
    const brush = brushOf(style.brush);
    const glsl = style.erase ? eraserGlsl : brush.ribbon?.glsl;
    if (!glsl) return null;
    const name = style.erase ? 'pw eraser' : programName(brush);
    return this.press.known(name) ?? this.press.program(name, ribbonProgram(glsl));
  }

  /**
   * Strokes once more into a picture of any size, for a large export. Between a few of them the page
   * takes a breath. False when it was interrupted by the end of the game.
   */
  async printInto(to: Picture, strokes: readonly ArtworkStroke[], now: number): Promise<boolean> {
    let since = performance.now();
    for (const stroke of strokes) {
      const view = this.viewOf(stroke, now, true);
      if (!view) continue;
      this.press.into(to, () => this.draw(view, now));
      view.dispose();
      if (performance.now() - since < 12) continue;
      await new Promise((r) => setTimeout(r));
      if (this.gone) return false;
      since = performance.now();
    }
    return true;
  }

  private keep(view: StrokeView, stroke = view.toStroke()): void {
    const order = this.ticket.order++;
    const at = view.endedAt ?? this.now;
    this.entries.push({ kind: 'stroke', group: view.group, order, at, view });
    if (view.style.erase) this.bakeAll();
    this.strokes.push({
      stroke: stroke.id === view.id ? stroke : { ...stroke, id: view.id },
      order,
    });
    this.pointCount += stroke.points.length / POINT_FLOATS;
    const { points } = this.o.limits();
    while (this.pointCount > points && this.strokes.length > 1) {
      this.pointCount -= this.strokes.shift()!.stroke.points.length / POINT_FLOATS;
      this.wasCut = true; // still in the picture, no longer as a movement
    }
    this.revision++;
    this.mixed = true;
    this.tidy();
  }

  // ---- Taking back

  undo(now: number): boolean {
    this.endAll(now);
    const last = this.entries.at(-1);
    if (!last) return false;
    const taken: Entry[] = [];
    while (this.entries.at(-1)?.group === last.group) taken.unshift(this.entries.pop()!);
    this.undone.push(taken);
    const inPicture = this.baked > this.entries.length;
    this.baked = Math.min(this.baked, this.entries.length);
    if (inPicture) this.rebuild();
    this.changed();
    return true;
  }
  redo(): boolean {
    const back = this.undone.pop();
    if (!back) return false;
    for (const entry of back) {
      this.entries.push(entry);
      if (entry.kind === 'clear' || entry.view.style.erase) this.bakeAll();
    }
    this.changed();
    this.tidy();
    return true;
  }
  /** Everything goes, and can still be brought back. */
  clear(now: number, group = this.ticket.group++): void {
    this.endAll(now);
    this.forgetUndone();
    this.entries.push({ kind: 'clear', group, order: this.ticket.order++, at: now });
    this.bakeAll();
    this.changed();
  }
  /** A new canvas for somebody else: nothing can be brought back. */
  reset(): void {
    for (const d of this.drawings) d.view.dispose();
    this.drawings.clear();
    this.forgetUndone();
    for (const e of this.entries) if (e.kind === 'stroke') e.view.dispose();
    this.entries.length = this.strokes.length = 0;
    this.baked = this.pointCount = 0;
    this.wasCut = false;
    for (const picture of [this.base, this.still, this.shown]) this.press.clear(picture);
    this.o.sparks?.clear();
    this.revision++;
    this.mixed = true;
  }
  private changed(): void {
    this.revision++;
    this.mixed = true;
  }
  /** What was taken back is gone for good. */
  forgetUndone(): void {
    for (const list of this.undone)
      for (const e of list) {
        if (e.kind !== 'stroke') continue;
        e.view.dispose();
        const at = this.strokes.findIndex((s) => s.stroke.id === e.view.id);
        if (at < 0) continue;
        this.pointCount -= this.strokes[at]!.stroke.points.length / POINT_FLOATS;
        this.strokes.splice(at, 1);
      }
    this.undone.length = 0;
  }

  /** The movements that made what is seen now. */
  document(): { strokes: ArtworkStroke[]; truncated: boolean } {
    const { strokes, truncated } = this.movements();
    return { strokes: strokes.map((s) => s.stroke), truncated };
  }
  movements(): { strokes: KeptStroke[]; truncated: boolean } {
    const gone = new Set(
      this.undone.flat().flatMap((e) => (e.kind === 'stroke' ? [e.view.id] : [])),
    );
    const clear = this.entries.filter((e) => e.kind === 'clear').at(-1);
    const strokes = this.strokes.filter(
      ({ stroke: s }) => !gone.has(s.id) && (clear === undefined || s.group > clear.group),
    );
    return { strokes, truncated: this.wasCut && clear === undefined };
  }

  // ---- Into the picture

  private bakeAll(): void {
    while (this.baked < this.entries.length) this.bakeNext();
  }
  private bakeNext(): void {
    const entry = this.entries[this.baked++]!;
    if (entry.kind === 'stroke') entry.view.frozenAt ??= this.now;
    this.print(entry, this.still);
    this.mixed = true;
  }
  private print(entry: Entry, to: Picture): void {
    if (entry.kind === 'clear') this.press.clear(to);
    else this.press.into(to, () => this.draw(entry.view, entry.view.frozenAt ?? this.now));
  }
  private rebuild(): void {
    this.press.copy(this.base, this.still);
    for (let i = 0; i < this.baked; i++) this.print(this.entries[i]!, this.still);
  }
  /** Keeps what is alive and what can be taken back within this device's limits. */
  private tidy(): void {
    const { undo, alive } = this.o.limits();
    let cost = 0;
    for (let i = this.baked; i < this.entries.length; i++) {
      const e = this.entries[i]!;
      if (e.kind === 'stroke') cost += e.view.cost;
    }
    while (this.baked < this.entries.length) {
      const e = this.entries[this.baked]!;
      if (e.kind === 'stroke') {
        // It finishes growing first, unless this device is far behind.
        const grown = this.now - (e.view.endedAt ?? this.now) > e.view.brush.settles;
        if (cost <= alive || (!grown && cost < alive * 3)) break;
        cost -= e.view.cost;
      }
      this.bakeNext();
    }
    const groups = new Set(this.entries.map((e) => e.group));
    while (groups.size > undo && this.entries.length) {
      const { group } = this.entries[0]!;
      this.settleFirst();
      if (this.entries[0]?.group !== group) groups.delete(group);
    }
  }
  /** The groups that can still be taken back, the oldest first. */
  groups(into: Map<number, number>): void {
    for (const e of this.entries) if (!into.has(e.group)) into.set(e.group, e.order);
  }
  /** This movement can't be taken back any more, nor what came before it. */
  settle(group: number): void {
    if (!this.entries.some((e) => e.group === group)) return;
    while (this.entries.some((e) => e.group === group)) this.settleFirst();
  }
  private settleFirst(): void {
    const first = this.entries[0]!;
    if (!this.baked) this.bakeNext();
    this.print(first, this.base);
    this.entries.shift();
    this.baked--;
    if (first.kind === 'stroke') return first.view.dispose();
    // What was wiped away for good belongs to no replay any more.
    const left = this.strokes.filter((s) => s.stroke.group > first.group);
    this.strokes.length = 0;
    this.strokes.push(...left);
    this.pointCount = left.reduce((n, s) => n + s.stroke.points.length / POINT_FLOATS, 0);
    this.wasCut = false;
  }

  /**
   * Every frame: draws what is alive into `shown`. Seconds since the session began. False when the
   * picture stayed as it was.
   */
  frame(now: number, symmetry: SymmetryKind): boolean {
    this.now = now;
    this.tidy();
    for (const d of this.drawings)
      if (d.style.erase && !d.view.empty) this.press.into(this.still, () => this.draw(d.view, now));
    const { sparks } = this.o;
    const flying = sparks?.alive(now) ?? false;
    const alive = this.baked < this.entries.length || this.drawings.size > 0 || flying;
    if (!alive && !this.mixed) return false;
    this.press.copy(this.still, this.shown);
    this.press.into(this.shown, () => {
      for (let i = this.baked; i < this.entries.length; i++) {
        const e = this.entries[i]!;
        if (e.kind === 'stroke') this.draw(e.view, now);
      }
      for (const d of this.drawings) if (!d.style.erase) this.draw(d.view, now);
      if (flying && sparks) {
        sparks.flush();
        this.press.shape(
          sparks.program,
          sparks.shape,
          'over',
          this.useTurns(copiesOf(symmetry)),
          (e) => {
            this.common(e, now, 1);
            e.setTexture('atlas', this.o.atlas);
          },
        );
      }
    });
    this.mixed = alive;
    return true;
  }

  private useTurns(turns: readonly Turn[]): number {
    const n = Math.min(turns.length, MOST_COPIES);
    for (let i = 0; i < n; i++) {
      const t = turns[i]!;
      this.turnData.set([t.a, t.b, t.c, t.d], i * 4);
    }
    return n;
  }
  private common(e: Effect, now: number, strength: number): void {
    e.setMatrices('view', this.matrix);
    e.setFloatArray4('turns', this.turnData);
    e.setFloat('now', now);
    e.setFloat('strength', strength);
  }

  private draw(view: StrokeView, now: number): void {
    const { press } = this;
    const { brush, style } = view;
    const copies = this.useTurns(view.turns);
    const stamps = (shape: Shape | null): void => {
      if (!shape) return;
      press.shape(press.program('pw stamps', stampProgram), shape, 'over', copies, (e) => {
        this.common(e, now, brush.opacity);
        e.setTexture('atlas', this.o.atlas);
      });
    };
    stamps(view.under);
    const program = view.ribbon && this.ribbonOf(style);
    if (view.ribbon && program) {
      const [start, end] = view.openEnds;
      const from = view.from;
      const taper = style.erase ? 0.35 : (brush.ribbon?.taper ?? 0.4) * Math.sqrt(style.width);
      press.shape(program, view.ribbon, style.erase ? 'erase' : 'over', copies, (e) => {
        this.common(e, now, style.erase ? 1 : brush.opacity);
        e.setFloat4('ends', from, from + view.length, taper, (start ? 1 : 0) + (end ? 2 : 0));
        e.setFloat('seed', (style.seed * 0.618) % 1);
        e.setFloat('beauty', style.effects ? 1 : 0);
        e.setFloat('unit', view.unit);
        e.setFloat('rich', this.o.limits().simple ? 0 : 1);
        e.setFloat('onLight', this.onLight ? 1 : 0);
        e.setTexture('noiseMap', this.o.noise);
      });
    }
    stamps(view.over);
  }

  dispose(): void {
    this.gone = true;
    this.reset();
    for (const picture of [this.base, this.still, this.shown]) picture.dispose();
  }
}
