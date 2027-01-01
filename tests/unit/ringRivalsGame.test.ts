// @vitest-environment jsdom
/**
 * Builds the ring on Babylon's NullEngine (no GPU) and plays fights through the kit's real round
 * flow, so that a mistake in the scene shows up here rather than on the TV.
 */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { watch } from 'vue';
import type { BodyEvent, BodyState, Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import ringGame from '../../apps/web/src/games/ring-rivals/game';
import { fullPower } from '../../apps/web/src/games/ring-rivals/fight';
import { hud } from '../../apps/web/src/games/ring-rivals/hud';
import { parseModel } from '../../apps/web/src/games/ring-rivals/model';
import {
  PLACES,
  POSES,
  cross,
  dot,
  long,
  mirrored,
  places,
  sub,
  type PoseName,
} from '../../apps/web/src/games/ring-rivals/pose';
import { RIVALS, type RivalId } from '../../apps/web/src/games/ring-rivals/rivals';
import { readRecords, withResult } from '../../apps/web/src/games/ring-rivals/store';
import { freshParts, gameParts, noteTo, reports, testStyle } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';

const games = resolve(__dirname, '../../apps/web/src/games');
const file = (path: string) => {
  const b = readFileSync(resolve(games, path));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const model = (id: string) => parseModel(file(`ring-rivals/art/${id}.bin`));
const names = Object.keys(POSES) as PoseName[];

describe('The robots', () => {
  it('have every part once, light enough for a TV', () => {
    const wanted = new Set(PLACES.map((p) => (p.startsWith('glove') ? p : p.replace(/[LR]$/, ''))));
    for (const id of RIVALS) {
      const m = model(id);
      expect(new Set(m.parts.map((p) => p.name)), id).toEqual(wanted);
      const once = m.parts.reduce((n, p) => n + p.indices.length / 3, 0);
      expect(once, id).toBeLessThan(13_500);
      expect(m.parts.some((p) => p.name === 'head' && p.lit)).toBe(true);
    }
    expect(model('you').parts.map((p) => p.name)).toEqual(['gloveL', 'gloveR']);
  });

  it('keep their shape in every pose, on both sides, and never sink into the floor', () => {
    const build = model('volt');
    for (const name of names)
      for (const pose of [POSES[name], mirrored(POSES[name])]) {
        const all = places(pose, build);
        for (const part of PLACES) {
          const [x, y, z, at] = all[part];
          for (const v of [x, y, z]) expect(long(v), `${name} ${part}`).toBeCloseTo(1, 5);
          expect(dot(x, y)).toBeCloseTo(0, 5);
          expect(dot(cross(x, y), z), `${name} ${part}`).toBeCloseTo(1, 5);
          expect(at.every(Number.isFinite)).toBe(true);
        }
        for (const s of ['L', 'R'] as const) {
          expect(long(sub(all[`farm${s}`][3], all[`uarm${s}`][3]))).toBeCloseTo(0.3, 4);
          expect(long(sub(all[`shin${s}`][3], all[`thigh${s}`][3]))).toBeCloseTo(0.41, 4);
          expect(all[`boot${s}`][3][1], name).toBeGreaterThan(0.07);
        }
      }
  });

  it('do the same with the other arm', () => {
    const build = model('anvil');
    for (const name of names) {
      const a = places(POSES[name], build),
        b = places(mirrored(POSES[name]), build);
      const [x, y, z] = a.gloveL[3];
      expect(b.gloveR[3][0]).toBeCloseTo(-x, 5);
      expect(b.gloveR[3][1]).toBeCloseTo(y, 5);
      expect(b.gloveR[3][2]).toBeCloseTo(z, 5);
    }
  });

  it('swing at the player, and past a ducking head', () => {
    const build = model('volt');
    const back = places(POSES.hookBack, build).gloveL[3],
      through = places(POSES.hookThrough, build).gloveL[3];
    expect(through[2]).toBeLessThan(back[2] - 0.4);
    expect(through[1]).toBeGreaterThan(1.2);
    expect(places(POSES.straightThrough, build).gloveL[3][2]).toBeLessThan(-0.8);
    expect(places(POSES.sweepThrough, build).bootL[3][1]).toBeLessThan(0.3);
  });
});

describe('The records', () => {
  it('keep the best score and who was beaten, and survive nonsense', () => {
    const a = withResult(readRecords(null), 'volt', 900, false);
    expect(a.top).toBe(true);
    const b = withResult(a.records, 'volt', 700, true);
    expect(b).toEqual({ top: false, records: { best: { volt: 900 }, beaten: ['volt'] } });
    expect(readRecords(JSON.stringify(b.records))).toEqual(b.records);
    for (const text of ['null', '7', '{"best":{"volt":"x"},"beaten":["gone"]}', '{'])
      expect(readRecords(text)).toEqual({ best: {}, beaten: [] });
  });
});

const played: string[] = [];
async function start(low: boolean, cameraControls = true) {
  const r = new GameRuntime(
    {},
    {
      seed: 4,
      autoResumeMs: 1200,
      onReport: noteTo,
      onError: (e) => {
        throw e;
      },
    },
  );
  const stage = fakeStage(low);
  Object.assign(stage.engine, { getAspectRatio: () => 16 / 9 });
  const game = {
    cameraControls,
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
    playSound: (name: string) => void played.push(name),
    loadSounds: () => Promise.resolve(),
    setMusic: () => Promise.resolve(),
  } as unknown as Game;
  const stop = (await ringGame.setup(game)) as () => void;
  return { r, stop, stage };
}

beforeAll(noCanvas);
beforeEach(() => {
  vi.stubGlobal('fetch', (url: string) => {
    const name = basename(url.split('?')[0]!);
    return Promise.resolve({
      ok: true,
      arrayBuffer: () =>
        Promise.resolve(
          file(`${name === 'person.bin' ? 'wall-volley' : 'ring-rivals'}/art/${name}`),
        ),
    });
  });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  localStorage.clear();
  played.length = 0;
  hud.rival = 'tinker';
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const standing: BodyState = { ...NO_BODY, hint: 'ok', readyProgress: 1 };
/** Plays until the end. `moves`: whether they get out of the way and punch. */
async function fight(rival: RivalId, moves: boolean, low = true) {
  const { r, stop, stage } = await start(low);
  hud.rival = rival;
  const seen = { cue: 0, meter: 0, low: 0, break: false };
  let n = 0;
  const tick = (body: BodyState) => {
    r.tick(body, 16);
    stage.scene.render();
  };
  for (let i = 0; i < 20; i++) {
    tick(standing);
    await Promise.resolve();
  }
  r.requestStart();
  for (let i = 0; i < 12_000 && r.getView().phase !== 'finished'; i++) {
    n += 16;
    const { cue } = hud;
    if (cue) seen.cue++;
    if (hud.phase === 'break') seen.break = true;
    seen.meter = Math.max(seen.meter, hud.meter);
    const body: BodyState = !moves
      ? standing
      : {
          ...standing,
          ducking: cue === 'duck',
          dodging: cue === 'dodge' ? 'left' : null,
          airborne: cue === 'jump',
        };
    if (moves && hud.phase === 'open' && n % 480 === 0)
      r.move({
        type: 'punch',
        hand: (n / 480) % 2 ? 'left' : 'right',
        direction: n % 960 ? 'side' : 'up',
        sequence: 0,
        timestampMs: n,
      } as BodyEvent);
    tick(body);
  }
  for (let i = 0; i < 200; i++) tick(standing);
  stop();
  return { r, seen, meshes: stage.scene.meshes.length };
}

const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');
const { ringWords } = await import('../../apps/web/src/games/ring-rivals/words');

describe('Ring Rivals', () => {
  it('is won by ducking and punching: a knockout, stars, a record', async () => {
    for (const rival of ['tinker', 'crown'] as const) {
      const { r, seen } = await fight(rival, true);
      expect(r.getView().phase).toBe('finished');
      expect(hud.result).toMatchObject({ won: true, knockout: true, stars: 3 });
      expect(hud.result!.avoided).toBe(hud.result!.attacks);
      expect(r.score).toBe(hud.result!.score);
      expect(hud.records.beaten).toContain(rival);
      expect(hud.records.best[rival]).toBe(r.score);
      expect(seen.cue).toBeGreaterThan(20);
      for (const sound of ['bell', 'windup', 'whoosh', 'dodge', 'hit', 'off', 'roar'])
        expect(played, sound).toContain(sound);
    }
  });

  it('is lost by standing still, on the highest setting too', async () => {
    const { r } = await fight('volt', false, false);
    expect(r.getView().phase).toBe('finished');
    expect(hud.result).toMatchObject({ won: false, landed: 0 });
    expect(hud.records.beaten).toEqual([]);
  });

  it('fills the meter for a power punch against a strong robot', async () => {
    const { seen } = await fight('anvil', true);
    expect(seen.meter).toBe(fullPower);
  });

  it('waits while the camera loses the player, and goes back to the menu when nobody returns', async () => {
    const { r, stop } = await start(true);
    r.requestStart();
    for (let i = 0; i < 400; i++) r.tick(standing, 16);
    expect(r.getView().phase).toBe('playing');
    const left = hud.left;
    for (let i = 0; i < 1000; i++) r.tick(NO_BODY, 16);
    expect(hud.left).toBeGreaterThanOrEqual(left - 1);
    expect(r.getView().phase).not.toBe('playing');
    expect(hud.result).toBeNull();
    stop();
  });

  it("winds the robot's blow up again after a pause, so nobody comes back into a glove", async () => {
    const { r, stop } = await start(true);
    r.requestStart();
    for (let i = 0; i < 2000 && hud.cue === null; i++) r.tick(standing, 16);
    while (hud.phase !== 'strike') r.tick(standing, 16);
    for (let i = 0; i < 60; i++) r.tick(NO_BODY, 16);
    expect(r.getView().phase).toBe('paused');
    while (r.getView().phase !== 'playing') r.tick(standing, 16);
    const energy = hud.you;
    r.tick(standing, 16);
    expect(hud.phase).toBe('windup');
    for (let i = 0; i < 60; i++) r.tick(standing, 16);
    expect([hud.phase, hud.you]).toEqual(['windup', energy]);
    stop();
  });

  it('forgets the last player, and keeps nothing of a hall', async () => {
    changeExhibition({ on: true });
    const { r, stop } = await start(true);
    r.setPlayer('p1');
    hud.rival = 'crown';
    hud.records = { best: { crown: 900 }, beaten: ['crown'] };
    r.setPlayer('p2');
    expect([hud.rival, hud.records.beaten]).toEqual(['tinker', []]);
    stop();
    changeExhibition({ on: false });
    expect(localStorage.getItem('motionplay.ring-rivals')).toBeNull();
  });

  it('leaves out the moves a player cannot do, and keeps no record of that fight', async () => {
    Object.assign(testStyle, { noJump: true, noSquat: true });
    const cues = new Set<string>();
    const stopWatch = watch(
      () => hud.cue,
      (cue) => cue && cues.add(cue),
      { flush: 'sync' },
    );
    await fight('crown', true);
    stopWatch();
    expect([...cues]).toEqual(['dodge']);
    expect(hud.result!.won).toBe(true);
    expect(hud.records.best.crown).toBeUndefined();
    expect(hud.records.beaten).toContain('crown');
    expect(reports.at(-1)).toMatchObject({
      mode: 'crown',
      level: 'advanced',
      ended: 'done',
      stats: { gentle: 1, won: 1 },
    });
    freshParts();
  });

  it('speaks English and Tamil with the same gaps to fill', () => {
    const gaps = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, line] of Object.entries(ringWords)) {
      expect(gaps(line.ta), key).toEqual(gaps(line.en));
      expect(line.ta, key).toMatch(/[\u0b80-\u0bff]|^\+/);
    }
  });
});
