/**
 * The canvas as the rest of the studio sees it: one sheet, or three behind each other (deep canvas).
 * The sheets before and behind are only made when somebody paints on them, and go when nothing is on
 * them. Taking back, clearing, saving and replays treat all of them as one artwork.
 */
import type { Scene } from '@babylonjs/core/scene';
import {
  MARGIN,
  inOrder,
  planeIds,
  planeOf,
  planes as setups,
  tooOld,
  type PlaneId,
  type Sway,
} from '../core/planes';
import type { ArtworkStroke, StrokeStyle, SymmetryKind } from '../core/types';
import { Display, flatLook, type PlaneLook } from './display';
import {
  Painting,
  Ticket,
  type CanvasSize,
  type Drawing,
  type LastEntry,
  type Limits,
  type PaintingOptions,
} from './painting';
import type { Press } from './press';
import type { LinePoint, StrokeView } from './strokeView';

const looks: Readonly<Record<PlaneId, PlaneLook>> = {
  near: { cut: 1 / MARGIN, shade: 0.62, haze: 0, gain: 1.18 },
  middle: flatLook,
  far: { cut: 1 / MARGIN, shade: 0, haze: 0.42, gain: 0.52 },
};

export interface Sheet {
  readonly id: PlaneId;
  readonly painting: Painting;
  readonly display: Display;
  /** Something on it changed in this frame. */
  moved: boolean;
}
interface Part {
  readonly sheet: Sheet;
  readonly drawing: Drawing;
}
/** A line on its way; the eraser goes through all sheets at once. */
export interface Line {
  readonly style: StrokeStyle;
  readonly group: number;
  /** As the hand draws it, on the sheet it is for. */
  readonly view: StrokeView;
  readonly plane: PlaneId;
  readonly parts: readonly Part[];
}

export interface DepthsOptions extends Omit<PaintingOptions, 'ticket'> {
  readonly scene: Scene;
  /** Place among the pictures on the stage. */
  readonly order: number;
  readonly sway: Sway;
}

export class Depths {
  private odd = false;
  /** The sheet in the middle: it is always there. */
  readonly middle: Sheet;
  private sheets: Sheet[];
  private readonly ticket = new Ticket();
  /** Movements that can be brought back: the sheets each of them was on. */
  private readonly undone: Sheet[][] = [];
  /** Of sheets that are gone: the revision never goes back. */
  private past = 0;
  private light = false;
  private readonly groups = new Map<number, number>();
  /** Units of the artwork in one unit of the stage. */
  private zoom = 1;

  constructor(
    private readonly press: Press,
    private readonly o: DepthsOptions,
  ) {
    this.middle = this.make('middle', o.size);
    this.sheets = [this.middle];
  }

  private make(id: PlaneId, size: CanvasSize): Sheet {
    const { o, press, ticket } = this;
    const deep = id !== 'middle';
    const limits = (): Limits => {
      const l = o.limits();
      if (!deep && this.sheets.length < 2) return l;
      const share = deep ? 0.4 : 0.6;
      return { ...l, alive: l.alive * share, points: l.points * share };
    };
    const painting = new Painting(press, {
      size: this.sizeOf(id, size),
      ...{ atlas: o.atlas, noise: o.noise, limits, ticket },
      sparks: deep ? null : o.sparks,
    });
    painting.onLight = this.light;
    const order = o.order + (id === 'near' ? 0.4 : id === 'far' ? -0.4 : 0);
    const display = new Display(press, o.scene, painting.shown, o.noise, order);
    display.plane = looks[id];
    return { id, painting, display, moved: true };
  }
  private sizeOf(id: PlaneId, size: CanvasSize): CanvasSize {
    if (id === 'middle') return size;
    const { pixels } = setups[id];
    const even = (v: number): number => Math.max(2, Math.round((v * pixels) / 2) * 2);
    return {
      width: even(size.width),
      height: even(size.height),
      x: size.x * MARGIN,
      y: size.y * MARGIN,
    };
  }
  private sheet(id: PlaneId): Sheet {
    const known = this.sheets.find((s) => s.id === id);
    if (known) return known;
    const made = this.make(id, this.size);
    this.sheets = [...this.sheets, made].sort(
      (a, b) => planeIds.indexOf(a.id) - planeIds.indexOf(b.id),
    );
    return made;
  }

  /** From the back to the front, for saved pictures. */
  get all(): readonly Sheet[] {
    return this.sheets;
  }
  /** There is something before or behind the middle. */
  get deep(): boolean {
    return this.sheets.length > 1;
  }
  get size(): CanvasSize {
    return this.middle.painting.size;
  }
  get shown() {
    return this.middle.painting.shown;
  }
  set onLight(on: boolean) {
    this.light = on;
    for (const s of this.sheets) s.painting.onLight = on;
  }

  resize(size: CanvasSize): void {
    for (const s of this.sheets) s.painting.resize(this.sizeOf(s.id, size));
  }

  // ---- What is on it, all sheets together

  get canUndo(): boolean {
    return this.sheets.some((s) => s.painting.canUndo);
  }
  get canRedo(): boolean {
    return this.undone.length > 0;
  }
  get isEmpty(): boolean {
    return this.sheets.every((s) => s.painting.isEmpty);
  }
  get revision(): number {
    return this.sheets.reduce((n, s) => n + s.painting.revision, this.past);
  }
  get stats(): Painting['stats'] {
    const all = this.sheets.map((s) => s.painting.stats);
    const sum = (k: 'alive' | 'kept' | 'points' | 'strokes'): number =>
      all.reduce((n, s) => n + s[k], 0);
    return {
      alive: sum('alive'),
      kept: sum('kept'),
      points: sum('points'),
      strokes: sum('strokes'),
      cut: all.some((s) => s.cut),
    };
  }
  /** The last thing that can be taken back. */
  get last(): LastEntry | null {
    let last: LastEntry | null = null;
    for (const s of this.sheets) {
      const mine = s.painting.last;
      if (mine && (!last || mine.order > last.order)) last = mine;
    }
    return last;
  }
  document(): { strokes: ArtworkStroke[]; truncated: boolean } {
    const all = this.sheets.map((s) => s.painting.movements());
    return {
      strokes: inOrder(all.map((d) => d.strokes)).map((s) => s.stroke),
      truncated: all.some((d) => d.truncated),
    };
  }

  // ---- Lines

  begin(style: StrokeStyle, plane: PlaneId = 'middle'): Line {
    this.forgetUndone();
    const group = this.ticket.group++;
    const mine = style.erase
      ? this.sheets.filter((s) => s === this.middle || !s.painting.unused)
      : [this.sheet(plane)];
    const width = style.erase ? style.width : style.width * setups[plane].width;
    const own: StrokeStyle = { ...style, width };
    return this.lineFrom(
      own,
      group,
      mine.map((sheet) => ({ sheet, drawing: sheet.painting.begin(own, group) })),
    );
  }
  private lineFrom(style: StrokeStyle, group: number, parts: readonly Part[]): Line {
    const first = parts[0]!;
    return {
      ...{ style, group, parts, plane: first.sheet.id },
      get view() {
        return first.drawing.view;
      },
    };
  }
  /** Where a place on the screen is on a sheet right now. */
  private on(sheet: Sheet, x: number, y: number): [number, number] {
    const [ox, oy] = this.o.sway.offset(setups[sheet.id].sway, this.size);
    return [x - ox, y - oy];
  }
  /** The hand is here, on the screen. False: it jumped, so a new line must begin. */
  move(line: Line, x: number, y: number, now: number): boolean {
    let goes = true;
    for (const { sheet, drawing } of line.parts) {
      const [px, py] = this.on(sheet, x, y);
      if (!sheet.painting.move(drawing, px, py, setups[sheet.id].z, now)) goes = false;
    }
    if (!goes) this.end(line, now);
    return goes;
  }
  end(line: Line, now: number): void {
    for (const { sheet, drawing } of line.parts) sheet.painting.end(drawing, now);
  }
  endAll(now: number): void {
    for (const s of this.sheets) s.painting.endAll(now);
  }
  /**
   * Strokes made by the studio around a place on the screen, all of them one movement; `make` gets
   * the place on the sheet, its `z` and the group.
   */
  place(
    plane: PlaneId,
    x: number,
    y: number,
    now: number,
    make: (x: number, y: number, z: number, group: number) => readonly ArtworkStroke[],
  ): void {
    this.forgetUndone();
    const sheet = this.sheet(plane);
    const strokes = make(...this.on(sheet, x, y), setups[plane].z, this.ticket.group++);
    for (const stroke of strokes) sheet.painting.add(stroke, now, false);
  }

  // ---- A replay

  prepare(strokes: readonly ArtworkStroke[]): void {
    for (const id of new Set(strokes.map(planeOf))) this.sheet(id);
    this.middle.painting.prepare(strokes);
  }
  repeat(stroke: ArtworkStroke): Line {
    const sheet = this.sheet(planeOf(stroke));
    return this.lineFrom(stroke, stroke.group, [{ sheet, drawing: sheet.painting.repeat(stroke) }]);
  }
  repeatTo(line: Line, points: readonly LinePoint[]): void {
    for (const { sheet, drawing } of line.parts) sheet.painting.repeatTo(drawing, points);
  }
  repeatEnd(line: Line, stroke: ArtworkStroke, now: number): void {
    for (const { sheet, drawing } of line.parts) sheet.painting.repeatEnd(drawing, stroke, now);
  }

  // ---- Taking back

  undo(now: number): boolean {
    this.endAll(now);
    const { last } = this;
    if (!last) return false;
    const of = this.sheets.filter((s) => s.painting.last?.group === last.group);
    for (const s of of) s.painting.undo(now);
    this.undone.push(of);
    return true;
  }
  redo(): boolean {
    const back = this.undone.pop();
    if (!back) return false;
    for (const s of back) s.painting.redo();
    return true;
  }
  clear(now: number): void {
    this.forgetUndone();
    const group = this.ticket.group++;
    for (const s of this.sheets)
      if (s === this.middle || !s.painting.unused) s.painting.clear(now, group);
  }
  reset(): void {
    this.undone.length = 0;
    for (const s of this.sheets) s.painting.reset();
  }
  private forgetUndone(): void {
    if (!this.undone.length) return;
    this.undone.length = 0;
    for (const s of this.sheets) s.painting.forgetUndone();
  }

  // ---- Every frame

  /** `keep`: somebody may paint near or far any moment, so empty sheets stay. */
  frame(now: number, symmetry: SymmetryKind, keep = false): void {
    if (this.sheets.length > 1) {
      this.tidy(keep);
      this.groups.clear();
      for (const s of this.sheets) s.painting.groups(this.groups);
      for (const group of tooOld(this.groups, this.o.limits().undo))
        for (const s of this.sheets) s.painting.settle(group);
    }
    for (const s of this.sheets) if (s.painting.frame(now, symmetry)) s.moved = true;
  }
  private tidy(keep: boolean): void {
    if (keep || !this.sheets.some((s) => s !== this.middle && s.painting.unused)) return;
    this.sheets = this.sheets.filter((s) => {
      if (s === this.middle || !s.painting.unused) return true;
      this.past += s.painting.revision;
      this.drop(s);
      return false;
    });
  }
  /** So much of the stage the canvas takes, half sizes. */
  fit(x: number, y: number): void {
    this.zoom = x / this.size.x;
    this.middle.display.mesh.scaling.set(x * 2, y * 2, 1);
  }
  /** Puts the sheets on the stage; the one in the middle says how bright all of them are. */
  show(now: number, slow = false): void {
    const { display } = this.middle;
    // A slow device renews the soft light with every other picture: nobody sees it lag.
    this.odd = !this.odd;
    const renew = this.odd || !slow;
    for (const s of this.sheets) {
      if (s !== this.middle) {
        const { bloom, alive, bright, onLight, fade } = display;
        const far = s.id === 'far';
        Object.assign(s.display, { alive, bright, onLight, fade });
        s.display.bloom = bloom * (far ? 0.75 : 0.9);
        const [ox, oy] = this.o.sway.offset(setups[s.id].sway, this.size);
        const { mesh } = s.display;
        const { x, y } = s.painting.size;
        mesh.scaling.set(x * 2 * this.zoom, y * 2 * this.zoom, 1);
        mesh.position.set(ox * this.zoom, oy * this.zoom, 0);
      }
      s.display.show(s.painting.shown);
      s.display.frame(now, s.moved && renew);
      if (renew) s.moved = false;
    }
  }

  private drop(s: Sheet): void {
    s.display.dispose();
    s.painting.dispose();
  }
  dispose(): void {
    for (const s of this.sheets) this.drop(s);
  }
}
