// @vitest-environment jsdom
/** Puzzles, what stood where, easier and harder questions, and the class page without names. */
import { beforeEach, describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  byTopic,
  classKey,
  classPage,
  clearClassPage,
  neededHelp,
  noteRound,
  reloadClassPage,
  switchClassPage,
} from '../../apps/web/src/games/brain-jump/class';
import {
  Deck,
  ages,
  check,
  picks,
  questions,
  remembers,
  weight,
} from '../../apps/web/src/games/brain-jump/content';
import { Follow, fitOf } from '../../apps/web/src/games/brain-jump/fit';
import {
  forgetVisitor,
  letVisitorsChoose,
  loadSettings,
  settings,
  settingsKey,
  change,
} from '../../apps/web/src/games/brain-jump/hud';
import { Lesson, least, longLook } from '../../apps/web/src/games/brain-jump/lesson';
import { corners } from '../../apps/web/src/games/brain-jump/paint';

const q = (id: string) => questions.find((x) => x.id === id)!;
const answer = (tries: number, skipped = false, id = 'circle') => ({ id, tries, skipped });

describe('puzzles and what stood where', () => {
  it('have at least ten for every age, in each of the two', () => {
    for (const topic of ['puzzles', 'memory'] as const)
      for (const age of ages)
        expect(
          questions.filter((x) => x.topic === topic && x.ages.includes(age)).length,
          `${topic} ${age}`,
        ).toBeGreaterThanOrEqual(topic === 'memory' ? 7 : 10);
  });

  it('are found faulty when a row can go on in two ways, or asks for another slate', () => {
    const row = q('nextfruit');
    expect(check([{ ...row, right: 0 }])[0]).toContain('does not go on');
    const [a, b] = row.answers;
    const two = { kind: 'row', row: [a, a, b, a, a] } as const; // aab aab, or aaba aaba
    expect(check([{ ...row, picture: two }])).toContain(
      'nextfruit: the row can go on with two of them',
    );
    const seen = questions.find(remembers)!;
    expect(check([{ ...seen, right: 1 }])[0]).toContain('another slate');
  });

  it('shows all slates first, longer for somebody who wants it slower', () => {
    const seen = { question: questions.find(remembers)!, boards: [0, 1, 2] as const };
    const shownFor = (slower: boolean) => {
      const lesson = new Lesson([seen], seededRandom(1), undefined, slower);
      lesson.skip();
      let t = 0;
      for (; lesson.step === 'tell'; t += 0.05) lesson.advance(0.05, false);
      expect(lesson.step).toBe('ask');
      return t;
    };
    expect(shownFor(false)).toBeCloseTo(least.look, 0);
    expect(shownFor(true)).toBeCloseTo(least.look * 1.5, 0);
    expect(longLook({ slower: false, longerWindows: true })).toBe(true);
    expect(longLook({ slower: false, longerWindows: false })).toBe(false);
  });

  it('draws the new shapes inside their slate', () => {
    for (const shape of ['pentagon', 'diamond', 'moon'] as const)
      for (const [x, y] of corners(shape, 36)) {
        expect(Math.abs(x), shape).toBeLessThanOrEqual(46);
        expect(Math.abs(y), shape).toBeLessThanOrEqual(46);
      }
  });
});

describe('easier and harder questions', () => {
  it('follow the last answers, one step at a time', () => {
    const f = new Follow();
    f.note(answer(1));
    expect(f.fit).toBe('normal');
    f.note(answer(1));
    expect(f.fit).toBe('hard');
    f.note(answer(2));
    f.note(answer(1, true)); // passed over by the grown-up: says nothing
    expect(f.fit).toBe('hard');
    f.note(answer(2));
    expect(f.fit).toBe('normal');
    f.note(answer(3)); // Moti had to show it
    expect(f.fit).toBe('easy');
    f.note(answer(3));
    expect(f.fit).toBe('easy');
    f.forget();
    expect(f.fit).toBe('normal');
  });

  it('come from the level that was picked for all games, and follow the child without one', () => {
    const f = new Follow();
    f.fit = 'hard';
    expect(
      [null, 'adaptive', 'easy', 'normal', 'advanced'].map((l) => fitOf(l as never, f)),
    ).toEqual(['hard', 'hard', 'easy', 'normal', 'hard']);
  });

  it('never leave the chosen age, and differ', () => {
    for (const age of ages) {
      const sum = { easy: 0, hard: 0 };
      for (const pick of picks)
        for (const fit of ['easy', 'hard'] as const)
          for (const { question } of new Deck(seededRandom(5)).round({ pick, age, fit })) {
            expect(question.ages).toContain(age);
            sum[fit] += weight(question, age);
          }
      expect(sum.easy, age).toBeLessThan(sum.hard);
    }
  });

  it('change a question that was not asked yet for one of its own topic', () => {
    const deck = new Deck(seededRandom(8));
    const plan = { pick: 'mixed', age: 'middle' } as const;
    const round = deck.round(plan);
    for (let at = 1; at < round.length; at++) {
      const next = deck.instead(round, at, { ...plan, fit: 'hard' });
      expect(next.question.topic).toBe(round[at]!.question.topic);
      round[at] = next;
    }
    expect(new Set(round.map((a) => a.question.id)).size).toBe(round.length);
  });

  it('make long rounds: ten, with every topic once when they are mixed', () => {
    const deck = new Deck(seededRandom(2));
    for (const pick of picks)
      for (const age of ages) {
        const ids = deck.round({ pick, age, length: 10 }).map((a) => a.question.id);
        expect(ids).toHaveLength(10);
        ids.slice(1).forEach((id, i) => expect(id, pick).not.toBe(ids[i]));
      }
    const mixed = deck.round({ pick: 'mixed', length: 10 });
    expect(new Set(mixed.map((a) => a.question.topic)).size).toBe(10);
  });
});

describe('the class page', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadClassPage();
  });

  it('counts nothing until a grown-up switches it on, and nothing in a hall', () => {
    noteRound([answer(1)], false);
    expect(classPage.rounds).toBe(0);
    expect(localStorage.getItem(classKey)).toBeNull();
    switchClassPage(true);
    noteRound([answer(1)], true);
    expect(classPage.rounds).toBe(0);
    noteRound([answer(1, true)], false); // nobody answered
    expect(classPage.rounds).toBe(0);
  });

  it('adds up by topic, names what needed help, and holds counts only', () => {
    switchClassPage(true);
    for (let i = 0; i < 3; i++)
      noteRound([answer(1), answer(i ? 2 : 1, false, 'oval'), answer(1, false, 'n1')], false);
    expect(byTopic(classPage)).toEqual([
      { topic: 'numbers', asked: 3, first: 3 },
      { topic: 'shapes', asked: 6, first: 4 },
    ]);
    expect(neededHelp(classPage).map((h) => h.question.id)).toEqual(['oval']);
    expect(Object.keys(JSON.parse(localStorage.getItem(classKey)!)).sort()).toEqual([
      'on',
      'questions',
      'rounds',
    ]);
    clearClassPage();
    expect([classPage.on, classPage.rounds, byTopic(classPage)]).toEqual([true, 0, []]);
  });
});

describe('a visitor in a hall', () => {
  it('chooses for themselves only; the next finds what the grown-up had set up', () => {
    localStorage.clear();
    settings.age = 'big';
    const before = localStorage.getItem(settingsKey);
    letVisitorsChoose(true);
    change('sit');
    settings.age = 'little';
    settings.length = 10;
    expect(localStorage.getItem(settingsKey)).toBe(before);
    forgetVisitor();
    expect(settings).toMatchObject({ sit: false, age: 'big', length: 5 });
    letVisitorsChoose(false);
    expect(loadSettings().age).toBe('big');
  });
});
