import { describe, expect, it } from 'vitest';
import { stillToday } from '../../packages/game-kit/src/store/today';
import { boardKey, loadBoard } from '../../apps/web/src/games/cricket/board';

const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
describe("when today's list is over (G14)", () => {
  it('goes past midnight at home and ends 12 hours after the last round', () => {
    expect(stillToday(at(1, 23), at(2, 1))).toBe(true);
    expect(stillToday(at(1, 23), at(2, 12))).toBe(false);
  });
  it("is the calendar day in a hall, as in the organiser's numbers", () => {
    expect(stillToday(at(1, 23), at(2, 1), true)).toBe(false);
    expect(stillToday(at(1, 8), at(1, 22), true)).toBe(true);
  });
  it('is the rule of the cricket board too', () => {
    const kept = JSON.stringify({
      next: 3,
      best: [{ n: 1, runs: 9, sixes: 1, at: 1, list: 'slow' }],
      at: at(1, 23),
    });
    const store = {
      getItem: (k: string) => (k === boardKey ? kept : null),
      setItem: () => undefined,
    };
    expect(loadBoard(store, at(2, 1)).best).toHaveLength(1);
    expect(loadBoard(store, at(2, 1), true).best).toHaveLength(0);
  });
});
