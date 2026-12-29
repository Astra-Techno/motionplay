/**
 * A picture that paints itself again, stroke by stroke, on a canvas of its own: the player's artwork
 * is not touched. Used for films and for the gallery.
 */
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { brushOf } from '../brushes';
import { colourAt, hueAt, resolvePalette } from '../core/palettes';
import type { Sway } from '../core/planes';
import type { ArtworkStroke, SymmetryKind } from '../core/types';
import { Display } from '../render/display';
import { Depths, type Line } from '../render/depth';
import { lineOf, type CanvasSize, type Limits } from '../render/painting';
import type { Press } from '../render/press';
import type { Sparks } from '../render/sparks';
import type { LinePoint } from '../render/strokeView';
import { pointsBy, type FilmPlan } from './filmPlan';

export interface ReplayHost {
  readonly press: Press;
  readonly scene: Scene;
  readonly atlas: BaseTexture;
  readonly noise: BaseTexture;
  readonly sparks: Sparks;
  readonly limits: () => Limits;
  readonly size: () => CanvasSize;
  /** The game's own strokes on the stage: the replay looks the same. */
  readonly display: Display;
  readonly sway: Sway;
  readonly detail: () => 0 | 1 | 2 | 3;
}
export interface ReplayArt {
  readonly strokes: readonly ArtworkStroke[];
  /** Half of what was seen while it was painted; null: the screen as it is. */
  readonly extent: { readonly x: number; readonly y: number } | null;
  /** The finished picture, where the strokes alone are not all of it. */
  readonly picture: string | null;
  /** Another picture takes over at the end (see `arrival`). */
  readonly givesWay: boolean;
}

/** Seconds in which the finished picture takes over. */
const BLEND = 0.9;
/** Seconds to wait for the programs before it goes on without them. */
const PATIENCE = 6;
const MOST_SPARKS = 36;

interface Running {
  readonly index: number;
  readonly stroke: ArtworkStroke;
  readonly drawing: Line;
  readonly line: LinePoint[];
  shown: number;
}

export class Replay {
  /** Seconds of the film so far; below 0 while it gets ready. */
  second = -PATIENCE;
  private readonly painting: Depths;
  private readonly display: Display;
  private readonly finished: Display | null = null;
  private readonly picture: Texture | null = null;
  /** Strokes by their beginning; the list itself is by their end. */
  private readonly order: readonly number[];
  private next = 0;
  private readonly running: Running[] = [];
  private symmetry: SymmetryKind = 'none';
  private clock = 0;

  constructor(
    private readonly host: ReplayHost,
    private readonly art: ReplayArt,
    readonly plan: FilmPlan,
  ) {
    const { press, scene, atlas, noise, sparks, sway } = host;
    const { undo, alive } = host.limits();
    sparks.clear();
    this.painting = new Depths(press, {
      size: this.fitted(),
      ...{ atlas, noise, sparks, scene, sway, order: 11 },
      limits: () => ({ undo, alive, points: Infinity }),
    });
    this.painting.prepare(art.strokes);
    this.display = this.painting.middle.display;
    if (art.picture) {
      this.picture = new Texture(art.picture, scene, true, true);
      this.finished = new Display(
        press,
        scene,
        { texture: this.picture, width: 16, height: 9 },
        noise,
        12,
      );
      Object.assign(this.finished, { bloom: 0, alive: 0, fade: 0 });
    }
    this.order = art.strokes
      .map((_, i) => i)
      .sort((a, b) => plan.times[a]![0]! - plan.times[b]![0]! || a - b);
  }

  get ready(): boolean {
    return this.second >= 0;
  }
  get ended(): boolean {
    return this.second >= this.plan.seconds;
  }
  /** It has more than one sheet. */
  get deep(): boolean {
    return this.painting.deep;
  }
  /** 0..1 of the whole film. */
  get progress(): number {
    return Math.max(0, Math.min(1, this.second / this.plan.seconds));
  }
  /** 0..1: how far the finished picture has taken over. */
  get arrival(): number {
    const u = Math.max(0, Math.min(1, (this.second - this.plan.paintedAt - 0.25) / BLEND));
    return u * u * (3 - 2 * u);
  }
  /** 0..1 of the painting. */
  get painted(): number {
    return Math.max(0, Math.min(1, this.second / this.plan.paintedAt));
  }

  /** The whole artwork is seen, whatever shape the screen had then. */
  private zoom(): number {
    const { extent } = this.art;
    const size = this.host.size();
    return extent ? Math.max(1, extent.x / size.x, extent.y / size.y) : 1;
  }
  private fitted(): CanvasSize {
    const size = this.host.size();
    const k = this.zoom();
    return { ...size, x: size.x * k, y: size.y * k };
  }

  /** Real seconds since the last time: a film has to keep to the clock. */
  frame(dt: number): void {
    const { host, painting, display } = this;
    this.clock += dt;
    if (this.second < 0) {
      const loaded = host.press.ready && host.atlas.isReady() && this.picture?.isReady() !== false;
      this.second = loaded ? 0 : Math.min(0, this.second + dt);
    } else this.second = Math.min(this.plan.seconds, this.second + dt);
    const size = this.fitted();
    if (size.width !== painting.size.width || size.height !== painting.size.height)
      painting.resize(size);
    if (this.second > 0) this.paint();
    painting.frame(this.clock, this.symmetry, true);

    const { x, y } = host.size();
    const { bloom, alive, onLight } = host.display;
    Object.assign(display, { bloom, alive, onLight, bright: 1 });
    display.fade = this.art.givesWay || this.finished ? 1 - this.arrival : 1;
    painting.fit(x, y);
    painting.show(this.clock);
    if (this.finished) {
      const k = 2 / this.zoom();
      const extent = this.art.extent ?? { x, y };
      this.finished.fade = this.arrival;
      this.finished.mesh.scaling.set(extent.x * k, extent.y * k, 1);
      this.finished.frame(this.clock, false);
    }
  }

  private paint(): void {
    const { strokes } = this.art;
    const { times, speed } = this.plan;
    while (this.next < this.order.length) {
      const index = this.order[this.next]!;
      if (times[index]![0]! > this.second) break;
      this.next++;
      const stroke = strokes[index]!;
      const line = lineOf(stroke, times[index]!.length, 0);
      this.running.push({ index, stroke, line, drawing: this.painting.repeat(stroke), shown: 0 });
    }
    // Those that end first are finished first, as it was then.
    this.running.sort((a, b) => a.index - b.index);
    let sparks = MOST_SPARKS;
    for (const r of this.running) {
      const shown = pointsBy(times[r.index]!, this.second, r.shown);
      if (shown === r.shown) continue;
      // What takes seconds to grow has to grow as much faster as everything is painted.
      const age = brushOf(r.stroke.brush).settles * (1 - 1 / Math.max(1, speed));
      const born = this.clock - age;
      for (let i = r.shown; i < shown; i++) r.line[i]!.t = born;
      if (shown > 1) this.painting.repeatTo(r.drawing, r.line.slice(0, shown));
      sparks -= this.fly(r, shown, sparks);
      this.symmetry = r.stroke.symmetry;
      r.shown = shown;
      if (shown === r.line.length) this.painting.repeatEnd(r.drawing, r.stroke, born);
    }
    let left = 0;
    for (const r of this.running) if (r.shown < r.line.length) this.running[left++] = r;
    this.running.length = left;
  }

  private fly(r: Running, shown: number, most: number): number {
    const { stroke, line } = r;
    const look = brushOf(stroke.brush).sparks;
    const tip = line[shown - 1];
    const from = line[Math.max(0, r.shown - 1)];
    if (!look || !tip || !from || !stroke.effects || stroke.erase) return 0;
    const share = [0.35, 0.7, 1, 1.5][this.host.detail()]!;
    const wish = (tip.s - from.s) * look.rate * share;
    const n = Math.min(most, Math.floor(wish + Math.random()));
    const wide = brushOf(stroke.brush).width * stroke.width;
    const palette = resolvePalette(stroke);
    const off = (): number => (Math.random() - 0.5) * wide * 1.6;
    for (let i = 0; i < n; i++) {
      const p = line[r.shown + Math.floor(Math.random() * (shown - r.shown))]!;
      const at = { x: p.x + off(), y: p.y + off(), size: Math.sqrt(stroke.width) };
      this.host.sparks.emit(look, at, colourAt(palette, hueAt(stroke, palette, p.s)), this.clock);
    }
    return n;
  }

  dispose(): void {
    this.finished?.dispose();
    this.picture?.dispose();
    this.painting.dispose();
    this.host.sparks.clear();
  }
}
