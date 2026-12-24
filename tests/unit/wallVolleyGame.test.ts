// @vitest-environment jsdom
/**
 * Runs the whole Wall Volley game (rules, practice, voice, turns, pause) on the kit's real round
 * flow with a made-up player and Babylon's NullEngine: no screen, no camera, no sound.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyState, Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import { fakeStage, noCanvas } from './helpers/nullStage';

const spoken: string[] = [];
vi.mock('../../packages/game-kit/src/input/voice', () => ({
  getVoice: () => ({
    canListen: () => false,
    canSpeak: () => true,
    canSpeakIn: () => true,
    say: (text: string) => {
      spoken.push(text);
      return new Promise<void>((resolve) => setTimeout(resolve, 0));
    },
    listen: () => Promise.resolve([]),
    cancel: () => undefined,
  }),
}));

const { default: volley } = await import('../../apps/web/src/games/wall-volley/game');
const { hud, actions } = await import('../../apps/web/src/games/wall-volley/hud');
const { settings } = await import('../../apps/web/src/games/wall-volley/settings');
const store = await import('../../apps/web/src/games/wall-volley/turnStore');

const ok: BodyState = { ...NO_BODY, hint: 'ok', readyProgress: 1 };
const gone: BodyState = { ...NO_BODY };

async function start() {
  const r = new GameRuntime(
    {},
    {
      seed: 4,
      autoResumeMs: 1200,
      onError: (e) => {
        throw e;
      },
    },
  );
  const stage = fakeStage(true);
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
    get remainingMs() {
      return r.getView().remainingMs;
    },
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
  const stop = await volley.setup(game);
  const run = async (ms: number, body: BodyState | (() => BodyState)) => {
    for (let t = 0; t < ms; t += 33) {
      r.tick(typeof body === 'function' ? body() : body, 33);
      if (t % 330 === 0) await new Promise((res) => setTimeout(res, 0));
    }
    return r.getView().phase;
  };
  return { r, run, stop: stop as () => void };
}
const raise: BodyState = { ...ok, raised: 'right' };

beforeAll(noCanvas);
beforeEach(() => {
  localStorage.clear();
  spoken.length = 0;
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no files here')));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  Object.assign(settings, { voice: 'en', practice: true, turns: false });
  store.clearPlayers();
});

describe('Wall Volley game', () => {
  it(
    'practises first, then plays, and ends after three missed balls',
    { timeout: 30_000 },
    async () => {
      const g = await start();
      await g.run(1100, raise);
      expect(await g.run(3100, ok)).toBe('playing');
      expect(hud.lesson).toBe('bump');
      expect(spoken.at(-1)).toContain('Join both hands');
      await g.run(9000, ok); // plays nothing
      expect(hud.lives).toBe(3);
      actions.skipPractice();
      await g.run(100, ok);
      expect(hud.lesson).toBeNull();
      expect(hud.left).toBe(120);
      expect(await g.run(20_000, ok)).toBe('finished');
      expect(hud.lives).toBe(0);
      // The same player does not practise again.
      await g.run(400, ok);
      await g.run(1100, raise);
      await g.run(3200, ok);
      expect(hud.lesson).toBeNull();
      g.stop();
    },
  );

  it(
    'waits when the player leaves, costs no life and goes on when they are back',
    { timeout: 30_000 },
    async () => {
      settings.practice = false;
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      await g.run(1500, ok);
      const left = hud.left;
      expect(await g.run(800, gone)).toBe('paused');
      await g.run(30_000, gone);
      expect(hud.lives).toBe(3);
      expect(hud.left).toBeGreaterThanOrEqual(left - 1);
      expect(spoken.some((s) => s.includes("can't see you"))).toBe(true);
      expect(await g.run(1400, ok)).toBe('countdown');
      expect(await g.run(3100, ok)).toBe('playing');
      expect(hud.lives).toBe(3);
      g.stop();
    },
  );

  it(
    'passes the turn to the next player and keeps the night’s best',
    { timeout: 30_000 },
    async () => {
      settings.practice = false;
      settings.turns = true;
      store.choose('Ravi');
      store.choose('Anu');
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(hud.player).toBe('Anu');
      expect(await g.run(20_000, ok)).toBe('finished');
      expect(store.turnState.last?.name).toBe('Anu');
      expect(store.current.value).toBe('Ravi');
      await g.run(2000, ok);
      expect(spoken).toContain('Ravi, your turn!');
      g.stop();
    },
  );
});
