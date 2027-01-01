/** Galaxy Creator at work: hands in, a universe out. */
import type { Hand, ModeContext, ModeRun } from '../modes';
import { view } from '../state';
import { OrbitCamera } from './camera';
import { Drawing, type Loose } from './drawing';
import { Maker } from './making';
import { places } from './places';
import { Rules, type Element } from './rules';
import { anomaly, limitsFor, Universe, type Orbit, type Thing } from './universe';

/** Units a second: a hand this quick paints over a wide way, and the eye rests. */
const FAST = 3.2;

export function startGalaxy(context: ModeContext): ModeRun {
  const { tools } = context;
  tools.element = 'universe';
  const camera = new OrbitCamera();
  const drawing = new Drawing(context, camera);
  const universe = new Universe(drawing, () => limitsFor(context.detail()));
  drawing.universe = universe;
  const maker = new Maker(
    {
      universe,
      camera,
      palette: () => tools.palette,
      width: () => tools.width,
      now: context.now,
      detail: context.detail,
    },
    Math.floor(context.random() * 1e9),
  );
  const rules = new Rules(maker);
  const loose: Loose[] = [];
  let fast = false;
  let down = false;
  let erased = -9;
  let [rubX, rubY] = [0, 0];
  let place = tools.place;

  /** Is the eraser at x, y (this large) over the thing? */
  const hits = (x: number, y: number, radius: number) => {
    const over = (p: readonly [number, number, number], size: number): boolean => {
      const s = camera.project(p);
      return Math.hypot(s.x - x, s.y - y) < radius + size * s.scale;
    };
    const onWay = (o: Orbit, size: number): boolean => {
      for (let i = 0; i < 32; i++) {
        const [c, s] = [Math.cos((i / 32) * 6.2832), Math.sin((i / 32) * 6.2832)];
        if (
          over(
            [
              o.centre[0] + o.u[0] * c + o.v[0] * s,
              o.centre[1] + o.u[1] * c + o.v[1] * s,
              o.centre[2] + o.u[2] * c + o.v[2] * s,
            ],
            size,
          )
        )
          return true;
      }
      return false;
    };
    return (t: Thing): boolean => {
      switch (t.kind) {
        case 'puff':
          return over(t.at, t.size * 0.42);
        case 'star':
          return over(t.at, 0.1);
        case 'planet':
          return over(maker.placeOf(t), t.size * 0.8);
        case 'hole':
          return over(t.at, t.size);
        case 'belt':
          return onWay(t.orbit, 0.1);
        case 'rock': {
          const o = t.orbit;
          if (!o) return over(t.at, t.size * 0.5);
          const a = anomaly(o, context.now() - t.born);
          const [c, s] = [Math.cos(a), Math.sin(a)];
          return over([0, 1, 2].map((i) => o.centre[i]! + o.u[i]! * c + o.v[i]! * s) as never, 0);
        }
        case 'link': {
          const [a, b] = [camera.project(t.at), camera.project(t.end)];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const k = ((x - a.x) * dx + (y - a.y) * dy) / Math.max(0.01, dx * dx + dy * dy);
          const c = Math.max(0, Math.min(1, k));
          return Math.hypot(a.x + dx * c - x, a.y + dy * c - y) < radius;
        }
        case 'burst':
          return false;
        default:
          return over(maker.placeOf(t), 0.1);
      }
    };
  };

  return {
    frame(now, dt) {
      rules.element = (tools.element ?? 'universe') as Element;
      if (tools.place !== place) {
        place = tools.place;
        // Whoever picks a place wants to see it, not the wall that was there.
        tools.background = 'space';
      }
      camera.frame(dt, {
        calm: context.calm(),
        busy: (down && fast) || rules.busy,
        show: view.screen === 'finish',
      });
      rules.frame(now, dt);
      universe.frame(now);
      loose.length = 0;
      for (const side of ['left', 'right'] as const) {
        const line = rules.lineOf(side);
        const hand = rules.at(side);
        const from = line && universe.find(line.from);
        if (!from || !hand) continue;
        const depth = camera.toEye(from.at)[2];
        loose.push({ from: from.at, to: camera.place(hand.x, hand.y, depth), since: line.since });
      }
      drawing.frame(now, dt, loose, place, tools.background === 'space' ? 1 : 0);
      fast = down = false;
    },
    hand(hand: Hand) {
      if (tools.element === null) return false;
      rules.hand(hand, context.now());
      if (hand.painting) {
        down = true;
        fast ||= Math.hypot(hand.vx, hand.vy) > FAST;
      }
      return true;
    },
    erase(x, y, radius) {
      const now = context.now();
      rules.reset();
      const fresh = now - erased > 0.3;
      if (fresh) [rubX, rubY] = [x, y];
      // A quick hand leaves no islands behind.
      const steps = Math.min(12, 1 + Math.floor(Math.hypot(x - rubX, y - rubY) / (radius * 0.5)));
      const [fromX, fromY] = [rubX, rubY];
      for (let i = 1; i <= steps; i++) {
        const [px, py] = [fromX + ((x - fromX) * i) / steps, fromY + ((y - fromY) * i) / steps];
        const far = { ...camera.onPlane(px, py), radius: radius * 1.05 };
        universe.erase(hits(px, py, radius), far, now, fresh && i === 1);
      }
      [rubX, rubY] = [x, y];
      erased = now;
    },
    clear() {
      rules.reset();
      universe.clear(context.now());
    },
    undo() {
      rules.reset();
      return universe.undo(context.now());
    },
    last() {
      const act = universe.newest;
      return act && { at: act.at, took: act.kind !== 'make' };
    },
    did(what) {
      if (what === 'star') return universe.alive('star') > 0 && universe.alive('planet') > 0;
      if (what === 'nebula') return universe.alive('puff') > 4;
      return what === 'burst' && universe.alive('burst') > 0;
    },
    canUndo: () => universe.canUndo,
    empty: () => universe.empty,
    dispose() {
      universe.dispose();
      drawing.dispose();
      if (!places.some((p) => p.id === tools.place)) tools.place = null;
    },
  };
}
