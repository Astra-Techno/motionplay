import { describe, expect, it } from 'vitest';
import contract from '../../website/contracts/progress.json';
import {
  clean,
  fitsServer,
  isEmpty,
  join,
  sameDoc,
  total,
  type Doc,
} from '../../packages/game-kit/src/account/progress/document';

/** Small seeded generator, so that a failure can be repeated. */
function chance(seed: number): (n: number) => number {
  let a = seed;
  return (n) => {
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((a / 0x80000000) * n);
  };
}
const NAMES = ['score', 'combo', 'rally', '7', 'Zebra'];
const WORDS = ['rex', 'bolt', 'ace', 'Bolt', '10', '9'];
const PLACES = ['tv', 'phone', 'tablet'];
const TIMES = [
  '2027-01-02T10:00:00Z',
  '2027-01-02T10:00:00.5Z',
  '2027-01-02T10:00:00.50Z',
  '2026-12-31T23:59:59Z',
];
const CHOICES = ['man', 'woman', true, false, 0, 1, 2.5, 'ஆம்', '😀'];

function anyDoc(pick: (n: number) => number): Doc {
  const some = <T>(list: readonly T[]): T[] => list.filter(() => pick(2) === 0);
  const of = <T>(make: () => T): Record<string, T> =>
    Object.fromEntries(some(NAMES).map((n) => [n, make()]));
  return {
    best: of(() => pick(50)),
    low: of(() => pick(50) / 2),
    set: of(() => some(WORDS)),
    count: of(() => Object.fromEntries(some(PLACES).map((p) => [p, pick(300)]))),
    prefs: of(() => ({ v: CHOICES[pick(CHOICES.length)]!, at: TIMES[pick(TIMES.length)]! })),
  };
}

describe('progress documents', () => {
  for (const c of contract.cases)
    it(c.what, () => {
      const [a, b] = [c.a, c.b] as unknown as [Doc, Doc];
      expect(join(a, b)).toEqual(c.joined);
      expect(join(b, a)).toEqual(c.joined);
      expect(join(join(a, b), b)).toEqual(c.joined);
    });

  it('gives the same in any order, any grouping and any number of times', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const pick = chance(seed);
      const docs = [anyDoc(pick), anyDoc(pick), anyDoc(pick), anyDoc(pick)];
      const once = docs.reduce(join, {});
      for (let turn = 0; turn < 6; turn++) {
        const mixed = [...docs, docs[pick(4)]!, docs[pick(4)]!]
          .map((d) => [pick(1000), d] as const)
          .sort((x, y) => x[0] - y[0])
          .map(([, d]) => d);
        const at = 1 + pick(mixed.length - 1);
        const left = mixed.slice(0, at).reduce(join, {});
        const right = mixed.slice(at).reduce(join, {});
        expect(JSON.stringify(join(right, left)), `seed ${seed}`).toBe(JSON.stringify(once));
      }
    }
  });

  it('keeps to the limits whatever came first', () => {
    const many = (from: number): Doc => ({
      best: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`n${100 + from + i}`, i])),
      set: { all: Array.from({ length: 200 }, (_, i) => `w${1000 + from + i}`) },
    });
    const [a, b] = [many(0), many(30)];
    expect(join(a, b)).toEqual(join(b, a));
    expect(Object.keys(join(a, b).best!)).toHaveLength(60);
    expect(join(a, b).set!['all']).toHaveLength(200);
  });

  it('takes only what fits out of something broken', () => {
    expect(clean(null)).toEqual({});
    expect(clean([1])).toEqual({});
    expect(
      clean({
        best: { score: 5, bad: 'x', 'no\nname': 1, huge: 1e13 },
        set: { beaten: ['rex', 7, ''] },
        count: { xp: { tv: 5, phone: -1, other: 'x' }, none: 4 },
        prefs: {
          a: { v: 'x', at: 'yesterday' },
          b: { v: {}, at: TIMES[0] },
          c: { v: 1, at: TIMES[0] },
        },
        more: { x: 1 },
      }),
    ).toEqual({
      best: { score: 5 },
      set: { beaten: ['rex'] },
      count: { xp: { tv: 5 } },
      prefs: { c: { v: 1, at: TIMES[0] } },
    });
  });

  it('adds up, compares and measures', () => {
    const d: Doc = { count: { xp: { tv: 300, phone: 20 } } };
    expect(total(d, 'xp')).toBe(320);
    expect(total(d, 'wins')).toBe(0);
    expect(sameDoc({ set: { a: ['x', 'y'] } }, { set: { a: ['y', 'x', 'x'] } })).toBe(true);
    expect(isEmpty(join({}, {}))).toBe(true);
    expect(fitsServer(d)).toBe(true);
    expect(fitsServer({ prefs: { a: { v: 'ஆ'.repeat(9000), at: TIMES[0]! } } })).toBe(false);
  });
});
