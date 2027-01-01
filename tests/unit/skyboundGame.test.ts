// @vitest-environment jsdom
/** Skybound's round flow on the kit's real one, without its picture: the world is a stand-in. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import type { BodyState, Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import type { Run } from '../../apps/web/src/games/skybound/run';
import { freshParts, gameParts, noteTo, reports, testStyle } from './helpers/gameParts';
import { fakeStage, fakeStudio, noCanvas } from './helpers/nullStage';

let drawn: Run;
vi.mock('../../apps/web/src/games/skybound/world', () => ({
  world: async () => ({
    signal: () => undefined,
    draw: (r: Run) => void (drawn = r),
    setRunner: async () => undefined,
    setNight: () => undefined,
    setLight: () => undefined,
    reset: () => undefined,
  }),
}));
const { default: skybound } = await import('../../apps/web/src/games/skybound/game');
const { mode, courseChoice } = await import('../../apps/web/src/games/skybound/mode');
const store = await import('../../apps/web/src/games/skybound/partyStore');
const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');

noCanvas();
const ok: BodyState = { ...NO_BODY, hint: 'ok', readyProgress: 1 };
const gone: BodyState = { ...NO_BODY };
const stops: (() => void)[] = [];
async function start(camera = true) {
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
  const stage = fakeStage(true);
  const { studio, log } = fakeStudio();
  const game = {
    cameraControls: camera,
    scene: stage.scene,
    stage,
    studio,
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
    ...gameParts(r),
    onRoundStart: r.onRoundStart,
    onRoundEnd: r.onRoundEnd,
    onFrame: r.onFrame,
    onAnyFrame: r.onAnyFrame,
    onMove: r.onMove,
    onAnyMove: r.onAnyMove,
    addScore: r.addScore,
    finish: r.finish,
    random: r.random,
    setPanel: r.setPanel,
    showMessage: r.showMessage,
    playSound: () => undefined,
    loadSounds: () => Promise.resolve(),
    setMusic: () => Promise.resolve(),
  } as unknown as Game;
  stops.push((await skybound.setup(game)) as () => void);
  const run = (ms: number, body: BodyState = ok) => {
    for (let t = 0; t < ms; t += 20) r.tick(body, 20);
    return r.getView().phase;
  };
  const play = () => {
    r.requestStart();
    for (let i = 0; i < 400 && r.getView().phase !== 'playing'; i++) r.tick(ok, 20);
    expect(r.getView().phase).toBe('playing');
  };
  return { r, run, play, studio: log, row: (key: string) => r.panel.find((p) => p.key === key) };
}
beforeEach(() => {
  localStorage.clear();
  freshParts();
});
afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  changeExhibition({ on: false });
  vi.useRealTimers();
});

describe('Skybound in a hall', () => {
  it("keeps no visitor's distance as the device's own record (G16)", async () => {
    for (const hall of [true, false]) {
      localStorage.clear();
      changeExhibition({ on: hall });
      const g = await start();
      g.play();
      g.run(120_000);
      expect(g.r.getView().phase).toBe('finished');
      expect(localStorage.getItem('skybound.easy.v1')).toBe(hall ? null : '800');
    }
  });
});

describe('Skybound after a pause (G9)', () => {
  it('goes on with a clear way ahead, and keeps the coins and the distance', async () => {
    const g = await start();
    g.play();
    const ahead = () => drawn.objects.filter((o) => o.kind !== 'coin' && o.at > drawn.distance);
    while (ahead()[0]!.at - drawn.distance > 6) g.run(20);
    expect(g.run(3000, gone)).toBe('paused');
    const at = drawn.distance;
    while (g.r.getView().phase !== 'playing') g.run(20);
    expect(drawn.distance).toBeCloseTo(at, 0);
    expect(ahead()[0]!.at - drawn.distance).toBeGreaterThan(19);
    expect(drawn.objects.some((o) => o.kind === 'coin')).toBe(true);
    // One pause clears the way once.
    const next = ahead()[0]!.at;
    g.run(1000);
    expect(ahead()[0]!.at).toBe(next);
  });
});

describe('Skybound and how somebody wants to play', () => {
  it('turns the shared words into its own course, and reports what was played', async () => {
    Object.assign(testStyle, { level: 'adaptive', noJump: true, noSquat: true, slower: true });
    const g = await start();
    expect([mode.value, courseChoice.moves]).toEqual(['easy', 'seated']);
    g.play();
    g.run(60_000);
    const kinds = new Set(drawn.objects.map((o) => o.kind));
    expect(kinds).toEqual(new Set(['coin', 'barrier']));
    g.run(140_000);
    expect(reports.at(-1)).toMatchObject({
      mode: 'easy',
      level: 'adaptive',
      ended: 'done',
      stats: { metres: 800, jumps: 0, gentle: 1 },
    });
    expect(localStorage.getItem('skybound.easy.v1')).toBeNull();
    expect(localStorage.getItem('skybound.adaptive.gentle.v1')).toBe('800');
  });
  it('keeps the endless record for runs without checkpoints', async () => {
    testStyle.level = 'normal';
    const g = await start();
    expect(mode.value).toBe('full');
    courseChoice.checkpoints = true;
    g.play();
    g.run(60_000);
    expect(g.r.getView().phase).toBe('finished');
    expect(g.row('lives')!.value).toBe(0);
    expect(localStorage.getItem('skybound.distance.v1')).toBeNull();
    courseChoice.checkpoints = false;
    g.play();
    g.run(30_000);
    expect(Number(localStorage.getItem('skybound.distance.v1'))).toBeGreaterThan(20);
  });
  it('forgets what the last player left out, and ends a round nobody comes back to', async () => {
    const g = await start();
    g.r.setPlayer('p1');
    courseChoice.moves = 'noJump';
    courseChoice.checkpoints = true;
    g.r.setPlayer('p2');
    expect(courseChoice).toEqual({ moves: 'all', checkpoints: false });
    g.play();
    g.run(14_000, gone);
    expect(g.r.getView().phase).toBe('finished');
    expect(reports.at(-1)).toMatchObject({ mode: 'easy', ended: 'left' });
    expect(localStorage.getItem('skybound.easy.v1')).toBeNull();
  });
});

describe('Skybound party evenings (G5)', () => {
  const round = { score: 100, metres: 90, coins: 1, stumbles: 0 };
  it('drops the old board and its photos at the first round after a long break', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 20) });
    store.clearNight();
    store.setPhotosOn(true);
    store.setPlayer('Anu');
    store.setPhoto('data:image/jpeg;base64,AAAA');
    store.recordRound(round);
    expect(Object.keys(store.partyState.photos)).toHaveLength(1);
    vi.setSystemTime(new Date(2027, 0, 2, 10));
    store.setPlayer('Ravi');
    store.setPhoto(null);
    store.recordRound(round);
    expect(store.partyState.data.entries.map((e) => e.name)).toEqual(['Ravi']);
    expect(store.partyState.photos).toEqual({});
    expect(localStorage.getItem('skybound.party.photos.v1')).toBe('{}');
  });
  it('drops it already when the next player steps up', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 1, 20) });
    store.clearNight();
    store.recordRound(round);
    vi.setSystemTime(new Date(2027, 0, 2, 10));
    store.nextPlayer();
    expect(store.partyState.data.entries).toEqual([]);
    expect(store.partyState.player).toBe('Player 1');
  });
});

describe('Skybound asking for a photo (G4)', () => {
  it('holds the start while it asks, until the hand that said yes is down again', async () => {
    const g = await start();
    mode.value = 'party';
    await nextTick();
    const at = (y: number) => ({ x: 600, y, visible: true });
    const hand = (up: boolean) =>
      ({
        ...ok,
        joints: { nose: at(200), leftWrist: at(up ? 100 : 400), rightWrist: at(400) },
      }) as unknown as BodyState;
    g.studio.length = 0;
    store.partyState.greet.step = 'ask';
    expect(g.studio).toEqual(['open']);
    g.run(20, hand(true));
    expect(store.partyState.hand).toBe(true);
    store.partyState.greet.step = 'done';
    g.run(200, hand(true));
    expect(g.studio).toEqual(['open']);
    g.run(20, hand(false));
    expect(g.studio).toEqual(['open', 'close']);
    // The start button breaks the greeting off: nothing holds that start.
    store.partyState.greet.step = 'ask';
    store.partyState.greet.step = 'idle';
    expect(g.studio).toEqual(['open', 'close', 'open', 'close']);
    mode.value = 'easy';
    await nextTick();
  });
});
