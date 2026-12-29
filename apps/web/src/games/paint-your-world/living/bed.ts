/**
 * Everything planted at one depth. What grows is drawn piece by piece; what has grown is pressed
 * into one picture that costs the same for one flower or three hundred. When something is taken away
 * or stands in the wrong order, the picture is painted again in the background, a few plants a
 * frame, and takes over softly. When there are very many, the oldest move into a picture of their
 * own and stay for good.
 */
import type { Picture, ProgramText } from '../render/press';
import type { Pen, Tone } from './pen';
import { Sheaf } from './pen';
import { byDepth, growsFor, spotOf, touches, writePlant, type Plant, type Scenery } from './plants';

/** Plants join the same batch as long as it is this young. */
const JOIN = 1.1;
const FADE = 0.4;
const holeProgram: ProgramText = {
  fragment: `precision highp float; varying vec2 vUV; uniform vec2 size; uniform vec3 hole;
void main(){ float d = length((vUV * 2. - 1.) * size - hole.xy); gl_FragColor = vec4(0., 0., 0., 1. - smoothstep(hole.z * .7, hole.z, d)); }`,
  uniforms: ['size', 'hole'],
};

export interface Batch {
  readonly sheaf: Sheaf;
  plants: Plant[];
  opened: number;
  /** Seconds: when all of it has grown. */
  done: number;
  /** It keeps running (water), or still follows a hand: it is not pressed yet. */
  held: boolean;
  /** It is in the picture already; seconds since then. */
  pressed: number;
}

/** One picture that both beds paint in turn, so that only one more is needed. */
export interface Scratch {
  picture: Picture | null;
  owner: Bed | null;
}

export class Bed {
  private still: Picture | null = null;
  /** The oldest ones, when there were too many to remember each. */
  private old: Picture | null = null;
  private readonly batches: Batch[];
  /** Those in the picture. */
  private pressed: Plant[] = [];
  private dirty = 0;
  private job: { list: Plant[]; at: number; turn: number; old: boolean } | null = null;
  /** Grows with every change. */
  changes = 0;

  constructor(
    private readonly pen: Pen,
    private readonly scratch: Scratch,
    private readonly builder: Sheaf,
    private readonly o: {
      readonly batches: number;
      readonly quads: number;
      /** Room one plant needs at most. */
      readonly largest: number;
      readonly most: () => number;
      readonly scenery: () => Scenery;
      readonly mirror: () => Tone | undefined;
      readonly fog: () => Tone;
      /** How dark it is down between the stems. */
      readonly foot: () => number;
    },
  ) {
    this.batches = Array.from({ length: o.batches }, () => ({
      sheaf: new Sheaf(pen.press, o.quads),
      plants: [],
      opened: 0,
      done: 0,
      held: false,
      pressed: -1,
    }));
  }

  get plants(): Plant[] {
    return [...this.pressed, ...this.batches.flatMap((b) => (b.pressed < 0 ? b.plants : []))];
  }
  get empty(): boolean {
    return (
      !this.old &&
      !this.pressed.length &&
      this.batches.every((b) => b.pressed >= 0 || !b.plants.length)
    );
  }
  get held(): number {
    return this.batches.filter((b) => b.held && b.plants.length).length;
  }

  /** Null when everything is busy growing: the hand tries again a moment later. */
  plant(p: Plant, alone = false): Batch | null {
    const { now } = this.pen;
    const { quads, largest } = this.o;
    let batch = alone
      ? undefined
      : this.batches.find(
          (b) =>
            b.plants.length &&
            !b.held &&
            b.pressed < 0 &&
            now - b.opened < JOIN &&
            b.sheaf.quads.count + largest <= quads,
        );
    if (!batch) {
      batch = this.batches.find((b) => !b.plants.length);
      if (!batch) return null;
      Object.assign(batch, { opened: now, held: alone, pressed: -1, done: 0 });
    }
    batch.plants.push(p);
    batch.plants.sort(byDepth);
    this.write(batch);
    this.changes++;
    return batch;
  }
  /** After a plant of it changed. */
  write(batch: Batch): void {
    const { quads } = batch.sheaf;
    quads.clear();
    batch.done = 0;
    for (const p of batch.plants) {
      writePlant(quads, this.o.scenery(), p);
      batch.done = Math.max(batch.done, p.birth + growsFor(p));
    }
    batch.sheaf.send();
  }
  /** Water runs on until there is too much of it. */
  letGoOldest(): void {
    let oldest: Batch | null = null;
    for (const b of this.batches)
      if (b.held && b.plants.length && (!oldest || b.opened < oldest.opened)) oldest = b;
    if (oldest) oldest.held = false;
  }

  /** Takes away what `goes` says; returns it. */
  remove(goes: (p: Plant) => boolean): Plant[] {
    const gone: Plant[] = [];
    const stays = (p: Plant): boolean => !goes(p) || (gone.push(p), false);
    for (const b of this.batches) {
      if (!b.plants.length || b.pressed >= 0) continue;
      const before = b.plants.length;
      b.plants = b.plants.filter(stays);
      if (b.plants.length === before) continue;
      this.write(b);
      if (!b.plants.length) b.held = false;
    }
    const before = this.pressed.length;
    this.pressed = this.pressed.filter(stays);
    if (this.pressed.length !== before) this.repaint(true);
    if (gone.length) this.changes++;
    return gone;
  }
  /** What was taken away comes back, fully grown. */
  bringBack(plants: readonly Plant[]): void {
    if (!plants.length) return;
    this.pressed.push(...plants);
    this.changes++;
    this.repaint(true);
  }
  erase(x: number, y: number, radius: number): Plant[] {
    const s = this.o.scenery();
    if (this.old) {
      const { press, size } = this.pen;
      const program = press.program('pw living hole', holeProgram);
      press.into(this.old, () =>
        press.fill(program, 'erase', (e) => {
          e.setFloat2('size', size.x, size.y);
          e.setFloat3('hole', x, y, radius);
        }),
      );
      this.repaint(true);
    }
    return this.remove((p) => touches(s, p, x, y, radius));
  }
  clear(): void {
    this.old?.dispose();
    this.old = null;
    this.remove(() => true);
    this.repaint(true);
  }
  /** Everything looks different now (another place, another screen). */
  renew(): void {
    for (const b of this.batches) if (b.plants.length && b.pressed < 0) this.write(b);
    this.job = null;
    this.release();
    this.repaint(true);
    this.changes++;
  }
  /** All of it at once, while nobody can see it (it is dark, or the screen turns). */
  settle(width: number, height: number): void {
    for (let i = 0; i < 400 && (this.dirty || this.job); i++) this.frame(1, width, height);
  }
  private repaint(soon: boolean): void {
    this.dirty = this.pen.now + (soon ? -10 : 0) || 1e-6;
  }
  private release(): void {
    if (this.scratch.owner === this) this.scratch.owner = null;
  }

  /** Another size of picture: what is there is kept until it has been painted again. */
  resize(width: number, height: number, was: { x: number; y: number }): void {
    const { press, size } = this.pen;
    const fit = (from: Picture | null): Picture | null => {
      if (!from) return null;
      const to = press.picture('pw grown', width, height);
      press.refit(from, to, was, size);
      from.dispose();
      return to;
    };
    this.still = fit(this.still);
    this.old = fit(this.old);
    this.renew();
  }

  /** One step of the work in the background. */
  frame(dt: number, width: number, height: number): void {
    const { pen, scratch, o } = this;
    const { press, now } = pen;
    this.still ??= press.picture('pw grown', width, height);
    for (const b of this.batches) {
      if (!b.plants.length) continue;
      if (b.pressed >= 0) {
        b.pressed += dt;
        if (b.pressed > FADE) Object.assign(b, { plants: [], pressed: -1 });
      } else if (!b.held && now > b.done && !this.job) {
        press.into(this.still, () => this.stamp(b.sheaf, true));
        const s = o.scenery();
        for (const p of b.plants) {
          if (!this.dirty && this.pressed.some((r) => r.z < p.z && this.near(s, r, p)))
            this.repaint(false);
          this.pressed.push(p);
        }
        b.pressed = 0;
        this.changes++;
        if (this.pressed.length > o.most()) this.repaint(true);
      }
    }
    // ---- Painting it again
    if (!this.job) {
      if (!this.dirty || scratch.owner) return;
      const growing = this.batches.some((b) => b.plants.length && b.pressed < 0 && !b.held);
      if (this.dirty > 0 && now - this.dirty < (growing ? 6 : 1)) return;
      if (this.batches.some((b) => b.pressed >= 0)) return;
      scratch.owner = this;
      if (scratch.picture?.width !== width || scratch.picture.height !== height) {
        scratch.picture?.dispose();
        scratch.picture = press.picture('pw grown', width, height);
      }
      const many = this.pressed.length > o.most();
      const list = many ? this.pressed.slice(0, Math.ceil(o.most() / 4)) : this.pressed.slice();
      this.job = { list: list.sort(byDepth), at: 0, turn: 0, old: many };
      this.dirty = 0;
      if (this.old) press.copy(this.old, scratch.picture);
      else press.clear(scratch.picture);
    }
    const { job } = this;
    const { quads } = this.builder;
    if (job.at < job.list.length) {
      quads.clear();
      while (job.at < job.list.length && quads.count + o.largest <= quads.most) {
        const p = job.list[job.at++]!;
        const { birth } = p;
        p.birth = 0;
        writePlant(quads, o.scenery(), p);
        p.birth = birth;
      }
      this.builder.send();
      press.into(scratch.picture!, () => this.stamp(this.builder, true));
      return;
    }
    if (job.old) {
      // Now they are part of the ground: painted for good, and the rest follows on top.
      const before = this.old;
      this.old = scratch.picture;
      scratch.picture = before;
      const gone = new Set(job.list);
      this.pressed = this.pressed.filter((p) => !gone.has(p));
      this.job = null;
      this.release();
      this.repaint(true);
      return;
    }
    job.turn += dt / FADE;
    if (job.turn < 1) return;
    [this.still, scratch.picture] = [scratch.picture!, this.still];
    this.job = null;
    this.release();
  }
  private near(s: Scenery, a: Plant, b: Plant): boolean {
    const [p, q] = [spotOf(s, a), spotOf(s, b)];
    return Math.abs(p.x - q.x) < p.rx + q.rx + 0.3;
  }

  private stamp(sheaf: Sheaf, kept: boolean, dim = 1, rest = 1): void {
    const mirror = this.o.mirror();
    const fog = this.o.fog();
    const foot = this.o.foot();
    if (mirror) this.pen.quads(sheaf.shape, { kept, mirror, fog, dim, foot, rest });
    this.pen.quads(sheaf.shape, { kept, fog, dim, foot, rest });
  }
  /** Nothing was pressed yet, or all of it is gone again. */
  private get bare(): boolean {
    return !this.pressed.length && !this.old && !this.job && !this.dirty;
  }
  /** Inside `press.into`. */
  draw(): void {
    const { pen, job } = this;
    const turn = job && job.at >= job.list.length && !job.old ? job.turn : 0;
    if (this.still && !this.bare) pen.grown(this.still, Math.min(1, 2 - turn * 2));
    if (turn > 0) pen.grown(this.scratch.picture!, Math.min(1, turn * 2));
    for (const b of this.batches) {
      if (!b.plants.length) continue;
      // It comes to rest before it is pressed, so nobody sees it change over.
      const rest = b.held ? 1 : Math.max(0, Math.min(1, (b.done - pen.now) / 1.2));
      this.stamp(b.sheaf, false, b.pressed < 0 ? 1 : Math.max(0, 1 - b.pressed / FADE), rest);
    }
  }

  dispose(): void {
    for (const b of this.batches) b.sheaf.dispose();
    this.still?.dispose();
    this.old?.dispose();
    this.release();
  }
}
