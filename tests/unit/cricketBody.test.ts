import { describe, expect, it } from 'vitest';
import recorded from '../../apps/web/src/games/cricket/art/run.json';
import { bowlerAt, type BowlerMoment } from '../../apps/web/src/games/cricket/acting';
import {
  add,
  bones,
  carry,
  fist,
  mul,
  placed,
  size,
  sub,
  type Build,
  type Posed,
  type Vec,
} from '../../apps/web/src/games/cricket/body';
import { releaseAt, type Shot } from '../../apps/web/src/games/cricket/flight';
import { runUpMs } from '../../apps/web/src/games/cricket/over';
import { fielderAt, fielderSpots, umpireNow } from '../../apps/web/src/games/cricket/people';
import {
  Batsman,
  batterFigure,
  handsApart,
  type StrokeName,
} from '../../apps/web/src/games/cricket/strokes';

const build = recorded as unknown as Build;
const at = (name: (typeof bones)[number]) => bones.indexOf(name);
const names: readonly StrokeName[] = ['drive', 'pull', 'cut'];
const wait = { card: null, runs: 0, clock: 0 } as const;

/** The largest step any joint takes from one picture to the next, in metres a second. */
function fastest(show: (ms: number) => Posed, from: number, to: number, step = 8) {
  let best = 0;
  let before: readonly Vec[] | null = null;
  for (let t = from; t <= to; t += step) {
    const now = placed(show(t), build).at;
    if (before) now.forEach((p, i) => (best = Math.max(best, size(sub(p, before![i]!)))));
    before = now;
  }
  return best / (step / 1000);
}
/** Lowest point of a foot's sole, and where its ball is. */
function sole(p: Posed, foot: 'footL' | 'footR') {
  const { at: j, world } = placed(p, build);
  const i = at(foot);
  const ball = add(j[i + 1]!, carry(world[i + 1]!, [0, -build.ball, 0]));
  const heel = add(j[i]!, carry(world[i]!, [0, -build.ankle, -0.055]));
  return { low: Math.min(ball[1], heel[1]), ball };
}
/** A foot on the ground stands where it is, and none goes under it. */
function feetHold(show: (ms: number) => Posed, from: number, to: number) {
  let slid = 0,
    deep = 0;
  for (const foot of ['footL', 'footR'] as const) {
    let before: ReturnType<typeof sole> | null = null;
    for (let t = from; t <= to; t += 10) {
      const now = sole(show(t), foot);
      deep = Math.min(deep, now.low);
      if (before && before.ball[1] < 0.004 && now.ball[1] < 0.004)
        slid = Math.max(
          slid,
          Math.hypot(now.ball[0] - before.ball[0], now.ball[2] - before.ball[2]),
        );
      before = now;
    }
  }
  return { slid, deep };
}

describe('the men and their bones', () => {
  it('keeps both of the batter’s hands on the handle through every stroke', () => {
    for (const name of names)
      for (const aim of [
        [0.7, 0.72, 0.8],
        [0.7, 0.72, 0.45],
        [0.7, 0.72, 0.1],
        [0.4, 0.5, 0.5],
      ] as const) {
        const b = new Batsman();
        for (let ms = -1300; ms < 1700; ms += 20) {
          if (ms === -120) b.play(name, 120, aim);
          b.advance(20, -ms);
          const f = batterFigure(b.pose(), 'right', build, b.steps());
          const p = placed(f, build);
          const [x, y, z] = f.bat.at;
          for (const [s, k] of [
            ['L', -handsApart],
            ['R', handsApart],
          ] as const) {
            const on: Vec = [-(x + f.bat.dir[0] * k), y + f.bat.dir[1] * k, z + f.bat.dir[2] * k];
            expect(size(sub(fist(p, build, s), on)), `${name} ${ms} ${s}`).toBeLessThan(0.012);
          }
        }
      }
  });

  it('holds a real bat in any direction without letting go or falling over', () => {
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4,
        h = Math.cos(i * 0.9);
      const w = Math.sqrt(1 - h * h);
      const b = new Batsman();
      b.hold([Math.cos(a) * w, h, -Math.abs(Math.sin(a)) * w], 1);
      b.advance(16);
      const f = batterFigure(b.pose(), 'right', build);
      const p = placed(f, build);
      const apart = size(sub(fist(p, build, 'L'), fist(p, build, 'R')));
      expect(Math.abs(apart - 2 * handsApart)).toBeLessThan(0.012);
      expect(p.at[at('head')]![1]).toBeGreaterThan(1.3);
    }
  });

  it('lets the bowler let go of the ball where the game does, with a straight arm', () => {
    for (const side of ['right', 'left'] as const) {
      const f = bowlerAt({ ...wait, run: runUpMs }, side, build);
      const m = side === 'right' ? 1 : -1;
      expect(f.hand.x).toBeCloseTo(releaseAt.x * m, 3);
      expect(f.hand.z).toBeCloseTo(releaseAt.z, 3);
      expect(Math.abs(f.hand.y - releaseAt.y)).toBeLessThan(0.1);
      const j = placed(f, build).at;
      const arm = side === 'right' ? 14 : 6;
      const [upper, fore] = [size(build.joints[arm + 1]!), size(build.joints[arm + 2]!)];
      expect(size(sub(j[arm + 2]!, j[arm]!)) / (upper + fore)).toBeGreaterThan(0.98);
    }
  });

  it('never lets a foot slide or sink: bowler, fielders, umpire', () => {
    const into = (turn: number): Shot => ({
      from: { x: 0.4, y: 1, z: 1 },
      turn,
      loft: 6,
      far: 26,
    });
    const bowls = (t: number) => bowlerAt({ ...wait, run: t }, 'right', build);
    const after = (runs: number) => (t: number) => {
      const o: BowlerMoment = { run: 9000, card: t, runs, clock: 0 };
      return bowlerAt(o, 'right', build);
    };
    const all: [string, (t: number) => Posed, number][] = [
      ['bowler', bowls, 3000],
      ['bowler back', after(1), 3000],
      ['bowler sorry', after(6), 3000],
      ['umpire', (t) => umpireNow({ run: 9000, card: t, runs: 4, clock: 0 }, 'right', build), 3000],
    ];
    fielderSpots.forEach((_, i) => {
      all.push([`fielder ${i}`, (t) => fielderAt(i, { ...wait, run: t }, build), 2500]);
      all.push([
        `fielder ${i} after six`,
        (t) => fielderAt(i, { run: 9000, card: t, runs: 6, clock: 0 }, build),
        3000,
      ]);
      for (const shot of [-70, -45, -24, 0, 24, 45, 70].map(into))
        all.push([
          `fielder ${i} after ${shot.turn}`,
          (t) => fielderAt(i, { run: 9000, card: t, runs: 2, clock: 0, shot }, build),
          3000,
        ]);
    });
    for (const [who, show, to] of all) {
      const { slid, deep } = feetHold(show, 0, to);
      let sat = 9;
      for (let t = 0; t <= to; t += 20) sat = Math.min(sat, show(t).hips[1]);
      expect(sat, `${who} sits down`).toBeGreaterThan(0.62);
      expect(slid, `${who} slides`).toBeLessThan(0.006);
      expect(deep, `${who} sinks`).toBeGreaterThan(-0.03);
      // A fast bowler's hand goes at about 25 m/s.
      expect(fastest(show, 0, to), `${who} jumps`).toBeLessThan(30);
    }
  });

  it('begins every ball where the last one ended', () => {
    const same = (a: Posed, b: Posed) => {
      const [p, q] = [placed(a, build).at, placed(b, build).at];
      return Math.max(...p.map((v, i) => size(sub(v, q[i]!))));
    };
    for (const runs of [0, 1, 6]) {
      const end = { run: 9000, card: 3000, runs, clock: 0 };
      const next = { run: 0, card: null, runs: 0, clock: 0 };
      expect(same(bowlerAt(end, 'right', build), bowlerAt(next, 'right', build))).toBeLessThan(
        0.06,
      );
      fielderSpots.forEach((_, i) =>
        expect(same(fielderAt(i, end, build), fielderAt(i, next, build)), `${i}`).toBeLessThan(
          0.06,
        ),
      );
      expect(same(umpireNow(end, 'right', build), umpireNow(next, 'right', build))).toBeLessThan(
        0.06,
      );
    }
  });

  it('gives the umpire’s two signs, and only for a four and a six', () => {
    const hands = (runs: number, card: number) => {
      const p = placed(umpireNow({ run: 9000, card, runs, clock: 0 }, 'right', build), build);
      return [p.at[at('handL')]!, p.at[at('handR')]!, p.at[at('head')]!] as const;
    };
    const [l6, r6, head] = hands(6, 1500);
    expect(Math.min(l6[1], r6[1])).toBeGreaterThan(head[1] + 0.2);
    const sweep = [900, 1050, 1200, 1350, 1500, 1650, 1800].map((t) => hands(4, t)[1]);
    expect(
      Math.max(...sweep.map((p) => p[0])) - Math.min(...sweep.map((p) => p[0])),
    ).toBeGreaterThan(0.3);
    expect(hands(4, 1500)[0][2]).toBeLessThan(0);
    expect(hands(2, 1500)[1][2]).toBeLessThan(0);
  });

  it('keeps every turn one long', () => {
    const f = bowlerAt({ ...wait, run: 1650 }, 'left', build);
    expect(f.turns).toHaveLength(21);
    for (const q of f.turns) expect(Math.hypot(...mul(q, [0, 0, 0, 1]))).toBeCloseTo(1, 5);
  });
});
