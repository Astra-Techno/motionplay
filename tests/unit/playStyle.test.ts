// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_BODY, GameRuntime } from '../../packages/game-kit/src/game/runtime';
import {
  lastRoundReport,
  noteReport,
  onRoundReport,
  type RoundReport,
} from '../../packages/game-kit/src/game/report';
import { createPlayStyle, defaultStyle, STYLE_KEY } from '../../packages/game-kit/src/player/style';

const memory = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
afterEach(() => localStorage.clear());

describe('play style', () => {
  it('is remembered at home, and a damaged field alone goes back to its start', () => {
    const store = memory();
    const home = createPlayStyle(() => false, store);
    expect(home.state).toEqual(defaultStyle);
    home.change({ level: 'easy', noJump: true });
    expect(createPlayStyle(() => false, store).state).toMatchObject({
      level: 'easy',
      noJump: true,
    });
    store.kept.set(STYLE_KEY, JSON.stringify({ level: 'brutal', noSquat: true }));
    expect(createPlayStyle(() => false, store).state).toMatchObject({ level: null, noSquat: true });
  });
  it('belongs to one visitor in a hall: never written down, never handed to the next one', () => {
    const store = memory();
    let hall = false;
    const style = createPlayStyle(() => hall, store);
    style.change({ level: 'advanced' });
    hall = true;
    style.fresh();
    expect(style.state.level).toBeNull();
    style.change({ level: 'easy', seated: true });
    expect(store.kept.get(STYLE_KEY)).toContain('advanced');
    style.fresh();
    expect(style.state).toEqual(defaultStyle);
    hall = false;
    style.fresh();
    expect(style.state.level).toBe('advanced');
  });
});

const OK = { ...NO_BODY, hint: 'ok' as const };
function playing(onReport: (r: Omit<RoundReport, 'game'>) => void) {
  const r = new GameRuntime({}, { onReport });
  r.requestStart();
  for (let i = 0; i < 300 && r.getView().phase !== 'playing'; i++) r.tick(OK, 20);
  expect(r.getView().phase).toBe('playing');
  return r;
}
describe('round report', () => {
  it('goes out once a round, with the time really played', () => {
    const told = vi.fn();
    const r = playing(told);
    r.onRoundEnd(() => {
      r.report({ mode: 'x', level: 'easy', ended: 'done', score: 3, stats: { hits: 2 } });
      r.report({ mode: 'x', level: 'easy', ended: 'failed', score: 9, stats: {} });
    });
    for (let i = 0; i < 50; i++) r.tick(OK, 20);
    r.finish();
    r.tick(OK, 20);
    expect(told).toHaveBeenCalledTimes(1);
    expect(told.mock.calls[0]![0]).toMatchObject({ ended: 'done', score: 3, stats: { hits: 2 } });
    expect((told.mock.calls[0]![0] as RoundReport).seconds).toBeCloseTo(1, 0);
    r.leave();
    expect(told).toHaveBeenCalledTimes(1);
  });
  it('says "left" for a round that was taken away, and nothing when nothing was played', () => {
    const told = vi.fn();
    const r = playing(told);
    for (let i = 0; i < 20; i++) r.tick(OK, 20);
    r.addScore(4);
    r.reset();
    expect(told).toHaveBeenCalledTimes(1);
    expect(told.mock.calls[0]![0]).toMatchObject({ ended: 'left', score: 4 });
    r.reset();
    expect(told).toHaveBeenCalledTimes(1);
  });
  it('reaches every listener, also after one that fails, and keeps the last one', () => {
    const report: RoundReport = {
      game: 'cricket',
      mode: '',
      level: 'normal',
      ended: 'done',
      score: 1,
      stats: {},
      seconds: 5,
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const heard = vi.fn();
    const stops = [
      onRoundReport(() => {
        throw new Error('broken');
      }),
      onRoundReport(heard),
    ];
    noteReport(report);
    expect(heard).toHaveBeenCalledWith(report);
    expect(lastRoundReport()).toEqual(report);
    stops.forEach((stop) => stop());
    noteReport(report);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
