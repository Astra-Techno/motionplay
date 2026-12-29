/** Paint Your World: the deep canvas, undo across brush and mode, templates, hints and the figure. */
import { describe, expect, it } from 'vitest';
import type { BodyState } from '@mp/game-kit';
import { bloomOf } from '../../apps/web/src/games/paint-your-world/core/bloom';
import { figureOf, PARTS } from '../../apps/web/src/games/paint-your-world/core/figure';
import { PX, reachBoxes } from '../../apps/web/src/games/paint-your-world/core/hands';
import { HINT, HintRun, hints } from '../../apps/web/src/games/paint-your-world/core/hints';
import {
  GROUND_SWAY,
  MARGIN,
  REACH,
  Sway,
  inOrder,
  planeIds,
  planeOf,
  planes,
  tooOld,
} from '../../apps/web/src/games/paint-your-world/core/planes';
import {
  pulli,
  templateIds,
  templateOf,
  weave,
} from '../../apps/web/src/games/paint-your-world/core/templates';
import type { StrokeStyle } from '../../apps/web/src/games/paint-your-world/core/types';
import { whatGoes } from '../../apps/web/src/games/paint-your-world/core/undo';
import {
  readArtwork,
  writeArtwork,
} from '../../apps/web/src/games/paint-your-world/gallery/serialize';

const style: StrokeStyle = {
  ...{ brush: 'neon', palette: 'auto', width: 1, symmetry: 'none', hand: 'right' },
  ...{ effects: true, erase: false, seed: 3 },
};
const size = { x: 8, y: 4.5 };

describe('sheets behind each other', () => {
  it('sway no farther than their margin, and lie still when calm', () => {
    const sway = new Sway();
    sway.wanted = true;
    let most = 0;
    for (let i = 0; i < 4000; i++) {
      sway.update(0.03, i * 0.03, { x: i % 900 < 450 ? 1 : -1, y: -1 }, false);
      for (const share of [...planeIds.map((p) => planes[p].sway), GROUND_SWAY]) {
        const [x, y] = sway.offset(share, size);
        most = Math.max(most, Math.abs(x) / size.x, Math.abs(y) / size.y);
      }
    }
    expect(most).toBeGreaterThan(REACH * 0.8);
    expect(most).toBeLessThanOrEqual(MARGIN - 1);
    expect(sway.open).toBeCloseTo(1, 2);
    for (let i = 0; i < 400; i++) sway.update(0.03, 200 + i * 0.03, { x: 1, y: 1 }, true);
    expect([sway.open, Math.abs(sway.x), Math.abs(sway.y)]).toEqual([0, 0, 0]);
  });
  it('the near sheet goes against the hands and the far one with them', () => {
    const sway = new Sway();
    sway.wanted = true;
    for (let i = 0; i < 300; i++) sway.update(0.03, 0, { x: 1, y: 0 }, false);
    expect(sway.offset(planes.near.sway, size)[0]).toBeLessThan(-0.2);
    expect(sway.offset(planes.far.sway, size)[0]).toBeGreaterThan(0.1);
    expect(Math.abs(sway.offset(planes.middle.sway, size)[0])).toBe(0);
  });
  it('a kept stroke remembers its sheet', () => {
    const strokes = planeIds.map((id, i) => ({
      ...style,
      ...{ id: i + 1, group: i + 1, from: 0, seams: [false, false] as const },
      points: new Float32Array([0, 0, planes[id].z, 1, 0, 1, 1, planes[id].z, 1, 40]),
    }));
    expect(strokes.map(planeOf)).toEqual(planeIds);
    const art = { mode: 'free', background: 'blue', extent: size, truncated: false } as const;
    expect(readArtwork(writeArtwork({ ...art, strokes }))!.strokes.map(planeOf)).toEqual(planeIds);
  });
  it('joins the sheets in the order of painting and settles the oldest movements', () => {
    const o = (...n: number[]) => n.map((order) => ({ order }));
    expect(inOrder([o(1, 4), o(2, 3, 9), o(5)]).map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 9]);
    const groups = new Map([
      [7, 12],
      [3, 2],
      [5, 8],
    ]);
    expect(tooOld(groups, 3)).toEqual([]);
    expect(tooOld(groups, 1)).toEqual([3, 5]);
  });
});

describe('undo', () => {
  const stroke = (at: number, rubbedFrom: number | null = null) => ({ at, rubbedFrom });
  it('takes the newest, whoever made it', () => {
    expect(whatGoes(stroke(5), { at: 3, took: false })).toEqual({ stroke: true, own: false });
    expect(whatGoes(stroke(2), { at: 3, took: false })).toEqual({ stroke: false, own: true });
    expect(whatGoes(null, { at: 3, took: false })).toEqual({ stroke: false, own: true });
    expect(whatGoes(stroke(2), null)).toEqual({ stroke: true, own: false });
    expect(whatGoes(null, null)).toEqual({ stroke: false, own: false });
  });
  it('an eraser and "Clear" bring back strokes and things together', () => {
    expect(whatGoes(stroke(6, 4), { at: 4.5, took: true })).toEqual({ stroke: true, own: true });
    expect(whatGoes(stroke(6, 4), { at: 3, took: true })).toEqual({ stroke: true, own: false });
    expect(whatGoes(stroke(6), { at: 6, took: true })).toEqual({ stroke: true, own: true });
  });
});

describe('templates', () => {
  it('fit on the canvas and hold no broken numbers', () => {
    for (const id of templateIds) {
      const { path, dots } = templateOf(id);
      expect(path).not.toMatch(/NaN|Infinity|undefined|e-/);
      expect(path.length).toBeGreaterThan(400);
      expect(path.length).toBeLessThan(20_000);
      for (const [x, y] of dots) expect(Math.hypot(x, y)).toBeLessThan(3.8);
    }
  });
  it('the kolam is woven: every line goes over one crossing and under the next', () => {
    const dots = pulli();
    expect(dots).toHaveLength(25);
    const pieces = weave(dots);
    const key = (p: readonly [number, number]) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`;
    // Every piece in both directions, so that a line can be followed.
    const ways = pieces.flatMap(({ curve: [a, b, c, d], ends }, i) => [
      { i, a, d, out: [d[0] - c[0], d[1] - c[1]], in: [b[0] - a[0], b[1] - a[1]], ends },
      {
        ...{ i, a: d, d: a, out: [a[0] - b[0], a[1] - b[1]], in: [c[0] - d[0], c[1] - d[1]] },
        ends: [ends[1], ends[0]] as const,
      },
    ]);
    const seen = new Set<number>();
    let loops = 0;
    for (const start of ways) {
      if (seen.has(start.i)) continue;
      loops++;
      const crossings: string[] = [];
      let at = start;
      do {
        seen.add(at.i);
        const next = ways.filter(
          (w) =>
            w.i !== at.i &&
            key(w.a) === key(at.d) &&
            (w.in[0]! * at.out[0]! + w.in[1]! * at.out[1]!) /
              (Math.hypot(w.in[0]!, w.in[1]!) * Math.hypot(at.out[0]!, at.out[1]!)) >
              0.99,
        );
        expect(next).toHaveLength(1); // smooth, and never a choice
        if (at.ends[1]) {
          expect(next[0]!.ends[0]).toBe(at.ends[1]);
          crossings.push(at.ends[1]);
        }
        at = next[0]!;
      } while (at.i !== start.i);
      crossings.forEach((c, i) => expect(c).not.toBe(crossings[(i + 1) % crossings.length]));
    }
    expect(loops).toBeGreaterThan(0);
    expect(seen.size).toBe(100);
  });
});

describe('a circle blossoms', () => {
  it('inside the circle, on its sheet, in one movement', () => {
    const circle = { x: 2, y: 1, radius: 1.5 };
    const made = bloomOf(circle, style, { z: -1, group: 9, now: 12 }, true);
    expect(made).toHaveLength(3);
    for (const s of made) {
      expect([s.group, planeOf(s), s.brush]).toEqual([9, 'near', 'neon']);
      for (let i = 0; i < s.points.length; i += 5) {
        expect(Math.hypot(s.points[i]! - 2, s.points[i + 1]! - 1)).toBeLessThan(1.5);
        expect(s.points[i + 4]!).toBeLessThanOrEqual(12_000);
      }
    }
    expect(bloomOf(circle, style, { z: 0, group: 1, now: 0 }, false)).toHaveLength(1);
  });
});

describe('hints', () => {
  it('come one after the other, once, and leave out what was done already', () => {
    const run = new HintRun(hints.living);
    const said: string[] = [];
    let gap = Infinity;
    for (let t = 0; t < 60 && !run.over; t += 0.1) {
      const hint = run.update(0.1, true, (id) => id === 'wind');
      gap += 0.1;
      if (!hint) continue;
      expect(gap).toBeGreaterThan(HINT.stays);
      gap = 0;
      said.push(hint.id);
    }
    expect(said).toEqual(['flowers', 'trees']);
    expect(run.over).toBe(true);
  });
  it('wait while a menu is open', () => {
    const run = new HintRun(hints.galaxy);
    for (let i = 0; i < 200; i++) expect(run.update(0.1, false, () => false)).toBeNull();
    expect(run.over).toBe(false);
  });
  it('are short, and in both languages', () => {
    for (const list of Object.values(hints)) {
      expect(list.length).toBeLessThanOrEqual(3);
      for (const h of list) {
        expect(h.en.length).toBeLessThan(62);
        expect(h.ta).toMatch(/[\u0B80-\u0BFF]/);
      }
    }
  });
});

describe('the figure of light', () => {
  it('has its hands where the brushes are, and is not there without a body', () => {
    const at = (x: number, y: number) => ({ x: 640 + x * PX, y: 300 + y * PX, visible: true });
    const box = reachBoxes.normal;
    const joints = {
      ...{ nose: at(0, -0.42), leftShoulder: at(-0.32, 0), rightShoulder: at(0.32, 0) },
      ...{ leftElbow: at(-0.6, 0.2), rightElbow: at(0.6, 0.2) },
      leftWrist: at(-box.lean - box.halfWidth, box.top),
      rightWrist: at(box.lean, (box.top + box.bottom) / 2),
      ...{ leftHip: at(-0.2, 1), rightHip: at(0.2, 1) },
    };
    const out = new Float32Array(PARTS * 4);
    const body = { hint: 'ok', joints } as unknown as BodyState;
    expect(figureOf(body, box, 1, size, PX, out)).toBe(true);
    expect([out[26], out[27]]).toEqual([expect.closeTo(-8, 3), expect.closeTo(4.5, 3)]);
    expect([out[30], out[31]]).toEqual([expect.closeTo(0, 3), expect.closeTo(0, 3)]);
    expect(out[1]!).toBeLessThan(3.6); // the head is on the canvas
    expect(figureOf({ ...body, hint: 'no_body' } as BodyState, box, 1, size, PX, out)).toBe(false);
  });
});
