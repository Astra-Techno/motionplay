// @vitest-environment jsdom
/**
 * Plays the whole swing test on the kit's real round flow, with a made-up batter whose pose goes
 * through the real body tracking. Babylon's NullEngine draws nothing; there is no camera.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, reactive } from 'vue';
import type { Game, Stage } from '@mp/game-kit';
import { explain } from '../../apps/web/src/games/cricket/explain';
import type { BallRow } from '../../apps/web/src/games/cricket/hud';
import type { BallResult } from '../../apps/web/src/games/cricket/over';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import { BodyMotion } from '../../packages/motion-core/src';
import {
  batter,
  quiet,
  seeded,
  swings,
  type Batter,
} from '../../packages/motion-core/test/fixtures/batter';
import { seenSwings, type SeenSwing } from '../../packages/motion-core/test/fixtures/seenSwings';
import { fromDisk } from './helpers/cricketers';
import { gameParts, noteTo, reports } from './helpers/gameParts';
import { fakeStage, noCanvas } from './helpers/nullStage';

// The people come from the disk: there is no server here.
vi.mock('../../apps/web/src/games/cricket/figures', async (original) => {
  const real = await original<typeof import('../../apps/web/src/games/cricket/figures')>();
  return { ...real, figuresIn: (stage: Stage) => real.figuresIn(stage, fromDisk) };
});
const { default: cricket } = await import('../../apps/web/src/games/cricket/game');
const { actions, hud } = await import('../../apps/web/src/games/cricket/hud');
const { play } = await import('../../apps/web/src/games/cricket/play');
const { settings } = await import('../../apps/web/src/games/cricket/settings');
const { flightMs, runUpMs } = await import('../../apps/web/src/games/cricket/over');
const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');
const { choosePlayer, profiles } = await import('../../packages/game-kit/src/profiles/store');
const { default: CricketHUD } = await import('../../apps/web/src/games/cricket/CricketHUD.vue');

let clock = 1000;
const played: string[] = [];
/** Every batting hand that was on the screen during the last test. */
const handsShown = new Set<string>();
async function start(cameraControls: boolean) {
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
  const chosen: unknown[] = [];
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
    setBattingSide: (side: unknown) => void chosen.push(side),
  } as unknown as Game;
  const stop = (await cricket.setup(game)) as () => void;
  return { r, stop, chosen };
}

beforeAll(noCanvas);
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no files here')));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  Object.assign(settings, { hand: 'auto', pace: 'slow', delay: 90 });
  Object.assign(hud, { side: 'right' });
  localStorage.clear();
  played.length = 0;
});
afterEach(() => vi.restoreAllMocks());

/** A player who swings `late` ms after each ball, seen by a camera `lag` ms behind. */
async function playTest(
  b: Batter,
  late: number,
  swingsAt: (ball: number) => boolean,
  lag = 110,
  every: number | readonly number[] = 47,
  lost: (n: number) => boolean = () => false,
  recorded: SeenSwing | null = null,
) {
  const { r, stop } = await start(true);
  const motion = new BodyMotion({ batting: true });
  let swingFrom: number | null = null;
  let planned = 0;
  let nextPose = 0;
  let count = 0;
  let taken = 0;
  const rnd = seeded(9);
  handsShown.clear();
  /** The made-up drive, or the hands and shoulders of a swing that the real pose model saw. */
  const swung = (ms: number) => {
    const seen = recorded?.frames.filter((f) => f.ms <= ms).at(-1)?.seen?.worldLandmarks;
    if (!recorded) return batter(swings['drive']!, ms, clock, b, rnd);
    const body = batter(quiet['stand']!, 0, clock, b, rnd);
    return seen ? { ...body, worldLandmarks: seen } : body;
  };
  const waiting: { at: number; pose: ReturnType<typeof batter> }[] = [];
  r.requestStart();
  for (let i = 0; i < 6000 && r.getView().phase !== 'finished'; i++) {
    clock += 16;
    if (hud.phase === 'runup' && planned < hud.ball) {
      planned = hud.ball;
      // The drive meets the ball 1000 ms into its path.
      if (swingsAt(hud.ball)) swingFrom = clock + runUpMs + flightMs.slow + late - 1000;
    }
    if (clock >= nextPose) {
      nextPose = clock + (typeof every === 'number' ? every : every[taken++ % every.length]!); // 47: about 21 readings a second
      const ms = swingFrom === null ? -1 : clock - swingFrom;
      const pose = ms >= 0 && ms < 1500 ? swung(ms) : batter(quiet['stand']!, 0, clock, b, rnd);
      waiting.push({ at: clock + lag, pose });
    }
    while (waiting[0] && waiting[0].at <= clock) {
      const { pose } = waiting.shift()!;
      const seen = lost(count++) ? null : pose;
      for (const e of motion.update(seen, pose.timestampMs).events) r.move(e);
    }
    if (r.getView().phase === 'ready' && motion.getState().hint === 'ok') r.requestStart();
    r.tick(motion.getState(), 16);
    if (hud.sideKnown) handsShown.add(hud.side);
  }
  stop();
  return r;
}

describe('Six Ball Challenge', () => {
  // One test for each hand: a whole over is played in each, which is slow on a busy computer.
  it.each(['right', 'left'] as const)(
    'is played from a side-on stance with the far shoulder hidden, %s-handed',
    async (side) => {
      const far =
        side === 'right'
          ? (['rightShoulder', 'rightHip', 'rightWrist'] as const)
          : (['leftShoulder', 'leftHip', 'leftWrist'] as const);
      const r = await playTest({ side, hide: () => far, noise: 0 }, 60, () => true);
      expect(r.getView().phase).toBe('finished');
      expect(hud.side).toBe(side);
      expect(hud.rows).toHaveLength(6);
      expect(hud.rows.map((b) => b.result.verdict)).toEqual(Array(6).fill('perfect'));
      expect(r.score).toBe(hud.runs);
      expect(hud.record).toContain(`${side} (stance)`);
      expect(hud.rows[0]!.said.rate).toBeGreaterThan(17);
    },
  );

  it('hits the ball where the player swung, as a real camera sees it: left, right or straight', async () => {
    const strokes = { leg: 'pull', straight: 'drive', off: 'cut' } as const;
    for (const s of seenSwings)
      if (/^(sideLeg|sideStraight|sideCut|faceLeft|faceStraight|faceRight)$/.test(s.swing)) {
        Object.assign(settings, { hand: s.side, delay: 90 });
        await playTest({ side: s.side }, 60, () => true, 110, 50, undefined, s);
        const played = hud.rows.map((b) => b.result.stroke);
        const what = `${s.swing} ${s.side} ${s.camera}: ${played.join(' ')}\n${hud.record}`;
        const right = played.filter((p) => p === strokes[s.to as keyof typeof strokes]).length;
        expect(right, what).toBeGreaterThanOrEqual(5);
        expect(hud.rows.filter((b) => b.result.runs > 0).length, what).toBeGreaterThanOrEqual(5);
      }
  }, 60_000);

  it('counts the swings of a phone in a dark room: 7 noisy readings a second, some lost', async () => {
    for (const side of ['right', 'left'] as const) {
      await playTest(
        { side, noise: 1.5 },
        60,
        () => true,
        150,
        143,
        (n) => n % 9 === 4,
      );
      expect(hud.rows).toHaveLength(6);
      const hits = hud.rows.filter((b) => b.result.verdict !== 'missed');
      expect(hits.length, hud.record).toBeGreaterThanOrEqual(5);
      expect(hud.rows[0]!.said.rate).toBeLessThan(9);
      expect([...handsShown]).toEqual([side]);
    }
  });

  it('is playable on a phone that plays alone, with two to five late readings a second', async () => {
    for (const [every, lag] of [
      [210, 250],
      [300, 300],
      [400, 350],
      [480, 450],
      [560, 600],
      [[60, 90, 520, 70, 80, 640, 110], 350],
    ] as const)
      for (const side of ['right', 'left'] as const) {
        settings.delay = 90;
        await playTest({ side, noise: 1.5 }, 80, () => true, lag, every);
        const hits = hud.rows.filter((b) => b.result.verdict !== 'missed');
        expect(hits.length, `${String(every)} ms apart\n${hud.record}`).toBeGreaterThanOrEqual(5);
      }
  }, 60_000);

  it('waits for a slow camera, but a ball nobody swings at is still missed', async () => {
    await playTest({ noise: 1.5 }, 80, () => false, 450, 480);
    expect(hud.rows.map((b) => b.result.verdict)).toEqual(Array(6).fill('missed'));
  });

  it('explains the balls nobody swung at, and a player who swings late learns the delay', async () => {
    await playTest({}, 300, (ball) => ball !== 2);
    expect(hud.rows[0]!.result.verdict).toBe('late');
    expect(hud.rows[1]).toMatchObject({ result: { verdict: 'missed' }, said: { why: 'noSwing' } });
    expect(hud.rows[5]!.result.verdict).toBe('perfect');
    // The player's habit is theirs; the camera's own delay moves only a little.
    expect(hud.delay).toBeGreaterThan(200);
    expect(settings.delay).toBeGreaterThan(95);
    expect(settings.delay).toBeLessThan(150);
    expect(hud.rows[0]!.trace!.line).toMatch(/^M/);
  });

  it('forgets how the last player bats when somebody else comes (G10)', async () => {
    settings.pace = 'fast';
    settings.hand = 'left';
    const { r, stop } = await start(true);
    const here = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    const tick = (ms: number) => {
      for (let t = 0; t < ms; t += 16) {
        clock += 16;
        r.tick(here, 16);
      }
    };
    r.setPlayer('p1');
    r.requestStart();
    tick(5000);
    // A swing 280 ms late, as the first player always does.
    const late = () => {
      while (hud.phase !== 'flight') tick(16);
      tick(1150 + 280);
      r.move({ type: 'swing', id: hud.ball, atMs: clock, side: 'left', power: 0.5 } as never);
      while (hud.phase === 'flight') tick(16);
    };
    late();
    late();
    expect(hud.delay).toBeGreaterThan(180);
    r.reset();
    r.requestStart();
    tick(5000);
    expect(hud.delay).toBeGreaterThan(180); // still the same player
    r.reset();
    r.setPlayer('p2');
    expect([settings.hand, settings.pace]).toEqual(['auto', 'slow']);
    r.requestStart();
    tick(5000);
    expect(hud.delay).toBe(90);
    stop();
  });

  it('forgets the hand and the ball when another player was chosen in the menu', async () => {
    settings.pace = 'fast';
    settings.hand = 'left';
    (await start(true)).stop();
    expect([settings.hand, settings.pace]).toEqual(['left', 'fast']);
    choosePlayer(profiles.add({ name: 'Zoom Zoom', avatar: 'rocket', age: 'adults' })!);
    (await start(true)).stop();
    expect([settings.hand, settings.pace]).toEqual(['auto', 'slow']);
    profiles.forget();
  });

  it("keeps nothing a hall's visitor chose (G10)", async () => {
    settings.pace = 'medium';
    changeExhibition({ on: true });
    const { stop } = await start(true);
    expect(settings.pace).toBe('slow');
    settings.pace = 'fast';
    settings.hand = 'left';
    stop();
    changeExhibition({ on: false });
    expect([settings.hand, settings.pace]).toEqual(['auto', 'medium']);
  });

  it('plays a cup match against a made-up team, and keeps no score of it for the day', async () => {
    const { r, stop } = await start(false);
    play.way = 'cup';
    const ok = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    const tick = () => {
      clock += 16;
      r.tick(ok, 16);
    };
    r.requestStart();
    let swung = 0;
    for (let i = 0; i < 6000 && r.getView().phase !== 'finished'; i++) {
      tick();
      // On time: the key's bat needs 110 ms to come down.
      if (hud.phase === 'flight' && swung < hud.ball) {
        for (let k = 0; k * 16 < 1900 - 110 - 32; k++) tick();
        swung = hud.ball;
        r.move({ type: 'punch', hand: 'right', direction: 'forward', sequence: i, timestampMs: 0 });
      }
    }
    expect(hud.target).toBeGreaterThan(5);
    expect(hud.won).toBe(true);
    // The round ended as soon as the target was passed.
    expect(hud.rows.length).toBeLessThan(6);
    expect(play.cup).toMatchObject({ match: 1, state: 'on' });
    expect(hud.board.best).toHaveLength(0);
    expect(reports.at(-1)).toMatchObject({ mode: 'cup', level: 'easy', ended: 'done' });
    stop();
  });

  it('practises without an end and without points, until the button', async () => {
    const { r, stop } = await start(false);
    play.way = 'practice';
    const ok = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    r.requestStart();
    for (let i = 0; i < 4500; i++) {
      clock += 16;
      r.tick(ok, 16);
    }
    expect(r.getView().phase).toBe('playing');
    expect(hud.ball).toBeGreaterThan(7);
    expect(hud.rows).toHaveLength(6);
    actions.stop();
    for (let i = 0; i < 5; i++) r.tick(ok, 16);
    expect(r.getView().phase).toBe('finished');
    expect(r.score).toBe(0);
    expect(hud.board.best).toHaveLength(0);
    expect(reports.at(-1)).toMatchObject({ mode: 'practice', ended: 'practice', score: 0 });
    stop();
  });

  it('is played with the F key, and pauses without losing a ball', async () => {
    const { r, stop, chosen } = await start(false);
    const ok = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    r.requestStart();
    let pressed = 0,
      paused = false;
    for (let i = 0; i < 6000 && r.getView().phase !== 'finished'; i++) {
      clock += 16;
      const away = hud.ball === 2 && hud.phase === 'flight' && !paused;
      if (away) {
        paused = true;
        for (let k = 0; k < 60; k++) {
          clock += 16;
          r.tick({ ...ok, hint: 'no_body' }, 16);
        }
        expect(r.getView().phase).toBe('paused');
        r.requestStart();
      }
      r.tick(ok, 16);
      if (hud.phase === 'flight' && pressed < hud.ball && i % 40 === 0) {
        pressed = hud.ball;
        r.move({ type: 'punch', hand: 'right', direction: 'forward', sequence: i, timestampMs: 0 });
      }
    }
    expect(hud.rows).toHaveLength(6);
    expect(hud.rows.every((b) => b.said.rate === null && b.trace === null)).toBe(true);
    expect(chosen).toEqual([null]);
    stop();
  });

  it('shows the score, the camera, the speed of the ball, and what came of it', async () => {
    const props = reactive({ phase: 'playing', source: 'phone', hint: 'ok', progress: 1 });
    const el = document.createElement('div');
    const app = createApp({ render: () => h(CricketHUD, { ...props }) });
    app.mount(el);
    const part = (id: string) => el.querySelector(`[data-testid="cricket-${id}"]`);
    const text = (id: string) => part(id)?.textContent?.replace(/\s+/g, ' ').trim();
    const ball = (n: number, verdict: string, off: number | null, power: number, runs: number) => {
      const result = { n, verdict, off, raw: off, power, path: '', runs, arrival: 0, delay: 0 };
      return { result, said: explain(result as BallResult, null), trace: null } as BallRow;
    };
    const rows = [ball(1, 'perfect', 20, 0.94, 6), ball(2, 'missed', null, 0, 0)];
    Object.assign(hud, { phase: 'runup', ball: 1, runs: 0, rows: [], hands: 'ok' });
    hud.pace = 'medium'; // of the round on the screen
    await nextTick();
    expect(text('score')).toContain('0 runs6 balls left');
    expect(text('sign')).toBe('Motion locked');
    expect(text('speed')).toBe('Medium ball42 km/h');
    hud.hands = 'hidden';
    await nextTick();
    expect(text('sign')).toBe('I cannot see your hands');
    Object.assign(hud, { phase: 'shot', runs: 6, rows: rows.slice(0, 1) });
    await nextTick();
    expect(text('score')).toContain('5 balls left');
    expect(text('verdict')).toMatch(/PERFECT!.*6 runs.*Early.*Late.*Power.*94%/);
    expect(text('moti')).toContain('அடேங்கப்பா!');
    expect(part('speed')).toBeNull();
    Object.assign(hud, { phase: 'past', rows });
    await nextTick();
    expect(text('verdict')).toContain('MISSED');
    expect(text('verdict')).not.toContain('Power');
    app.unmount();
  });

  it('shows what the camera sees before the start, and all six balls after it', async () => {
    const props = reactive({ phase: 'ready', source: 'webcam', hint: 'ok', progress: 1 });
    const el = document.createElement('div');
    document.body.append(el);
    let started = 0;
    const app = createApp({ render: () => h(CricketHUD, { ...props, onStart: () => started++ }) });
    app.mount(el);
    // The raised hand comes first, whatever the hands and the stance look like.
    const part = (id: string) => el.querySelector(`[data-testid="cricket-${id}"]`);
    Object.assign(hud, { hands: 'hidden', sideKnown: false, bat: 'off', ball: 1, rows: [] });
    await nextTick();
    expect(part('next')!.textContent).toBe('Hold one hand up high to start');
    expect(part('stance')).toBeNull();
    // One lost reading does not change the words.
    props.hint = 'no_body';
    await nextTick();
    expect(part('next')!.textContent).toBe('Hold one hand up high to start');
    props.hint = 'ok';
    props.phase = 'countdown';
    await nextTick();
    expect(part('stance')!.textContent!.trim()).toBe('Stand sideways, both hands together');
    hud.bat = 'seen';
    await nextTick();
    expect(part('stance')!.textContent!.trim()).toBe('Stand sideways, both hands on the bat');
    Object.assign(hud, { hands: 'ok', sideKnown: true, side: 'left' });
    await nextTick();
    expect(part('stance')!.textContent!.trim()).toBe('Batting left-handed');
    props.phase = 'ready';
    hud.bat = 'off';
    await nextTick();
    el.querySelector<HTMLElement>('[data-testid="cricket-hand"]')!.click();
    expect(settings.hand).toBe('right');
    el.querySelector<HTMLElement>('[data-testid="cricket-start"]')!.click();
    expect(started).toBe(1);
    app.unmount();
    await playTest({}, 60, (ball) => ball < 5);
    const after = createApp({ render: () => h(CricketHUD, { ...props, phase: 'finished' }) });
    after.mount(el);
    await nextTick();
    // The score for the player and the queue; the swings only when somebody asks for them.
    const text = el.querySelector('[data-testid="cricket-results"]')!.textContent!;
    expect(text).toContain('Player 1');
    expect(text).toContain('24');
    expect(text).toContain('Top scores today');
    expect(el.querySelectorAll('.balls li')).toHaveLength(0);
    el.querySelector<HTMLElement>('[data-testid="cricket-open-details"]')!.click();
    await nextTick();
    const details = el.querySelector('[data-testid="cricket-details"]')!.textContent!;
    expect(details).toContain('I saw no swing');
    expect(el.querySelectorAll('.balls li')).toHaveLength(6);
    after.unmount();
  });

  it('claps the bowler in, cheers a six and keeps the best scores of the day', async () => {
    await playTest({}, 60, () => true);
    expect(played.filter((p) => p === 'clap')).toHaveLength(36);
    expect(played).toContain('willow');
    expect(played).toContain('roar');
    expect(hud.board.best).toHaveLength(1);
    expect(hud.placed).toMatchObject({ entry: { n: 1, runs: hud.runs }, rank: 1, top: false });
    // The next player, on the same day.
    await playTest({}, 60, (ball) => ball < 3);
    expect(hud.placed).toMatchObject({ entry: { n: 2 }, rank: 2, top: false });
    expect(hud.board.next).toBe(3);
  });

  it('shows itself while nobody plays, and makes room as soon as somebody is ready', async () => {
    const { r, stop } = await start(true);
    const here = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    const run = (ms: number, body: typeof NO_BODY) => {
      for (let t = 0; t < ms; t += 16) {
        clock += 16;
        r.tick(body, 16);
      }
    };
    // People who only walk past never stop the show from starting.
    run(6000, NO_BODY);
    run(200, here);
    run(6000, { ...NO_BODY, hint: 'stand_still' });
    expect(hud.show).toBe(true);
    run(20_000, NO_BODY);
    expect(played).toEqual([]); // the show is silent
    const el = document.createElement('div');
    const props = { phase: 'ready', source: 'phone', hint: 'no_body', progress: 0 };
    const app = createApp({ render: () => h(CricketHUD, props) });
    app.mount(el);
    expect(el.textContent).toContain('JUST SWING');
    expect(el.querySelector('[data-testid="cricket-title"]')).toBeNull();
    run(500, here);
    expect(hud.show).toBe(false);
    await nextTick();
    expect(el.querySelector('[data-testid="cricket-title"]')).not.toBeNull();
    app.unmount();
    stop();
  });

  it('gives up a round the player walked away from, without a score on the board', async () => {
    const { r, stop } = await start(true);
    const here = { ...NO_BODY, hint: 'ok' as const, readyProgress: 1 };
    r.requestStart();
    const run = (ms: number, body: typeof NO_BODY) => {
      for (let t = 0; t < ms; t += 16) {
        clock += 16;
        r.tick(body, 16);
      }
    };
    run(6000, here);
    expect(r.getView().phase).toBe('playing');
    run(5000, NO_BODY);
    expect(r.getView().phase).toBe('paused');
    run(7000, NO_BODY);
    expect(r.getView().phase).toBe('finished');
    expect(hud.results).toBe(false);
    expect(hud.board.best).toHaveLength(0);
    stop();
  });
});
