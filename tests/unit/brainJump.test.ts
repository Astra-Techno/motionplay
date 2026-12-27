import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../packages/game-kit/src/game/runtime';
import {
  Chooser,
  HandChooser,
  tuned,
  tuning,
  type Lane,
} from '../../apps/web/src/games/brain-jump/choose';
import {
  Deck,
  ages,
  check,
  perRound,
  picks,
  questions,
  topics,
  type Question,
} from '../../apps/web/src/games/brain-jump/content';
import { drawings, piecesOf } from '../../apps/web/src/games/brain-jump/drawings';
import { Lesson, least, nudgeAfter } from '../../apps/web/src/games/brain-jump/lesson';
import { createSpeaker, readClips } from '../../apps/web/src/games/brain-jump/voice';
import { lines, linesOf, said, screen, shown } from '../../apps/web/src/games/brain-jump/words';
import { slowPhone, type Seen } from './helpers/slowPhone';

describe('the questions', () => {
  it('have three different answers, one right one and words in both languages', () => {
    expect(check(questions)).toEqual([]);
    for (const topic of topics)
      for (const age of ages)
        expect(
          questions.filter((q) => q.topic === topic && q.ages.includes(age)).length,
          `${topic} ${age}`,
        ).toBeGreaterThanOrEqual(perRound);
  });

  it('still have every one of the first 63', () => {
    const first =
      'n1 n2 n3 n4 n5 n6 n7 n8 n9 n10 mangoes flowers after5 after8 before3 between add32 add22 add43 ' +
      'circle triangle square star rectangle corners amma aamai ilai oonjal eni odam ' +
      'a b c d e f g h i j k l m n o p q r s t u v w x y z cat dog sun egg fish van';
    const ids = questions.map((q) => q.id);
    expect(first.split(' ')).toHaveLength(63);
    for (const id of first.split(' ')) expect(ids).toContain(id);
  });

  it('have twelve Tamil vowels, eighteen consonants, and the word is whole when they are put in', () => {
    const letters = (kind: string) =>
      questions
        .filter((q) => q.id.startsWith(kind))
        .map((q) => (q.answers[q.right] as { text: string }).text);
    expect(letters('vowel').join('')).toBe('அஆஇஈஉஊஎஏஐஒஓஔ');
    expect(new Set(letters('cons')).size).toBe(18);
    expect(letters('cons').sort().join(' ')).toBe(
      'க் ங் ச் ஞ் ட் ண் த் ந் ப் ம் ய் ர் ல் வ் ழ் ள் ற் ன்'.split(' ').sort().join(' '),
    );
    for (const q of questions.filter((q) => /^(vowel|cons)/.test(q.id))) {
      if (q.picture.kind !== 'word' || !('tell' in q.say)) throw new Error(q.id);
      const { before = '', rest } = q.picture;
      const word = before + (q.answers[0] as { text: string }).text + rest;
      expect(q.say.tell.ta, q.id).toContain(word);
      // Its own sign (pulli, vowel sign) must not follow: the letter would join with it.
      expect(rest, q.id).not.toMatch(/^[\u0BBE-\u0BCD\u0BD7]/);
    }
  });

  it('do their sums right', () => {
    const sums = questions.filter((q) => /^(add|take)\d+$/.test(q.id));
    expect(sums.length).toBeGreaterThan(15);
    for (const q of sums) {
      if (!('ask' in q.say)) throw new Error(q.id);
      const [, a, sign, b] = /^(\d+) ([+−]) (\d+) = \?$/.exec(q.say.ask.en)!;
      const right = sign === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
      expect((q.answers[q.right] as { text: string }).text, q.id).toBe(String(right));
      if (q.picture.kind === 'steps') expect(q.picture.steps.at(-1)).toMatch(/= \?$/);
      // Beyond ten there is nothing to count one by one.
      else if (q.picture.kind === 'count')
        expect(q.picture.groups.reduce((x, y) => x + y)).toBeLessThanOrEqual(10);
    }
  });

  it('are found faulty with a wrong colour, a wrong remainder, or red beside green', () => {
    const red = questions.find((q) => q.id === 'colourred')!;
    expect(check([{ ...red, right: 1 }])).toContain('colourred: the picture shows another colour');
    const pair = [{ colour: 'red' }, { colour: 'green' }, { colour: 'blue' }] as const;
    expect(check([{ ...red, answers: pair }])[0]).toContain('red beside green');
    const take = questions.find((q) => q.id === 'take52')!;
    expect(check([{ ...take, right: 1 }])[0]).toContain('leaves 3');
    expect(check([{ ...take, ages: [] }])[0]).toContain('for nobody');
  });

  it('have a drawing for everything they show', () => {
    for (const q of questions) {
      const shown = q.answers.flatMap((a) => ('thing' in a ? [a.thing] : []));
      if ('thing' in q.picture) shown.push(q.picture.thing);
      for (const thing of shown) expect(piecesOf(thing)?.length, thing).toBeGreaterThan(1);
    }
    for (const [name, pieces] of Object.entries(drawings))
      for (const { at } of pieces as readonly { at: unknown }[])
        if (typeof at === 'string') expect(at, name).toMatch(/^M[-\d.,\sA-Za-z]+$/);
  });

  it('are checked: a wrong picture, a double answer or a missing word is found', () => {
    const q = questions.find((x) => x.id === 'mangoes')!;
    const yes = { en: 'Yes!', ta: 'ஆமா!' };
    expect(check([{ ...q, right: 0 }])[0]).toContain('picture shows 3');
    expect(check([{ ...q, answers: [q.answers[1], q.answers[1], q.answers[2]] }])).toContain(
      `${q.id}: the same answer twice`,
    );
    expect(check([{ ...q, say: { ask: { en: 'How many?', ta: ' ' }, yes } }])[0]).toContain(
      'no words in ta',
    );
    expect(check([q, q])).toContain(`${q.id}: used twice`);
    const row = { ...questions.find((x) => x.id === 'between')!, right: 0 } as Question;
    expect(check([row])[0]).toContain('goes on with another one');
    const apple = { ...questions.find((x) => x.id === 'a')!, right: 1 } as Question;
    expect(check([apple])[0]).toContain('begins with another letter');
  });

  it('never write a Tamil word that shows the answer', () => {
    const first = questions.filter(
      (q) => q.topic === 'letters' && !/^(vowel|cons|read)/.test(q.id),
    );
    expect(first).toHaveLength(6);
    for (const q of first) {
      const right = q.answers[q.right] as { text: string };
      if (!('ask' in q.say)) throw new Error(q.id);
      const { ask } = q.say;
      expect(ask.ta).not.toContain(right.text + (q.picture as { rest: string }).rest);
      expect(ask.taSaid).toContain(right.text + (q.picture as { rest: string }).rest);
      expect(ask.en).not.toMatch(/ilai|amma|odam/);
    }
  });

  it('go from A to Z and from 1 to 10, each with a picture of its own', () => {
    const english = questions.filter((q) => q.topic === 'english' && !q.id.startsWith('gap'));
    const right = (q: Question) => (q.answers[q.right] as { text: string }).text;
    const letters = english.map(right).filter((t) => t.length === 1);
    expect(letters.join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (const q of english) {
      const { thing } = q.picture as { thing: string };
      expect(
        piecesOf(thing) !== undefined || ['ball', 'leaf', 'mango'].includes(thing),
        thing,
      ).toBe(true);
    }
    const shownFirst = questions.filter((q) => q.topic === 'numbers' && 'tell' in q.say);
    expect(shownFirst.map(right).join()).toBe('1,2,3,4,5,6,7,8,9,10');
  });

  it('never put letters or numbers side by side that small children mix up', () => {
    const alike = [
      'OQ',
      'EF',
      'MN',
      'MW',
      'NW',
      'UV',
      'VW',
      'VY',
      'IJ',
      'IL',
      'CG',
      'PR',
      'BD',
      'KX',
    ];
    for (const q of questions) {
      const text = q.answers.map((a) => ('text' in a ? a.text : ''));
      for (const pair of [...alike.map((p) => [...p]), ['1', '7']])
        expect(
          pair.every((t) => text.includes(t)),
          `${q.id}: ${text.join()}`,
        ).toBe(false);
      if (text[q.right] === '6') expect(text).not.toContain('9');
      if (text[q.right] === '9') expect(text).not.toContain('6');
    }
  });

  it('make rounds of five without a repeat, for every pick, with the boards mixed', () => {
    const deck = new Deck(seededRandom(4));
    const places = new Set<number>();
    for (let i = 0; i < 40; i++)
      for (const pick of picks) {
        const round = deck.round(pick);
        expect(round).toHaveLength(perRound);
        expect(new Set(round.map((a) => a.question.id)).size).toBe(perRound);
        if (pick !== 'mixed') expect(round.every((a) => a.question.topic === pick)).toBe(true);
        else expect(new Set(round.map((a) => a.question.topic)).size).toBe(perRound);
        const right = round.map((a) => a.boards.indexOf(a.question.right));
        right.forEach((r) => places.add(r));
        for (let k = 2; k < right.length; k++)
          expect(right[k] === right[k - 1] && right[k] === right[k - 2]).toBe(false);
        for (const a of round) expect([...a.boards].sort()).toEqual([0, 1, 2]);
      }
    expect(places.size).toBe(3);
  });

  it('keep to an age, and leave out what the grown-up left out of the mix', () => {
    const deck = new Deck(seededRandom(11));
    for (const age of ages)
      for (const pick of picks)
        for (let i = 0; i < 6; i++) {
          const round = deck.round({ pick, age, without: ['english', 'letters'] });
          expect(round).toHaveLength(perRound);
          expect(new Set(round.map((a) => a.question.id)).size).toBe(perRound);
          for (const { question } of round) {
            expect(question.ages).toContain(age);
            if (pick === 'mixed') expect(['english', 'letters']).not.toContain(question.topic);
          }
        }
    // Two topics left: they take turns. None left: as if nothing was left out.
    const two = deck.round({ pick: 'mixed', without: topics.slice(2) });
    expect(new Set(two.map((a) => a.question.topic))).toEqual(new Set(topics.slice(0, 2)));
    expect(deck.round({ pick: 'mixed', without: topics })).toHaveLength(perRound);
  });

  it('bring every topic into the mix before one comes again', () => {
    const deck = new Deck(seededRandom(3));
    const seen = [0, 1].flatMap(() => deck.round('mixed').map((a) => a.question.topic));
    expect(new Set(seen).size).toBe(topics.length);
  });

  it('ask everything in a topic before anything comes back', () => {
    const deck = new Deck(seededRandom(9));
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) for (const a of deck.round('mixed')) seen.add(a.question.id);
    expect(seen.size).toBe(15);
  });
});

const play = (lesson: Lesson, seconds: number, talking = false) => {
  const out: string[] = [];
  for (let t = 0; t < seconds; t += 0.05) out.push(...lesson.advance(0.05, talking));
  return out;
};
/** Past the practice, at a question that Moti does not show first. */
const start = (seed = 1) => {
  const lesson = new Lesson(new Deck(seededRandom(seed)).round('shapes'), seededRandom(seed));
  play(lesson, 0.1);
  lesson.answer(lesson.star);
  play(lesson, least.ready + least.ask + 0.2);
  return lesson;
};
const wrongLanes = (lesson: Lesson) =>
  ([-1, 0, 1] as Lane[]).filter((lane) => lane !== lesson.rightLane);

describe('a round', () => {
  it('begins with a practice that only the star board ends', () => {
    const lesson = new Lesson(new Deck(seededRandom(1)).round('shapes'), seededRandom(1));
    expect(play(lesson, 0.1)).toEqual(['practice']);
    expect(lesson.star).not.toBe(0);
    expect(lesson.answer(0)).toBe(false);
    expect(lesson.answer(lesson.star === 1 ? -1 : 1)).toBe(false);
    expect(lesson.answer(lesson.star)).toBe(true);
    expect(play(lesson, 5)).toEqual(['ready', 'ask']);
    expect(lesson.results).toEqual([]);
  });

  it('goes through five right answers to the end', () => {
    const lesson = start();
    for (let i = 0; i < perRound; i++) {
      expect(lesson.step).toBe('choose');
      expect(lesson.at).toBe(i);
      expect(lesson.answer(lesson.rightLane)).toBe(true);
      expect(play(lesson, least.right + least.ask + 0.2)[0]).toBe('right');
    }
    expect(lesson.step).toBe('done');
    expect(lesson.firstTry).toBe(5);
    expect(lesson.results.map((r) => r.tries)).toEqual([1, 1, 1, 1, 1]);
  });

  it('helps after a wrong answer, shows the board after two, and nobody is ever out', () => {
    const lesson = start(3);
    const [a, b] = wrongLanes(lesson) as [Lane, Lane];
    lesson.answer(a);
    expect(play(lesson, least.wrong + 0.1)).toEqual(['wrong']);
    expect([lesson.step, lesson.hinted, lesson.showing]).toEqual(['choose', true, false]);
    expect(lesson.answer(a)).toBe(false); // the same board again means nothing
    lesson.answer(b);
    expect(play(lesson, least.wrong + 0.1)).toEqual(['show']);
    expect(lesson.showing).toBe(true);
    lesson.answer(lesson.rightLane);
    play(lesson, least.right + least.ask + 0.2);
    expect(lesson.at).toBe(1);
    expect(lesson.hinted).toBe(false);
    expect(lesson.results[0]).toMatchObject({ tries: 3, skipped: false });
    expect(lesson.firstTry).toBe(0);
  });

  it('takes no answer while the boards turn or Moti explains', () => {
    const lesson = start(5);
    lesson.answer(lesson.rightLane);
    expect(lesson.answer(lesson.rightLane)).toBe(false);
    play(lesson, least.right + 0.1);
    expect(lesson.step).toBe('ask');
    expect(lesson.answer(lesson.rightLane)).toBe(false);
    expect(lesson.results).toHaveLength(1);
  });

  it('shows the answer first where the question says so, then asks for it', () => {
    const taught = questions.filter((q) => 'tell' in q.say).slice(0, 2);
    const plain = questions.find((q) => q.id === 'mangoes')!;
    const round = [taught[0]!, plain, taught[1]!].map((question) => ({
      question,
      boards: [0, 1, 2] as const,
    }));
    const lesson = new Lesson(round, seededRandom(1));
    lesson.skip(); // the practice
    expect(play(lesson, 0.1)).toEqual(['practice', 'tell']);
    expect(lesson.answer(lesson.rightLane)).toBe(false); // nothing to answer yet
    expect(play(lesson, least.tell + least.ask + 0.2)).toEqual(['ask']);
    lesson.answer(lesson.rightLane);
    expect(play(lesson, least.right + least.ask + 0.2)).toEqual(['right', 'ask']);
    lesson.answer(lesson.rightLane);
    expect(play(lesson, least.right + 0.2)).toEqual(['right', 'tell']);
    // The grown-up can cut the showing short; the question still comes.
    lesson.skip();
    expect(play(lesson, least.ask + 0.2)).toEqual(['ask']);
    expect([lesson.step, lesson.at, lesson.results.length]).toEqual(['choose', 2, 2]);
  });

  it('waits for Moti to finish, but not for ever', () => {
    const lesson = start(5);
    lesson.answer(lesson.rightLane);
    play(lesson, 4, true);
    expect(lesson.step).toBe('right');
    play(lesson, 3.2, true);
    expect(lesson.step).not.toBe('right');
  });

  it('says it again to a child who thinks for long, and never moves on by itself', () => {
    const lesson = start(2);
    expect(play(lesson, nudgeAfter * 3 + 1)).toEqual(['nudge', 'nudge', 'nudge']);
    expect([lesson.step, lesson.at]).toEqual(['choose', 0]);
  });

  it('can be moved on by the grown-up, to the very end', () => {
    const lesson = start(2);
    for (let i = 0; i < perRound; i++) {
      lesson.skip();
      play(lesson, least.ask + 0.1);
    }
    expect(lesson.step).toBe('done');
    expect(lesson.firstTry).toBe(0);
    expect(lesson.results.every((r) => r.skipped)).toBe(true);
    lesson.skip();
    expect(lesson.results).toHaveLength(perRound);
  });
});

/** What the camera sees, through the real tracker at the phone's own speed. */
function stepsAndHand(every: number, delay: number, look: (t: number) => Seen, until: number) {
  const phone = slowPhone({ every, delay }, { dancing: true });
  // The camera's picture is not mirrored: a step to the screen's right goes to its left.
  const seen = (t: number) => {
    const s = look(t);
    return { ...s, x: -(s.x ?? 0) };
  };
  const chooser = new Chooser();
  const answers: { t: number; lane: Lane }[] = [];
  const lanes: { t: number; lane: Lane }[] = [];
  let t = 0;
  let jumped = false;
  phone.run(until, seen, (s) => {
    t += 5;
    if (s.hint !== 'ok') return;
    if (s.airborne && !jumped) chooser.jumped(s.sideways);
    jumped = s.airborne;
    const now = chooser.advance(0.005, s);
    if (lanes.at(-1)?.lane !== now.lane) lanes.push({ t, lane: now.lane });
    if (now.answered) answers.push({ t, lane: now.lane });
  });
  return { answers, lanes };
}
const glide = (t: number, from: number, ms: number, a: number, b: number) =>
  a + (b - a) * Math.max(0, Math.min(1, (t - from) / ms));

describe('stepping to a board and raising a hand', () => {
  for (const [every, delay] of [
    [50, 120],
    [143, 300], // seven a second, as the owner's phone gave
    [250, 350],
  ] as const) {
    it(`answers once, with the board the child stands at: a reading every ${every} ms`, () => {
      for (const side of [-1, 1] as const) {
        const { answers } = stepsAndHand(
          every,
          delay,
          (t) => ({ x: glide(t, 4000, 500, 0, side), hand: t > 5200 && t < 8500 }),
          10_000,
        );
        expect(answers.map((a) => a.lane)).toEqual([side]);
        expect(answers[0]!.t).toBeGreaterThan(5200 + tuning.hold * 1000);
        expect(answers[0]!.t).toBeLessThan(5200 + 2000);
      }
    });

    it(`does not answer for a child who walks on with the hand up: every ${every} ms`, () => {
      const { answers } = stepsAndHand(
        every,
        delay,
        // The hand goes up while the child is on the way from the left to the right.
        (t) => ({
          x: t < 5000 ? glide(t, 3500, 400, 0, -1) : glide(t, 5000, 1400, -1, 1.1),
          hand: t > 5150,
        }),
        9000,
      );
      expect(answers.map((a) => a.lane)).toEqual([1]);
    });
  }

  it('needs the hand down before it answers again', () => {
    const { answers } = stepsAndHand(143, 250, (t) => ({ hand: t > 4000 }), 14_000);
    expect(answers).toHaveLength(1);
    const twice = stepsAndHand(
      143,
      250,
      (t) => ({ hand: (t > 4000 && t < 6000) || t > 7500 }),
      11_000,
    );
    expect(twice.answers).toHaveLength(2);
  });

  it('ignores a hand that was already up when the question came, and a short wave', () => {
    const chooser = new Chooser();
    const body = (t: number, raised: boolean) => ({
      timestampMs: t,
      sideways: 0,
      raised: raised ? 'right' : null,
      airborne: false,
    });
    let answered = false;
    for (let t = 0; t < 4000; t += 50) answered ||= chooser.advance(0.05, body(t, true)).answered;
    expect(answered).toBe(false);
    for (let t = 4000; t < 9000; t += 50)
      answered ||= chooser.advance(0.05, body(t, t % 1000 < 400)).answered;
    expect(answered).toBe(false);
  });

  describe('readings that stop coming', () => {
    /** Readings every `every` ms until `silent`, then the last one stays for ever. */
    const frozen = (every: number, silent: number, jump = false) => {
      const chooser = new Chooser();
      let answeredAt: number | null = null;
      for (let t = 0; t < silent + 4000; t += 16) {
        const at = Math.floor(Math.min(t, silent) / every) * every;
        if (jump && at === 2000 && chooser.lane === 0) chooser.jumped(0);
        const c = chooser.advance(0.016, {
          timestampMs: at,
          sideways: 0,
          raised: !jump && at >= 2000 ? 'right' : null,
          airborne: jump && at >= 2000 && at < 2300,
        });
        if (c.answered) answeredAt ??= t;
      }
      return answeredAt;
    };
    it('never answer: the hand was seen once or twice, and then the picture froze', () => {
      for (const every of [33, 50, 143, 250])
        for (const seenFor of [0, 0.3])
          expect(frozen(every, 2000 + every + seenFor * 1000), `${every} ${seenFor}`).toBeNull();
    });
    it('still answer once the camera has seen the hand for long enough', () => {
      for (const every of [33, 50, 143, 250]) {
        const at = frozen(every, 4000);
        expect(at).toBeGreaterThan(2000 + tuning.hold * 1000 - 20);
        expect(at).toBeLessThan(2000 + tuning.hold * 1000 + 2 * every + 40);
      }
    });
    it('do not finish a jump either', () => {
      expect(frozen(50, 2350, true)).toBeNull();
      expect(frozen(50, 4000, true)).not.toBeNull();
    });
    it('take the hand down first after the child was out of the picture', () => {
      const chooser = new Chooser();
      const seen = (t: number, raised: boolean, there = true) =>
        chooser.advance(0.05, {
          timestampMs: t,
          sideways: there ? 0.8 : 0,
          raised: raised ? 'left' : null,
          airborne: false,
          seen: there,
        });
      let t = 0;
      for (; t < 1500; t += 50) seen(t, false);
      expect(chooser.lane).toBe(1);
      for (; t < 1900; t += 50) seen(t, true);
      for (; t < 2500; t += 50) expect(seen(t, false, false)).toMatchObject({ lane: 1, hold: 0 });
      let answered = false;
      for (; t < 5000; t += 50) answered ||= seen(t, true).answered;
      expect(answered).toBe(false);
      for (; t < 5500; t += 50) seen(t, false);
      for (; t < 7000; t += 50) answered ||= seen(t, true).answered;
      expect(answered).toBe(true);
    });
  });

  it('can be set for a small child, or for one who waves a lot', () => {
    const steps = (tune: ReturnType<typeof tuned>, x: number) => {
      const chooser = new Chooser(tune);
      for (let t = 0; t < 1000; t += 50)
        chooser.advance(0.05, { timestampMs: t, sideways: x, raised: null, airborne: false });
      let t = 1000;
      while (t < 5000) {
        const c = chooser.advance(0.05, {
          timestampMs: t,
          sideways: x,
          raised: 'left',
          airborne: false,
        });
        if (c.answered) break;
        t += 50;
      }
      return { lane: chooser.lane, after: t - 1000 };
    };
    expect(steps(tuned('small'), 0.4).lane).toBe(1);
    expect(steps(tuned(), 0.4).lane).toBe(0);
    expect(steps(tuned('big'), 0.6).lane).toBe(0);
    expect(steps(tuned('normal', 'short'), 0).after).toBeLessThan(600);
    expect(steps(tuned('normal', 'long'), 0).after).toBeGreaterThanOrEqual(1200);
    expect(tuned()).toMatchObject({ enter: tuning.enter, exit: tuning.exit, hold: tuning.hold });
  });

  it('stays at a board through small movements, and stands there for as long as it takes', () => {
    const { lanes, answers } = stepsAndHand(
      143,
      250,
      (t) => ({ x: glide(t, 4000, 400, 0, 0.9) + 0.12 * Math.sin(t / 300), hand: t > 24_000 }),
      27_000,
    );
    expect(lanes.map((l) => l.lane)).toEqual([0, 1]);
    expect(answers.map((a) => a.lane)).toEqual([1]);
  });

  it('counts a jump on the spot, not a hop to the next board', () => {
    const hop = (t: number, from: number) => {
      const k = (t - from) / 500;
      return k > 0 && k < 1 ? -4 * k * (1 - k) * 0.6 : 0;
    };
    const spot = stepsAndHand(70, 150, (t) => ({ y: hop(t, 5000) }), 7500);
    expect(spot.answers.map((a) => a.lane)).toEqual([0]);
    const aside = stepsAndHand(
      70,
      150,
      (t) => ({ x: glide(t, 5000, 500, 0, 1), y: hop(t, 5000) }),
      7500,
    );
    expect(aside.answers).toEqual([]);
  });
});

describe('sitting: the hand on a side, or both', () => {
  /** Readings every `every` ms; what the hands do comes from `look`. */
  const run = (
    every: number,
    until: number,
    look: (t: number) => { raised: 'left' | 'right' | null; both?: boolean; seen?: boolean },
    silentFrom = Infinity,
  ) => {
    const chooser = new HandChooser();
    const answers: { lane: Lane; t: number }[] = [];
    for (let t = 0; t < until; t += 16) {
      const at = Math.floor(Math.min(t, silentFrom) / every) * every;
      const c = chooser.advance(0.016, { timestampMs: at, ...look(at) });
      if (c.answered) answers.push({ lane: c.lane, t });
    }
    return answers;
  };
  const up = (raised: 'left' | 'right', both = false) => ({ raised, both });
  const none = { raised: null };

  for (const every of [50, 143, 250])
    it(`answers once with the right board: a reading every ${every} ms`, () => {
      const one = (look: ReturnType<typeof up>) =>
        run(every, 5000, (t) => (t > 1500 && t < 4000 ? look : none)).map((a) => a.lane);
      expect(one(up('left'))).toEqual([-1]);
      expect(one(up('right'))).toEqual([1]);
      expect(one(up('right', true))).toEqual([0]);
    });
  it('waits for the second hand, which often comes a little later', () => {
    const answers = run(100, 5000, (t) =>
      t < 1500 ? none : t < 1900 ? up('right') : t < 4000 ? up('right', true) : none,
    );
    expect(answers.map((a) => a.lane)).toEqual([0]);
  });
  it('never answers for a camera that went silent, or for a hand that was up before', () => {
    expect(run(100, 6000, (t) => (t >= 1500 ? up('left') : none), 1700)).toEqual([]);
    expect(run(100, 6000, () => up('left'))).toEqual([]);
  });
  it('begins again after the child was out of the picture', () => {
    const look = (t: number) =>
      t < 1500 ? none : { ...up('left'), seen: !(t > 1800 && t < 2600) };
    expect(run(100, 6000, look)).toEqual([]);
  });
});

describe('the words', () => {
  it('are there in both languages, and Tamil is written in Tamil', () => {
    for (const [key, words] of [...Object.entries(lines), ...Object.entries(screen)]) {
      expect(words.en.trim(), key).not.toBe('');
      if (!/^ask_(add|take)/.test(key) && !('only' in words && words.only))
        expect(words.ta, key).toMatch(/[\u0B80-\u0BFF]/);
    }
    expect(said('ask_add43', 'ta')).toContain('நாலும் மூணும்');
    expect(shown('ask_add43', 'ta')).toBe('4 + 3 = ?');
    expect(said('hello', 'en')).toBe(shown('hello', 'en'));
    // English words stay English.
    expect(said('tell_a', 'ta')).toBe('A for apple!');
    expect(said('tell_cat', 'ta')).toBe('C, A, T. cat!');
    for (const q of questions)
      for (const key of Object.values(linesOf(q))) expect(lines[key], key).toBeTruthy();
  });

  it('never blame the child', () => {
    for (const { en } of Object.values(lines)) expect(en).not.toMatch(/wrong|no!|bad|fail/i);
  });
});

describe("Moti's voice", () => {
  const device = (langs: string[]) => {
    const heard: string[] = [];
    return {
      heard,
      voice: {
        canListen: () => false,
        canSpeak: () => true,
        canSpeakIn: (l: string) => langs.includes(l.slice(0, 2)),
        say: (text: string) => (heard.push(text), Promise.resolve()),
        listen: () => Promise.resolve([]),
        cancel: () => undefined,
      },
    };
  };

  it('uses recordings where they are, and the device for the rest', async () => {
    const clips = readClips({
      './art/voice/ta/ask_mangoes.mp3': 'mango.mp3',
      './art/voice/ta/nonsense.mp3': 'x',
      './art/voice/fr/hello.mp3': 'x',
    });
    expect(clips).toEqual({ en: {}, ta: { ask_mangoes: 'mango.mp3' } });
    const played: string[] = [];
    const { heard, voice } = device(['en', 'ta']);
    const speaker = createSpeaker({
      voice,
      clips,
      language: () => 'ta',
      muted: () => false,
      play: (url) => (played.push(url), { done: Promise.resolve(), stop: () => undefined }),
    });
    await speaker.say('ask_mangoes', 'yes_mangoes');
    expect(played).toEqual(['mango.mp3']);
    expect(heard).toEqual([said('yes_mangoes', 'ta')]);
    expect(speaker.talking).toBe(false);
  });

  it('stays silent in Tamil without a Tamil voice, instead of speaking English', async () => {
    const { heard, voice } = device(['en']);
    const speaker = createSpeaker({
      voice,
      clips: { en: {}, ta: {} },
      language: () => 'ta',
      muted: () => false,
      play: () => ({ done: Promise.resolve(), stop: () => undefined }),
    });
    await speaker.say('ask_mangoes');
    expect(heard).toEqual([]);
    expect([speaker.canSpeak('ta'), speaker.canSpeak('en')]).toEqual([false, true]);
  });

  it('says English words with an English voice, also in the middle of Tamil', async () => {
    const said: string[] = [];
    const speaker = createSpeaker({
      voice: {
        ...device(['en', 'ta']).voice,
        say: (text: string, locale?: string) => (said.push(`${locale} ${text}`), Promise.resolve()),
      },
      clips: { en: { tell_b: 'ball.mp3' }, ta: {} },
      language: () => 'ta',
      muted: () => false,
      play: (url) => (said.push(url), { done: Promise.resolve(), stop: () => undefined }),
    });
    await speaker.say('yes', 'tell_a', 'tell_b');
    expect(said).toEqual(['ta-IN ஆமா!', 'en-IN A for apple!', 'ball.mp3']);
  });

  it('says only the newest thing, and nothing when the sound is off', async () => {
    let end: () => void = () => undefined;
    const stopped: string[] = [];
    let muted = false;
    const { heard, voice } = device([]);
    const speaker = createSpeaker({
      voice,
      clips: { en: { hello: 'hello', done: 'done' }, ta: {} },
      language: () => 'en',
      muted: () => muted,
      play: (url) => ({
        done: new Promise((r) => (end = r)),
        stop: () => (stopped.push(url), end()),
      }),
    });
    const first = speaker.say('hello', 'done');
    expect(speaker.talking).toBe(true);
    const second = speaker.say('done');
    await first;
    expect(stopped).toEqual(['hello']);
    expect(speaker.talking).toBe(true);
    end();
    await second;
    expect(speaker.talking).toBe(false);
    muted = true;
    await speaker.say('hello');
    expect(stopped).toEqual(['hello']);
    expect(heard).toEqual([]);
  });
});
