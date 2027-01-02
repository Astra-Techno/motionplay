import { beforeEach, describe, expect, it } from 'vitest';
import { createStudioClock, STUDIO_CLOCK_KEY } from '../../packages/game-kit/src/venue/playClock';
import {
  StudioPlay,
  studioTimes,
  type StudioAction,
  type StudioInput,
} from '../../packages/game-kit/src/venue/studioPlay';
import type { DeskEventBody, StudioSession } from '../../packages/game-kit/src/venue/types';

const MIN = 60_000;
const session = (over: Partial<StudioSession> = {}): StudioSession => ({
  id: 's1',
  station: 'x',
  alias: 'Anu',
  packageId: 'm10',
  packageName: '10 minutes',
  budgetMs: 10 * MIN,
  playedMs: 0,
  state: 'running',
  demo: false,
  createdAt: 0,
  startedAt: 1,
  endedAt: null,
  endReason: null,
  games: [],
  rounds: 0,
  interruptions: 0,
  greeting: '',
  visitCode: null,
  ...over,
});
const playing: StudioInput = {
  phase: 'playing',
  seen: true,
  noCamera: false,
  menuOpen: false,
  mayEnd: false,
};

/** One device: its storage and its own clock stay when the app starts anew. */
function station() {
  const data = new Map<string, string>();
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
  let now = 1_000_000;
  const told: DeskEventBody[] = [];
  let play!: StudioPlay;
  const open = (): StudioPlay => {
    const clock = createStudioClock(store, () => now);
    play = new StudioPlay(clock, (e) => void told.push(e));
    return play;
  };
  open();
  return {
    data,
    told,
    open,
    get play() {
      return play;
    },
    sync: (s: StudioSession | null, stopped = false) => play.sync({ session: s, stopped }),
    wait: (ms: number) => void (now += ms),
    /** In steps of 250 ms; the page feeds the clock with what was really played. */
    run(input: Partial<StudioInput>, seconds: number): StudioAction[] {
      const out: StudioAction[] = [];
      const i = { ...playing, ...input };
      for (let t = 0; t < seconds * 1000; t += 250) {
        now += 250;
        play.played(250, i.phase === 'playing' && i.seen && !i.noCamera && !i.menuOpen);
        const a = play.update(i, 250);
        if (a !== 'none') out.push(a);
      }
      return out;
    },
    kinds: () => told.map((e) => ('why' in e && e.why ? `${e.kind}:${e.why}` : e.kind)),
  };
}
type Station = ReturnType<typeof station>;
const begin = (d: Station, over: Partial<StudioSession> = {}): void => {
  expect(d.sync(session(over))).toBe('begins');
  d.play.welcomed(false);
  expect(d.play.stage).toBe('play');
};

describe('a paid session on the players’ side', () => {
  let d: Station;
  beforeEach(() => void (d = station()));

  it('welcomes, lets them choose, and takes time only for play', () => {
    expect(d.sync(session())).toBe('begins');
    expect(d.play.stage).toBe('welcome');
    d.run({ phase: 'ready' }, studioTimes.welcomeMs / 1000 + 1);
    expect(d.play.stage).toBe('choose');
    d.run({ phase: 'ready' }, 120);
    expect(d.play.closed).toBe(true);
    d.play.chosen();
    d.run({ phase: 'ready' }, 30);
    d.run({ phase: 'countdown' }, 3);
    d.run({}, 60);
    d.run({ phase: 'finished' }, 5);
    d.run({ menuOpen: true, phase: 'paused' }, 60);
    d.run({ noCamera: true }, 60);
    d.run({ seen: false }, 60);
    d.run({ phase: 'paused', seen: false }, 60);
    expect(d.play.playedMs).toBe(60_000);
    expect(d.play.remainingMs).toBe(9 * MIN);
  });

  it('tells the desk why the time stands still, and counts the real interruptions', () => {
    begin(d);
    d.run({}, 12);
    d.told.length = 0;
    d.run({ phase: 'paused', seen: false }, 20);
    d.run({}, 5);
    d.run({ noCamera: true, phase: 'paused' }, 10);
    d.run({}, 5);
    d.run({ phase: 'paused', menuOpen: true }, 10);
    d.run({}, 2);
    expect(d.kinds()).toEqual([
      'session_progress',
      'session_paused:player_lost',
      'interruption',
      'session_resumed:player_lost',
      'session_progress',
      'session_paused:camera',
      'interruption',
      'session_resumed:camera',
      'session_progress',
      'session_paused:menu',
      'session_resumed:menu',
    ]);
    const lost = d.told.filter((e) => e.kind === 'interruption');
    expect(lost.map((e) => [e.what, Math.round(e.ms / 1000)])).toEqual([
      ['player_lost', 20],
      ['camera', 10],
    ]);
  });

  it('a step out of the picture for a second is nothing', () => {
    begin(d);
    d.run({}, 5);
    d.told.length = 0;
    d.run({ seen: false }, 1);
    d.run({}, 1);
    expect(d.kinds()).toEqual(['session_progress']);
  });

  it('a power cut, however long, takes two seconds at most and gives none', () => {
    begin(d);
    d.run({}, 90);
    // Cut off in the middle: nothing could be said goodbye to. Back after a night.
    d.wait(9 * 3600_000);
    d.told.length = 0;
    d.open();
    // The desk's own record is older than what this page wrote down.
    expect(d.sync(session({ playedMs: 81_000 }))).toBe('goes_on');
    expect(d.play.stage).toBe('play');
    expect(d.play.playedMs).toBeGreaterThanOrEqual(88_000);
    expect(d.play.playedMs).toBeLessThanOrEqual(90_000);
    expect(d.told).toMatchObject([
      { kind: 'session_progress', playedMs: d.play.playedMs },
      { kind: 'interruption', what: 'app_restarted' },
    ]);
  });

  it('a device that lost its own note goes on from the record of the desk', () => {
    begin(d);
    d.run({}, 90);
    d.data.delete(STUDIO_CLOCK_KEY);
    d.open();
    expect(d.sync(session({ playedMs: 80_000 }))).toBe('goes_on');
    expect(d.play.remainingMs).toBe(10 * MIN - 80_000);
  });

  it('never cuts a round that ends by itself, then shows the result, then thanks', () => {
    begin(d, { budgetMs: MIN });
    expect(d.run({}, 60 + 150)).toEqual([]);
    expect(d.play.closing).toBe(true);
    expect(d.play.stage).toBe('play');
    d.run({ phase: 'finished' }, 5);
    expect(d.play.stage).toBe('play'); // they are still reading it
    expect(d.run({ phase: 'finished' }, 3)).toEqual(['goodbye']);
    expect(d.play.stage).toBe('done');
    d.told.length = 0;
    expect(d.run({ phase: 'finished' }, 41)).toEqual(['next_visitor']);
    // Played over the end: a present, and never on the record.
    expect(d.told).toEqual([
      { kind: 'session_ended', sessionId: 's1', why: 'time_up', playedMs: MIN },
    ]);
    expect(d.play.stage).toBe('idle');
  });

  it('ends a round without an end after the extra time, and only at a calm moment', () => {
    begin(d, { budgetMs: MIN });
    d.run({}, 60);
    expect(d.run({ mayEnd: true }, studioTimes.graceMs / 1000 - 1)).toEqual([]);
    expect(d.run({ mayEnd: false }, 30)).toEqual([]); // in the middle of a jump
    expect(d.run({ mayEnd: true }, 0.25)).toEqual(['end_round']);
  });

  it('a round nobody comes back to after the end is closed', () => {
    begin(d, { budgetMs: MIN });
    d.run({}, 61);
    expect(d.run({ phase: 'paused', seen: false }, 19)).toEqual([]);
    expect(d.run({ phase: 'paused', seen: false }, 1.25)).toContain('end_round');
  });

  it('more time goes on at once: in the last round, on the thank-you, and after it', () => {
    begin(d, { budgetMs: MIN });
    d.run({}, 90);
    expect(d.sync(session({ budgetMs: 3 * MIN }))).toBe('more_time');
    expect(d.play.remainingMs).toBe(2 * MIN); // the half minute over the end was a present
    d.run({}, 121);
    d.run({ phase: 'finished' }, 8);
    expect(d.play.stage).toBe('done');
    expect(d.sync(session({ budgetMs: 4 * MIN }))).toBe('more_time');
    expect(d.play.stage).toBe('play');
    expect(d.play.remainingMs).toBe(MIN);
    d.run({}, 61);
    d.run({ phase: 'finished' }, 8);
    d.run({ phase: 'finished' }, 41);
    expect(d.play.stage).toBe('idle');
    // The desk still names it for a moment, until the end is written down: nothing begins again.
    expect(d.sync(session({ budgetMs: 4 * MIN, playedMs: 4 * MIN }))).toBe('none');
    expect(d.sync(null)).toBe('none');
    expect(d.sync(session({ budgetMs: 9 * MIN, playedMs: 4 * MIN }))).toBe('goes_on');
    expect(d.play.stage).toBe('play');
    expect(d.play.remainingMs).toBe(5 * MIN);
  });

  it('an emergency stops the time and the screens, and goes on with the same time', () => {
    begin(d);
    d.run({}, 30);
    d.sync(session({ state: 'paused' }), true);
    d.told.length = 0;
    expect(d.run({ mayEnd: true }, 600)).toEqual([]);
    expect(d.play.playedMs).toBe(30_000);
    expect(d.play.closed).toBe(true);
    expect(d.told).toEqual([]); // the desk wrote it down itself
    d.sync(session());
    d.run({}, 10);
    expect(d.play.playedMs).toBe(40_000);
  });

  it('ended at the desk: thanks for who played, and the next one takes over at once', () => {
    begin(d);
    d.run({}, 30);
    expect(d.sync(null)).toBe('over');
    expect(d.play.stage).toBe('done');
    d.told.length = 0;
    expect(d.sync(session({ id: 's2', alias: 'Ravi' }))).toBe('begins');
    expect(d.play.current?.alias).toBe('Ravi');
    expect(d.play.remainingMs).toBe(10 * MIN);
    expect(d.told.filter((e) => e.kind === 'session_ended')).toEqual([]);
    // Nobody played: no thank-you for an empty room.
    expect(d.sync(null)).toBe('over');
    expect(d.play.stage).toBe('idle');
  });

  it('a result nobody answers opens the choice of games; the last result does not', () => {
    begin(d, { budgetMs: 2 * MIN });
    d.run({}, 30);
    d.run({ phase: 'finished' }, studioTimes.chooseMs / 1000 + 0.25);
    expect(d.play.stage).toBe('choose');
    d.play.chosen();
    d.run({}, 95);
    d.play.choose();
    expect(d.play.stage).toBe('play'); // nothing new begins now
  });

  it('writes down how long was played now and then, not every frame', () => {
    begin(d);
    d.told.length = 0;
    d.run({}, 35);
    expect(d.kinds()).toEqual(['session_progress', 'session_progress', 'session_progress']);
  });
});
