/** Moti in the studio: seldom, never twice the same, and silent when asked to be. */
import { describe, expect, it } from 'vitest';
import {
  Chooser,
  REST,
  linesFor,
  type MotiMoment,
} from '../../apps/web/src/games/paint-your-world/moti/chooser';
import { lines, type LineKey } from '../../apps/web/src/games/paint-your-world/moti/lines';
import { chance } from '../../apps/web/src/games/paint-your-world/audio/music';
import type { PaintMode } from '../../apps/web/src/games/paint-your-world/core/types';

const moments: readonly MotiMoment[] = [
  'welcome',
  'start',
  'first',
  'both',
  'tryBoth',
  'praise',
  'colour',
  'idle',
  'lost',
  'erase',
  'circle',
  'save',
  'finish',
];
const modes: readonly PaintMode[] = ['free', 'living', 'galaxy', 'symmetry', 'celebration'];
const moods = ['friendly', 'funny', 'calm'] as const;

interface Said {
  readonly at: number;
  readonly line: LineKey;
}
/** A session: moments by the second, and how old the stroke is. */
function session(
  mood: (typeof moods)[number] | 'silent',
  seconds: number,
  tell: (t: number) => readonly MotiMoment[],
  stroke: (t: number) => number | null = () => 5,
  mode: PaintMode = 'free',
): Said[] {
  const chooser = new Chooser(chance(11));
  const said: Said[] = [];
  for (let i = 0; i < seconds * 10; i++) {
    const t = i / 10;
    if (i % 10 === 0) for (const m of tell(t)) chooser.tell(m, t);
    const line = chooser.next(t, mood, mode, stroke(t));
    if (line) said.push({ at: t, line });
  }
  return said;
}

describe('what Moti can say', () => {
  it('has words for every moment, mood and mode, and uses every line somewhere', () => {
    const used = new Set<LineKey>();
    for (const m of moments)
      for (const mode of modes)
        for (const mood of moods) {
          const list = linesFor(m, mood, mode);
          expect(list.length, `${m} ${mood} ${mode}`).toBeGreaterThan(0);
          list.forEach((k) => used.add(k));
        }
    expect(Object.keys(lines).filter((k) => !used.has(k as LineKey))).toEqual([]);
  });
  it('is short, in both languages, and promises nothing', () => {
    for (const [key, line] of Object.entries(lines)) {
      expect(line.en.length, key).toBeLessThan(90);
      expect(line.ta.length, key).toBeLessThan(110);
      expect(line.ta, key).toMatch(/[\u0B80-\u0BFF]/);
      expect(line.en, key).not.toMatch(/[—–]|stress|heal|therap|health|cure/i);
      expect(line.ta, key).not.toMatch(/[—–]/);
    }
  });
});

describe('when Moti speaks', () => {
  const always = () => moments;
  it('leaves at least fourteen seconds between two lines, whatever happens', () => {
    for (const mood of moods) {
      const said = session(mood, 900, always);
      expect(said.length).toBeGreaterThan(4);
      said
        .slice(1)
        .forEach((s, i) => expect(s.at - said[i]!.at).toBeGreaterThanOrEqual(REST - 1e-6));
    }
  });
  it('is quieter in a painting session, and quieter still when calm', () => {
    const painting = (t: number): MotiMoment[] =>
      t === 0 ? ['start'] : t === 6 ? ['first'] : t % 20 === 0 ? ['praise'] : [];
    const friendly = session('friendly', 600, painting).length;
    const calm = session('calm', 600, painting).length;
    expect(friendly).toBeLessThanOrEqual(17); // less than twice a minute
    expect(calm).toBeLessThan(friendly * 0.7);
  });
  it('says nothing at all in silent mode', () => {
    expect(session('silent', 300, always)).toEqual([]);
  });
  it('says no line twice until all of its kind were said', () => {
    const said = session('friendly', 420, () => ['praise']).map((s) => s.line);
    const kinds = linesFor('praise', 'friendly', 'free').length;
    expect(new Set(said.slice(0, kinds)).size).toBe(kinds);
    said.slice(1).forEach((l, i) => expect(l).not.toBe(said[i]));
  });
  it('waits while a stroke has only just begun', () => {
    const said = session(
      'friendly',
      300,
      () => ['praise'],
      (t) => t % 4,
    );
    expect(said.length).toBeGreaterThan(2);
    for (const s of said) expect(s.at % 4).toBeGreaterThanOrEqual(1.6 - 1e-6);
    expect(
      session(
        'friendly',
        60,
        () => ['praise'],
        () => 0.5,
      ),
    ).toEqual([]);
  });
  it('drops what is not true any more, and lets the end go first', () => {
    const c = new Chooser(chance(2));
    c.tell('lost', 0);
    c.forget('lost');
    expect(c.next(3, 'friendly', 'free', null)).toBeNull();
    c.tell('praise', 10);
    c.tell('finish', 10.1);
    const line = c.next(14, 'friendly', 'free', null);
    expect(linesFor('finish', 'friendly', 'free')).toContain(line);
    c.tell('save', 20); // too soon after it, and dropped
    expect(c.next(21, 'friendly', 'free', null)).toBeNull();
    expect(c.next(40, 'friendly', 'free', null)).toBeNull();
  });
  it('gives no hints in calm mode, and only a few in the others', () => {
    const hints = (): MotiMoment[] => ['tryBoth', 'colour'];
    expect(session('calm', 400, hints)).toEqual([]);
    expect(session('friendly', 900, hints).length).toBeLessThanOrEqual(4);
  });
  it('speaks of the mode', () => {
    const c = new Chooser(() => 0);
    c.tell('start', 0);
    expect(c.next(2, 'friendly', 'galaxy', null)).toBe('startGalaxy');
    c.reset();
  });
});
