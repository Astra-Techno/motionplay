// @vitest-environment jsdom
/**
 * Runs the whole Wall Volley game (rules, practice, voice, turns, pause) on the kit's real round
 * flow with a made-up player and Babylon's NullEngine: no screen, no camera, no sound.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyState, Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import { gameParts, noteTo, reports } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';

const spoken: string[] = [];
/** What the band was asked to play. */
const songs: unknown[] = [];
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
const { play } = await import('../../apps/web/src/games/wall-volley/play');
const store = await import('../../apps/web/src/games/wall-volley/turnStore');

const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');
const { newBattle, totals } = await import('../../apps/web/src/games/wall-volley/teams');
const { rallySong } = await import('../../apps/web/src/games/wall-volley/songs');

const ok: BodyState = { ...NO_BODY, hint: 'ok', readyProgress: 1 };
const gone: BodyState = { ...NO_BODY };

async function start() {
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
    ...gameParts(r),
    random: r.random,
    setPanel: r.setPanel,
    showMessage: r.showMessage,
    playSound: () => undefined,
    loadSounds: () => Promise.resolve(),
    setMusic: () => Promise.resolve(),
    band: { play: (song: unknown) => void songs.push(song), energy: 0, beat: null },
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
/** Both wrists this far below the shoulders (torso lengths, minus is above) and apart. */
function arms(below: number, apart: number): BodyState {
  const at = (x: number, y: number) => ({ x, y, visible: true });
  const y = 250 + below * 165;
  return {
    ...ok,
    arms: { left: 1, right: 1 },
    joints: {
      nose: at(640, 190),
      leftShoulder: at(585, 250),
      rightShoulder: at(695, 250),
      leftElbow: at(600, (250 + y) / 2),
      rightElbow: at(680, (250 + y) / 2),
      leftWrist: at(640 - (apart * 165) / 2, y),
      rightWrist: at(640 + (apart * 165) / 2, y),
      leftHip: at(600, 415),
      rightHip: at(680, 415),
      leftKnee: at(600, 540),
      rightKnee: at(680, 540),
      leftAnkle: at(600, 660),
      rightAnkle: at(680, 660),
    },
  };
}
const raise: BodyState = { ...ok, raised: 'right' };

beforeAll(noCanvas);
beforeEach(() => {
  localStorage.clear();
  spoken.length = 0;
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no files here')));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  Object.assign(settings, {
    voice: 'en',
    turns: false,
    teams: false,
    music: false,
    dance: false,
  });
  songs.length = 0;
  store.clearPlayers();
});

describe('Wall Volley game', () => {
  it(
    'practises first when asked to, then plays, and ends after three missed balls',
    { timeout: 30_000 },
    async () => {
      const g = await start();
      actions.practise();
      await g.run(1100, raise);
      expect(await g.run(3100, ok)).toBe('playing');
      // The body check comes first; a player who only stands there is not held up for long.
      expect(hud.check).toBe('up');
      expect(hud.lesson).toBeNull();
      expect(spoken.at(-1)).toContain('Put both hands up');
      await g.run(27_600, ok);
      expect(hud.check).toBeNull();
      expect(hud.lives).toBe(3);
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
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      await g.run(1500, ok);
      const left = hud.left!;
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
      settings.turns = true;
      store.choose('Ravi');
      store.choose('Anu');
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(hud.player).toBe('Anu');
      expect(await g.run(60_000, ok)).toBe('finished');
      expect(store.turnState.last?.name).toBe('Anu');
      expect(store.current.value).toBe('Ravi');
      await g.run(2000, ok);
      expect(spoken).toContain('Ravi, your turn!');
      g.stop();
    },
  );

  it(
    'measures the player, keeps it by name, and skips to the practice',
    { timeout: 30_000 },
    async () => {
      settings.turns = true;
      store.choose('Meena');
      const g = await start();
      actions.practise();
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(hud.check).toBe('up');
      // A small child: the hands reach only a little above the shoulders.
      await g.run(1600, arms(-0.4, 0.5));
      expect(hud.check).toBe('together');
      expect(store.knownAbout('Meena').fit).toBeNull(); // kept when the check is over
      actions.skipPractice();
      await g.run(100, ok);
      expect(hud.check).toBeNull();
      expect(hud.lesson).toBe('bump');
      expect(store.knownAbout('Meena').fit?.setAbove).toBeCloseTo(0.24, 2);
      expect(store.knownAbout('Someone else').fit).toBeNull();
      g.stop();
    },
  );

  it(
    'puts a new small child straight into the round and learns their moves from the first balls',
    { timeout: 30_000 },
    async () => {
      settings.turns = true;
      store.choose('Kutty');
      const g = await start();
      await g.run(1100, raise);
      expect(await g.run(3100, ok)).toBe('playing');
      // No body check, no practice: the clock runs and a ball is on its way.
      expect([hud.check, hud.lesson, hud.hint]).toEqual([null, null, 'bump']);
      expect(hud.left).toBeLessThanOrEqual(120);
      // Short arms and a small squat, below the usual limits.
      const child = (): BodyState => {
        const standing = { ...arms(0.8, 1.3), sideways: r0() };
        if (hud.cueShot === 'set') return { ...standing, ...arms(-0.36, 0.6), sideways: r0() };
        if (hud.cueShot === 'dig') return { ...standing, drop: 0.24 };
        return { ...arms(0.8, 0.45), sideways: r0() };
      };
      let place = 0;
      const r0 = () => {
        if (hud.cueMove) place += hud.cueMove === 'left' ? -0.03 : 0.03;
        return place;
      };
      await g.run(24_000, child);
      expect(hud.lives).toBe(3);
      expect(hud.hits).toBeGreaterThan(4);
      expect(hud.score).toBeGreaterThan(0);
      expect(spoken.some((s) => s.includes('Put both hands up high'))).toBe(true);
      await g.run(200_000, ok);
      const kept = store.knownAbout('Kutty');
      expect(kept.moves).toEqual(expect.arrayContaining(['bump', 'set', 'dig', 'step']));
      expect(kept.fit!.setAbove).toBeCloseTo(0.216, 2);
      expect(kept.fit!.digDrop).toBeLessThan(0.2);
      // Next round: no hints and no free balls.
      store.choose('Kutty');
      await g.run(400, ok);
      await g.run(1100, raise);
      await g.run(3200, ok);
      expect(hud.player).toBe('Kutty');
      expect(hud.hint).not.toBe('bump');
      g.stop();
    },
  );

  it('gives a player who misses slower balls next time', { timeout: 30_000 }, async () => {
    const g = await start();
    const before = store.paceFor('');
    await g.run(1100, raise);
    await g.run(3100, ok);
    // Hands together all the time: some middle balls go back, the others are missed.
    expect(await g.run(125_000, arms(0.8, 0.1))).toBe('finished');
    expect(hud.hits).toBeGreaterThan(0);
    expect(store.paceFor('')).toBeLessThan(before);
    g.stop();
  });

  it(
    'lets the player dance after the rally, then shows the results',
    { timeout: 30_000 },
    async () => {
      Object.assign(settings, { music: true, dance: true });
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      let ran = 0;
      while (hud.dance === null && ran < 20_000) {
        await g.run(330, ok);
        ran += 330;
      }
      expect(hud.lives).toBe(0);
      expect(hud.dance).toBe(10);
      expect(spoken.at(-1)).toContain('Dance time');
      expect(songs.at(-1)).not.toBeNull();
      // Waving both arms fills the bar; a raised hand does not start anything.
      let t = 0;
      const wave = () => {
        t += 33;
        return { ...arms(Math.sin(t / 110) * 0.9, 1.4), raised: 'right' as const };
      };
      expect(await g.run(6000, wave)).toBe('playing');
      expect(hud.dancePower).toBeGreaterThan(0.6);
      expect(await g.run(4500, wave)).toBe('finished');
      expect(hud.dance).toBeNull();
      expect(hud.danceStar).toBe(true);
      expect(songs.at(-1)).toBeNull();
      g.stop();
    },
  );

  it('ends the dance when the player skips it or walks off', { timeout: 30_000 }, async () => {
    Object.assign(settings, { music: true, dance: true });
    for (const how of ['skip', 'leave']) {
      const g = await start();
      await g.run(1100, raise);
      await g.run(3100, ok);
      let ran = 0;
      while (hud.dance === null && (ran += 330) < 20_000) await g.run(330, ok);
      if (how === 'skip') actions.skipPractice();
      expect(await g.run(how === 'skip' ? 100 : 800, how === 'skip' ? ok : gone)).toBe('finished');
      expect(hud.danceStar).toBe(false);
      g.stop();
    }
  });

  it('lets two teams take turns and announces the winner', { timeout: 60_000 }, async () => {
    Object.assign(settings, { teams: true, music: true });
    store.commitBattle(newBattle);
    const g = await start();
    for (let i = 0; i < 6; i++) {
      await g.run(400, ok);
      await g.run(1100, raise);
      expect(await g.run(3100, ok)).toBe('playing');
      expect(hud.team).toBe(i % 2);
      expect(hud.teamRound).toBe(Math.floor(i / 2) + 1);
      expect(songs.at(-1)).toBe(rallySong);
      // Orange plays its middle balls, Blue only stands there.
      expect(await g.run(125_000, i % 2 ? ok : arms(0.8, 0.1))).toBe('finished');
      expect(songs.at(-1)).toBeNull();
      await g.run(1500, ok);
    }
    const [orange, blue] = totals(store.battleState.data);
    expect(orange).toBeGreaterThan(0);
    expect(blue).toBe(0);
    expect(spoken).toContain('Blue team, your turn!');
    expect(spoken).toContain('Orange team wins!');
    // The next round begins a new battle.
    await g.run(400, ok);
    await g.run(1100, raise);
    await g.run(3100, ok);
    expect(totals(store.battleState.data)).toEqual([0, 0]);
    g.stop();
  });

  it(
    "hands no visitor's speed and no record on in a hall, and forgets the last player at home (G7, G16)",
    { timeout: 60_000 },
    async () => {
      const fast = JSON.stringify({ 'p:': { fit: null, moves: [], pace: 1.26, at: Date.now() } });
      localStorage.setItem('wallvolley.profiles.v1', fast);
      store.keepProfile('', { pace: 1.26 });
      changeExhibition({ on: true });
      const g = await start();
      // A player who sends a few balls back and then stops.
      const bumper = () => (hud.hits < 3 ? { ...arms(0.8, 0.45), sideways: 0 } : ok);
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(await g.run(90_000, bumper)).toBe('finished');
      expect(hud.hits).toBeGreaterThan(0);
      expect(store.paceFor('')).toBe(1.26); // what the owner left is untouched
      expect(localStorage.getItem('wallvolley.rally.v1')).toBeNull();
      g.stop();
      changeExhibition({ on: false });
      const home = await start();
      home.r.setPlayer('p1');
      expect(store.paceFor('')).toBe(1.26);
      home.r.setPlayer('p2');
      expect(store.paceFor('')).toBe(0.9);
      home.stop();
    },
  );

  it(
    'plays 30 seconds without lives, and practises without an end, points for no record',
    { timeout: 60_000 },
    async () => {
      const g = await start();
      const bump = { ...arms(0.8, 0.45), sideways: 0 };
      play.way = 'quick30';
      play.level = 'easy';
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(hud.left).toBeGreaterThan(27);
      expect(await g.run(20_000, bump)).toBe('playing');
      expect(hud.lives).toBe(3);
      expect(await g.run(12_000, bump)).toBe('finished');
      expect(reports.at(-1)).toMatchObject({ mode: 'quick30', level: 'easy', ended: 'done' });
      expect(reports.at(-1)!.stats.hits).toBe(hud.hits);
      expect(store.paceFor('')).toBe(0.9); // a chosen speed says nothing about the player's own
      play.way = 'free';
      await g.run(400, ok);
      await g.run(1100, raise);
      await g.run(3100, ok);
      expect(hud.left).toBeNull();
      expect(await g.run(140_000, bump)).toBe('playing');
      actions.stopFree();
      expect(await g.run(100, ok)).toBe('finished');
      expect(reports.at(-1)).toMatchObject({ mode: 'free', ended: 'practice' });
      const kept = Object.keys(localStorage).filter((k) => k.includes('free'));
      expect(kept).toEqual([]);
      g.r.setPlayer('p1');
      g.r.setPlayer('p2');
      expect(play).toEqual({ way: 'rally', level: 'adaptive', gentle: false });
      g.stop();
    },
  );
});
