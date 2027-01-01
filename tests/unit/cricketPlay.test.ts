// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import { defaultStyle } from '../../packages/game-kit/src/player/style';
import { Over, ballsInTest, flightMs, type Pace } from '../../apps/web/src/games/cricket/over';
import {
  afterMatch,
  chaseTarget,
  freshPlay,
  levelOf,
  listOf,
  lists,
  matches,
  newCup,
  nextPace,
  play,
} from '../../apps/web/src/games/cricket/play';
import { fill, words } from '../../apps/web/src/games/cricket/words';

describe('the cup and the chase', () => {
  it('ask for more in every match, and never for more than six balls can give', () => {
    for (const pace of ['slow', 'medium', 'fast'] as const)
      for (let seed = 1; seed < 40; seed++) {
        const random = seededRandom(seed);
        const { totals } = newCup(pace, random);
        expect(totals).toHaveLength(matches);
        expect(totals[1]!).toBeGreaterThan(totals[0]!);
        expect(totals[2]!).toBeGreaterThan(totals[1]!);
        for (const t of [...totals, chaseTarget(pace, random)]) {
          expect(t).toBeGreaterThanOrEqual(6);
          expect(t).toBeLessThan(ballsInTest * 6 - 6);
        }
      }
  });
  it('a match is won with more runs, not with as many, and three of them win the cup', () => {
    let cup = newCup('slow', seededRandom(3));
    expect(afterMatch(cup, cup.totals[0]!).state).toBe('out');
    for (const total of cup.totals) cup = afterMatch(cup, total + 1);
    expect(cup.state).toBe('won');
    expect(afterMatch(cup, 0)).toBe(cup);
  });
});

/** One ball with a swing that is `off` ms from the right moment. */
function ball(off: number, power: number, assist: boolean, pace: Pace = 'slow') {
  const o = new Over({ pace, delay: 0, assist });
  while (o.phase !== 'flight') o.advance(10);
  while (o.clock < o.arrival + off) o.advance(10);
  o.swing({ at: o.arrival + off, side: 'right', path: '', power: () => power });
  while (!o.results.length) o.advance(10);
  return o.results[0]!;
}
describe('help with the bat', () => {
  it('turns a near miss into a hit and a soft touch into runs, and leaves a wild swing alone', () => {
    expect(ball(180, 0.05, false).verdict).toBe('late');
    expect(ball(180, 0.05, true)).toMatchObject({ verdict: 'perfect', runs: 4 });
    expect(ball(360, 0.5, false).verdict).toBe('missed');
    expect(ball(360, 0.5, true).runs).toBeGreaterThan(0);
    expect(ball(700, 0.9, true).verdict).toBe('missed');
  });
});

describe('a ball that follows the player', () => {
  const four = { runs: 4 },
    none = { runs: 0 };
  it('gets faster after two good ones and slower after a miss, within its limits', () => {
    expect(nextPace('slow', [four])).toBe('slow');
    expect(nextPace('slow', [four, four])).toBe('medium');
    expect(nextPace('fast', [four, four])).toBe('fast');
    expect(nextPace('medium', [four, none])).toBe('slow');
    expect(nextPace('slow', [none])).toBe('slow');
    expect(nextPace('medium', [none, { runs: 1 }])).toBe('medium');
    expect(flightMs.fast).toBeLessThan(flightMs.medium);
  });
});

describe('what somebody asked for in all games', () => {
  it('becomes a ball speed and help, and a list of its own', () => {
    Object.assign(play, { way: 'cup', assist: false });
    expect(freshPlay({ ...defaultStyle })).toBeNull();
    expect(play).toMatchObject({ way: 'six', assist: false, follows: false, cup: null });
    expect(freshPlay({ ...defaultStyle, level: 'advanced' })).toBe('fast');
    expect(freshPlay({ ...defaultStyle, level: 'advanced', slower: true })).toBe('slow');
    freshPlay({ ...defaultStyle, level: 'adaptive', longerWindows: true });
    expect(play).toMatchObject({ assist: true, follows: true });
    freshPlay({ ...defaultStyle, biggerTargets: true });
    expect(play).toMatchObject({ assist: true, follows: false });
    expect(new Set(lists).size).toBe(8);
    expect(listOf('slow', false, false)).toBe('slow');
    expect([levelOf('fast', false), levelOf('fast', true)]).toEqual(['advanced', 'adaptive']);
  });
});

it('the new words are there in both languages, with the same gaps', () => {
  const gaps = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, { en, ta }] of Object.entries(words)) {
    expect(gaps(ta), key).toEqual(gaps(en));
    expect(ta, key).toMatch(/[\u0b80-\u0bff]/);
  }
  expect(fill(words.need.en, { n: 3 })).toBe('3 more to win');
});
