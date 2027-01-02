// @vitest-environment jsdom
/**
 * Cricket starts with a raised hand and nothing else: the batting hand is found while the bowler
 * gets ready. A made-up player raises a hand facing the camera, turns, and bats, all through the
 * real body tracking.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game, Stage } from '@mp/game-kit';
import { GameRuntime } from '../../packages/game-kit/src/game/runtime';
import {
  BODY,
  BodyMotion,
  type BodyDetection,
  type BodySide,
} from '../../packages/motion-core/src';
import { batter, quiet, seeded, swings } from '../../packages/motion-core/test/fixtures/batter';
import { fromDisk } from './helpers/cricketers';
import { gameParts, noteTo } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';

vi.mock('../../apps/web/src/games/cricket/figures', async (original) => {
  const real = await original<typeof import('../../apps/web/src/games/cricket/figures')>();
  return { ...real, figuresIn: (stage: Stage) => real.figuresIn(stage, fromDisk) };
});
const { default: cricket } = await import('../../apps/web/src/games/cricket/game');
const { hud } = await import('../../apps/web/src/games/cricket/hud');
const { settings } = await import('../../apps/web/src/games/cricket/settings');
const { flightMs, runUpMs } = await import('../../apps/web/src/games/cricket/over');

let clock = 1000;
beforeAll(noCanvas);
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no files here')));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  Object.assign(settings, { hand: 'auto', pace: 'slow', delay: 90 });
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

/** Facing the camera with hanging arms, or with one hand up. */
function facing(t: number, up: BodySide | null, rnd: () => number): BodyDetection {
  const noise = 1;
  const d = batter(quiet['stand']!, 0, t, { turned: 0, noise }, rnd);
  const put = (joint: keyof typeof BODY, x: number, y: number, visibility = 0.9) => {
    const w = [x + rnd() * 0.015 * noise, y + rnd() * 0.015 * noise, 0.03 + rnd() * 0.04 * noise];
    const i = BODY[joint];
    (d.worldLandmarks as object[])[i] = { x: -w[0]!, y: -w[1]!, z: -w[2]!, visibility };
    (d.landmarks as object[])[i] = {
      x: 0.5 - (w[0]! * 0.4) / (16 / 9),
      y: 0.5 - w[1]! * 0.4,
      z: 0,
      visibility,
    };
  };
  for (const side of ['left', 'right'] as const) {
    const x = side === 'right' ? 1 : -1;
    put(`${side}Elbow`, x * 0.24, up === side ? 0.76 : 0.24);
    // The hanging hand is behind the leg or the bat as often as not.
    put(`${side}Wrist`, x * 0.25, up === side ? 1.02 : -0.03, up && up !== side ? 0.2 : 0.9);
  }
  return d;
}

interface Visitor {
  side: BodySide;
  /** The hand they raise to start. */
  up: BodySide;
  /** Ms after the hand counted until they stand ready to bat. */
  readyAfter: number;
  turned: number;
  every: number;
  lag: number;
  /** A real bat, which the app finds in the hands. */
  bat?: boolean;
}
async function visit(g: Awaited<ReturnType<typeof open>>, v: Visitor) {
  const { r, motion } = g;
  const rnd = seeded(5);
  const path = v.turned < 0.4 ? swings['frontOn']! : swings['drive']!;
  const wait = v.turned < 0.4 ? path : quiet['stand']!;
  let swingFrom: number | null = null;
  let planned = 0;
  let next = clock;
  let counted: number | null = null;
  const waiting: { at: number; pose: BodyDetection }[] = [];
  const sides: string[] = [];
  const from = clock;
  const told = new Set<string>();
  motion.reset();
  while (clock - from < 90_000) {
    clock += 16;
    const { phase } = r.getView();
    if (phase === 'countdown') counted ??= clock;
    if (phase === 'finished' && counted !== null) break;
    if (phase === 'playing' && hud.phase === 'flight' && sides.length < hud.ball)
      sides.push(hud.side);
    if (phase === 'playing' && hud.phase === 'runup' && planned < hud.ball) {
      planned = hud.ball;
      swingFrom = clock + runUpMs + flightMs.slow + 60 - 1000;
    }
    if (clock >= next) {
      next = clock + v.every;
      const ms = swingFrom === null ? -1 : clock - swingFrom;
      const pose =
        counted === null || clock - counted < v.readyAfter
          ? facing(clock, clock - from > 1500 && counted === null ? v.up : null, rnd)
          : ms >= 0 && ms < 1500
            ? batter(path, ms, clock, { side: v.side, turned: v.turned, noise: 1 }, rnd)
            : batter(wait, 0, clock, { side: v.side, turned: v.turned, noise: 1 }, rnd);
      // A bat in a full swing is a blur: nothing is found then.
      const sure = ms >= 400 && ms < 1500 ? 0 : 0.7;
      const held = { handle: { x: 0.5, y: 0.5 }, tip: { x: 0.5, y: 0.8 }, sure, roomKnown: true };
      waiting.push({ at: clock + v.lag, pose: v.bat ? { ...pose, held } : pose });
    }
    while (waiting[0] && waiting[0].at <= clock) {
      const { pose } = waiting.shift()!;
      for (const e of motion.update(pose, pose.timestampMs).events) r.move(e);
    }
    r.tick(motion.getState(), 16);
    if (phase === 'countdown') told.add(hud.sideKnown ? hud.side : 'unknown');
  }
  return { sides, started: counted !== null, told: [...told] };
}
async function open() {
  const r = new GameRuntime({}, { seed: 4, autoResumeMs: 1200, onReport: noteTo });
  const stage = fakeStage(true);
  const motion = new BodyMotion({ batting: true });
  const game = {
    cameraControls: true,
    scene: stage.scene,
    stage,
    muted: false,
    get score() {
      return r.score;
    },
    get player() {
      return r.player;
    },
    get phase() {
      return r.getView().phase;
    },
    onRoundStart: r.onRoundStart,
    onRoundEnd: r.onRoundEnd,
    onFrame: r.onFrame,
    onAnyFrame: r.onAnyFrame,
    onMove: r.onMove,
    onAnyMove: r.onAnyMove,
    addScore: r.addScore,
    finish: r.finish,
    ...gameParts(r),
    random: r.random,
    playSound: () => undefined,
    loadSounds: () => Promise.resolve(),
    setMusic: () => Promise.resolve(),
    setBattingSide: (side: BodySide | null) => motion.setBattingSide(side),
  } as unknown as Game;
  const stop = (await cricket.setup(game)) as () => void;
  return { r, motion, stop };
}

const both = ['right', 'left'] as const;
const other = (side: BodySide) => (side === 'right' ? 'left' : 'right');
/** The TV with a phone, a phone in a dark room, and a phone that plays alone. */
const cameras = [
  [47, 110],
  [143, 250],
  [300, 300],
] as const;

describe('cricket starts with a raised hand and nothing else', () => {
  it('has the batting hand right for the first ball, whichever hand went up, bat or no bat', async () => {
    for (const [every, lag] of [cameras[0], cameras[2]])
      for (const turned of [0.9, 0])
        for (const side of both)
          for (const up of both) {
            const g = await open();
            // The worst case: the player before batted with the other hand.
            hud.side = other(side);
            const bat = up === side;
            const who = `${side}, ${up} hand up, turned ${turned}, ${every} ms apart`;
            const v = { side, up, turned, every, lag, bat, readyAfter: 2000 };
            const { sides, started, told } = await visit(g, v);
            expect(started, who).toBe(true);
            expect(sides, who).toEqual(Array(6).fill(side));
            // Never the wrong hand on the screen, however the start was raised.
            expect(told, who).not.toContain(other(side));
            expect(
              hud.rows.map((b) => b.result.verdict),
              who,
            ).toEqual(Array(6).fill('perfect'));
            g.stop();
          }
  }, 120_000);

  it('reads the next player afresh, and follows one who is slow to take the stance', async () => {
    for (const [every, lag] of cameras) {
      const g = await open();
      for (const side of ['right', 'left', 'right'] as const) {
        const v = { side, up: side, turned: 0, every, lag, readyAfter: 1500 };
        const { sides, told } = await visit(g, v);
        expect(told).not.toContain(other(side));
        expect(sides).toEqual(Array(6).fill(side));
      }
      const late = { side: 'left', up: 'left', turned: 0, every, lag, readyAfter: 3900 } as const;
      const { sides } = await visit(g, late);
      expect(sides.slice(1)).toEqual(Array(5).fill('left'));
      expect(hud.rows.every((b) => b.result.verdict === 'perfect')).toBe(true);
      g.stop();
    }
  }, 120_000);

  it('keeps the hand the player chose', async () => {
    const g = await open();
    settings.hand = 'left';
    await Promise.resolve();
    const v = {
      side: 'right',
      up: 'right',
      turned: 0.9,
      every: 47,
      lag: 110,
      readyAfter: 1500,
    } as const;
    expect((await visit(g, v)).sides).toEqual(Array(6).fill('left'));
    g.stop();
  });
});
