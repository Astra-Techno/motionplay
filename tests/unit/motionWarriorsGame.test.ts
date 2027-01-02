// @vitest-environment jsdom
/** Motion Warriors on the kit's real round flow. Its people, its arena and its sounds are stand-ins. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyState, Game } from '@mp/game-kit';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import { freshParts, gameParts, noteTo, reports, testStyle } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';

vi.mock('../../apps/web/src/games/motion-warriors/arena', () => ({
  FLOOR_Y: 0,
  createArena: () => ({ update() {}, dispose() {}, setCrowdEnergy() {} }),
}));
vi.mock('../../apps/web/src/games/motion-warriors/fighters', () => ({
  createFighter: () => ({
    root: { position: { set() {} } },
    update() {},
    dispose() {},
    setAction() {},
    setHealthFraction() {},
  }),
}));
vi.mock('../../apps/web/src/games/motion-warriors/effects', () => ({
  createEffects: () => ({ update() {}, dispose() {}, burst() {}, powerWave() {} }),
}));
vi.mock('../../apps/web/src/games/motion-warriors/audio', () => ({
  warriorSfxBytes: () => ({}),
  warriorSong: () => null,
}));
const { default: warriors } = await import('../../apps/web/src/games/motion-warriors/game');
const { ui, setUi } = await import('../../apps/web/src/games/motion-warriors/ui');
const { loadSave, SAVE_KEY, storeSave, defaultSave } =
  await import('../../apps/web/src/games/motion-warriors/persistence');
const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');
const { choosePlayer, profiles } = await import('../../packages/game-kit/src/profiles/store');
const { chooseLanguage } = await import('../../packages/game-kit/src/i18n');

noCanvas();
const at = (x: number, y: number) => ({ x, y, visible: true });
const ok: BodyState = {
  ...NO_BODY,
  hint: 'ok',
  readyProgress: 1,
  arms: { left: 1, right: 1 },
  joints: {
    nose: at(640, 190),
    leftShoulder: at(585, 250),
    rightShoulder: at(695, 250),
    leftElbow: at(580, 330),
    rightElbow: at(700, 330),
    leftWrist: at(580, 410),
    rightWrist: at(700, 410),
    leftHip: at(600, 415),
    rightHip: at(680, 415),
    leftKnee: at(600, 540),
    rightKnee: at(680, 540),
    leftAnkle: at(600, 660),
    rightAnkle: at(680, 660),
  },
};
let clock = 1000;
const stops: (() => void)[] = [];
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
    muted: true,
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
    playSound: () => undefined,
    loadSounds: () => Promise.resolve(),
    band: { play: () => undefined, energy: 0, beat: null },
  } as unknown as Game;
  stops.push((await warriors.setup(game)) as () => void);
  const run = (ms: number, body: BodyState = ok) => {
    for (let t = 0; t < ms; t += 20) {
      clock += 20;
      r.tick(body, 20);
    }
    return r.getView().phase;
  };
  const fight = () => {
    ui.onAction!({ type: 'mode', mode: 'quick' });
    ui.onAction!({ type: 'begin-fight' });
    r.requestStart();
    while (r.getView().phase !== 'playing') run(20);
    run(100);
    expect(ui.match?.phase).toBe('fighting');
  };
  return { r, run, fight };
}
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  localStorage.clear();
  freshParts();
});
afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  changeExhibition({ on: false });
  chooseLanguage('en');
  vi.restoreAllMocks();
});

describe('Motion Warriors and a pause', () => {
  const left = () => ui.match!.roundEndsAtMs - clock;
  it('goes on by itself when the player is back, with the time they had left', async () => {
    const g = await start();
    g.fight();
    g.run(2000);
    const before = left();
    expect(g.run(6000, NO_BODY)).toBe('paused');
    expect(ui.match!.phase).toBe('paused');
    // Seen again: the match waits for the 3-2-1 too.
    while (g.r.getView().phase !== 'countdown') g.run(20);
    g.run(1000);
    expect(ui.match!.phase).toBe('paused');
    while (g.r.getView().phase !== 'playing') g.run(20);
    g.run(60);
    expect([ui.screen, ui.match!.phase]).toEqual(['fight', 'fighting']);
    expect(left()).toBeGreaterThan(before - 1500);
  });
  it('loses no time while the page stands still, behind a menu or for the organiser', async () => {
    const g = await start();
    g.fight();
    const before = left();
    clock += 50_000; // no frame is drawn meanwhile
    g.run(40);
    expect(left()).toBeGreaterThan(before - 200);
    expect(ui.match!.phase).toBe('fighting');
  });
  it('ends a round nobody comes back to, and keeps nothing of it', async () => {
    const g = await start();
    g.fight();
    g.run(500);
    expect(g.run(13_000, NO_BODY)).toBe('finished');
    expect(ui.screen).toBe('home');
    expect(reports.at(-1)).toMatchObject({ mode: 'quick', ended: 'left' });
    expect(loadSave().stats.matches).toBe(0);
  });
});

describe('Motion Warriors and the next player', () => {
  it("keeps no visitor's settings or career in a hall", async () => {
    storeSave({ ...defaultSave(), settings: { ...defaultSave().settings, difficulty: 'hard' } });
    changeExhibition({ on: true });
    const g = await start();
    g.r.setPlayer('p1');
    expect(ui.difficulty).toBe('beginner');
    ui.onAction!({ type: 'difficulty', difficulty: 'master' });
    ui.onAction!({ type: 'setting', key: 'seated', value: true });
    ui.onAction!({ type: 'reset-progress' });
    g.fight();
    setUi({ match: ui.match });
    g.r.reset();
    g.r.setPlayer('p2');
    expect([ui.difficulty, ui.seated, ui.screen, ui.match]).toEqual([
      'beginner',
      false,
      'attract',
      null,
    ]);
    expect(loadSave().settings).toMatchObject({ difficulty: 'hard', seated: false });
  });
  it('speaks the language of the device, not one of its own', async () => {
    chooseLanguage('ta');
    await start();
    expect(ui.language).toBe('ta');
    chooseLanguage('en');
    expect(ui.language).toBe('en');
    ui.onAction!({ type: 'setting', key: 'language', value: 'ta' });
    expect(ui.language).toBe('ta');
    expect(localStorage.getItem('motionplay.language.v1')).toContain('ta');
  });
  it('plays at the level the player chose for all games, and says so', async () => {
    testStyle.level = 'advanced';
    testStyle.seated = true;
    const g = await start();
    expect([ui.difficulty, ui.seated]).toEqual(['hard', true]);
    g.fight();
    g.run(13_000, NO_BODY);
    expect(reports.at(-1)).toMatchObject({ level: 'advanced' });
  });
  it('starts at the next player’s own level, and keeps the career of the device', async () => {
    const save = defaultSave();
    storeSave({
      ...save,
      career: { ...save.career, xp: 900 },
      settings: { ...save.settings, difficulty: 'hard', seated: true },
    });
    choosePlayer(profiles.add({ name: 'Zoom Zoom', avatar: 'rocket', age: 'adults' })!);
    await start();
    expect([ui.difficulty, ui.seated]).toEqual([defaultSave().settings.difficulty, false]);
    expect(loadSave().career.xp).toBe(900);
    profiles.forget();
  });
  it('is forgotten with all players, but not how loud the device is', async () => {
    const save = defaultSave();
    storeSave({
      ...save,
      career: { ...save.career, xp: 900 },
      settings: { ...save.settings, musicVolume: 0.2 },
    });
    (await import('../../apps/web/src/games/motion-warriors/players')).default.forget();
    expect(loadSave().career.xp).toBe(0);
    expect(loadSave().settings.musicVolume).toBe(0.2);
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();
  });
});
