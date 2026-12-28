import { describe, expect, it } from 'vitest';
import { actAt, acts, drawing, type ActName } from '../../website/src/body/acts';
import { gameIds, placeGames, placeIds } from '../../website/src/games';
import { headFor, headLines } from '../../website/src/head';
import { line, pack, unpack } from '../../website/src/lib/link';
import { holdFor, MovePage } from '../../website/src/lib/movePage';
import { checkParty, packParty, sampleParty, unpackParty } from '../../website/src/lib/party';
import { planParty } from '../../website/src/lib/planner';
import {
  checkQuiz,
  packQuiz,
  problemOf,
  roundOf,
  sampleQuiz,
  unpackQuiz,
} from '../../website/src/lib/quiz';
import { edgeAt, place, start } from '../../website/src/lib/room';
import { nickname, readList } from '../../website/src/lib/top10';
import {
  mostIn,
  roundMs,
  seeded,
  starsOf,
  twistOf,
  weekEnds,
  weekOf,
  WeekRound,
} from '../../website/src/lib/week';
import { message, testMode, whatsappLink } from '../../website/src/lib/whatsapp';
import { addresses, nameToPath, pathToName } from '../../website/src/router';
import { inLang, langOf, words } from '../../website/src/site';
import { Lesson } from '../../apps/web/src/games/brain-jump/lesson';

/** Every place in the words where something is said, with what kind of thing it is. */
function shape(value: unknown, at = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => shape(v, `${at}[${i}]`));
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) => shape(v, `${at}.${k}`));
  return [`${at}: ${typeof value}`];
}
function says(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function')
    return [
      String((value as (...a: unknown[]) => unknown)(2, 5)),
      String((value as (...a: unknown[]) => unknown)(1, 5)),
    ];
  return value && typeof value === 'object' ? Object.values(value).flatMap(says) : [];
}

describe('the words', () => {
  it('say the same things in both languages, and leave nothing empty', () => {
    expect(shape(words.ta).sort()).toEqual(shape(words.en).sort());
    for (const s of [...says(words.en), ...says(words.ta)]) expect(s.trim()).not.toBe('');
  });
  it('have no dashes, no doubled spaces and no names that must stay off the site', () => {
    for (const s of [...says(words.en), ...says(words.ta)]) {
      expect(s).not.toMatch(/[\u2013\u2014]| {2}/);
      expect(s).not.toMatch(/prime ?axis/i);
    }
  });
  it('describe as many moves in Tamil as are drawn', () => {
    for (const id of gameIds)
      expect(words.ta.game[id].moves.length).toBe(words.en.game[id].moves.length);
  });
});

describe('addresses', () => {
  it('stay in their language and find their way back', () => {
    expect(langOf('/ta/')).toBe('ta');
    expect(langOf('/tables/')).toBe('en');
    for (const a of addresses) {
      expect(inLang(inLang(a, 'ta'), 'en')).toBe(a);
      for (const lang of ['en', 'ta'] as const) {
        const path = inLang(a, lang);
        expect(nameToPath(pathToName(path))).toBe(path);
      }
    }
    expect(nameToPath('../x')).toBe('/');
  });
  it('have a title and a description each, and only a party page stays out of searches', () => {
    const titles = addresses.map((a) => headFor(a).title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const a of addresses) {
      expect(headFor(a).about.length).toBeGreaterThan(20);
      expect(headFor(inLang(a, 'ta')).hidden).toBe(a === '/party/');
    }
    expect(headLines('/party/')).toContain('noindex');
    expect(headLines('/')).not.toContain('noindex');
  });
});

describe('links that carry a page', () => {
  it('bring back what was packed, in any script', () => {
    const v = { a: 'கவி 🎉', b: [1, 2] };
    expect(pack(v)).toMatch(/^[\w-]+$/);
    expect(unpack(pack(v))).toEqual(v);
    expect(unpack('%%%')).toBeNull();
    expect(unpack(pack(v).slice(0, 9))).toBeNull();
  });
  it('keep one clean line of text, with the joiners that Tamil and emoji need', () => {
    expect(line('  a\n\tb\u202e  c ', 10)).toBe('a b c');
    expect(line('க்\u200dஷ', 10)).toBe('க்\u200dஷ');
    expect(line('abcdef', 3)).toBe('abc');
    expect(line(5, 3)).toBe('');
  });
});

describe('the party page', () => {
  it('travels in the link', () => expect(unpackParty(packParty(sampleParty))).toEqual(sampleParty));
  it('drops what makes no sense and puts the best first', () => {
    const p = checkParty({
      child: 'Kavi',
      age: 900,
      date: '2027-13-45',
      game: 'chess',
      scores: [
        { name: 'A', points: 3 },
        { name: '', points: 9 },
        null,
        { name: 'B', points: '12' },
      ],
      thanks: 4,
    })!;
    expect(p).toMatchObject({ age: 0, date: '', game: 'cricket', thanks: '' });
    expect(p.scores).toEqual([
      { name: 'B', points: 12 },
      { name: 'A', points: 3 },
    ]);
    expect(checkParty({ child: ' ' })).toBeNull();
    expect(checkParty('x')).toBeNull();
  });
});

describe("a teacher's questions", () => {
  it('travel in the link, without the ones that cannot be played', () => {
    expect(unpackQuiz(packQuiz(sampleQuiz))).toEqual(sampleQuiz);
    const half = { title: '', questions: [sampleQuiz.questions[0], { ask: 'x', answers: ['1'] }] };
    expect(checkQuiz(half)?.questions).toHaveLength(1);
    expect(checkQuiz({ questions: [] })).toBeNull();
  });
  it('are told what they lack', () => {
    expect(problemOf({ ask: '', answers: ['a', 'b', 'c'] })).toBe('empty');
    expect(problemOf({ ask: 'q', answers: ['a', '', 'c'] })).toBe('answers');
    expect(problemOf({ ask: 'q', answers: ['a', 'A ', 'c'] })).toBe('same');
    expect(problemOf({ ask: 'q', answers: ['a', 'b', 'c'] })).toBeNull();
  });
  it('make a round that Brain Jump can play to its end', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = roundOf(sampleQuiz, seeded(seed));
      const places = round.map((a) => a.boards.indexOf(0));
      for (const a of round) expect([...a.boards].sort()).toEqual([0, 1, 2]);
      for (let i = 2; i < places.length; i++)
        expect(new Set(places.slice(i - 2, i + 1)).size).toBeGreaterThan(1);
      const lesson = new Lesson(round, seeded(seed));
      lesson.skip();
      for (let i = 0; i < 400 && lesson.step !== 'done'; i++) {
        lesson.advance(0.25, false);
        if (lesson.open) expect(lesson.answer(lesson.rightLane)).toBe(true);
      }
      expect(lesson.step).toBe('done');
      expect(lesson.firstTry).toBe(5);
    }
  });
});

describe('the party planner', () => {
  const wish = { place: 'party', youngest: 6, oldest: 10, guests: 15, hours: 2 } as const;
  it('fills the time exactly, with a game only once', () => {
    for (const youngest of [3, 6, 14, 30])
      for (const oldest of [youngest, 40, 80])
        for (const hours of [1, 1.5, 2, 3, 6])
          for (const placeId of placeIds) {
            const { parts } = planParty({ place: placeId, youngest, oldest, guests: 9, hours });
            expect(parts.length).toBeGreaterThan(1);
            expect(new Set(parts.map((p) => p.game)).size).toBe(parts.length);
            let at = 0;
            for (const p of parts) {
              expect(p.from).toBe(at);
              expect(p.minutes).toBeGreaterThan(9);
              at += p.minutes;
            }
            expect(at).toBe(hours * 60);
          }
  });
  it('says so when not everybody gets a turn, and how long would do', () => {
    expect(planParty(wish).needHours).toBeNull();
    const tight = planParty({ ...wish, guests: 60, hours: 1 });
    expect(tight.each).toBeLessThan(1);
    const { needHours } = tight;
    expect(planParty({ ...wish, guests: 60, hours: needHours! + 0.5 }).each).toBeGreaterThan(0.95);
  });
  it('gives small children no cricket, and a class Brain Jump', () => {
    const small = planParty({ ...wish, youngest: 3, oldest: 5 });
    expect(small.parts.map((p) => p.game)).not.toContain('cricket');
    const school = planParty({ ...wish, place: 'school' });
    expect(school.parts.map((p) => p.game)).toContain('brain-jump');
  });
  it('knows a game for every place', () => {
    for (const p of placeIds) expect(placeGames[p].length).toBeGreaterThan(2);
  });
});

describe('the game of the week', () => {
  it('changes on Monday, for the whole world at once', () => {
    const monday = Date.UTC(2027, 0, 4);
    expect(weekOf(monday - 1)).toBe(0);
    expect(weekOf(monday)).toBe(1);
    expect(weekEnds(0)).toBe(monday);
    expect(weekOf(0)).toBe(0);
    expect(new Set([0, 1, 2].map(twistOf)).size).toBe(3);
  });
  it('has the same stars for everybody, all within reach', () => {
    for (let week = 0; week < 60; week++) {
      const stars = starsOf(week);
      expect(stars).toEqual(starsOf(week));
      expect(stars.length).toBeGreaterThan(30);
      for (const s of stars) {
        expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(1);
        expect(s.y).toBeGreaterThan(-0.2);
        expect(s.from).toBeLessThan(roundMs);
      }
      // server/api/top10.php takes no more than this.
      expect(mostIn(week)).toBeLessThanOrEqual(160);
    }
  });
  it('counts a star once, only for a hand that is there', () => {
    const round = new WeekRound(0);
    const first = round.stars[0]!;
    round.advance(first.from + 50, []);
    expect(round.points).toBe(0);
    expect(round.advance(10, [{ x: first.x, y: first.y, hand: 'left' }])).toHaveLength(1);
    const { points } = round;
    expect(points).toBeGreaterThan(0);
    round.advance(10, [{ x: first.x, y: first.y, hand: 'left' }]);
    expect(round.points).toBe(points);
    round.advance(roundMs, []);
    expect(round.over).toBe(true);
  });
  it('minds the hand in the week of the hands, and never goes below nothing', () => {
    const hands = new WeekRound([0, 1, 2].find((w) => twistOf(w) === 'hands')!);
    const star = hands.stars[0]!;
    const wrong = star.hand === 'left' ? 'right' : 'left';
    hands.advance(star.from + 20, []);
    expect(hands.advance(1, [{ ...star, hand: wrong }])).toHaveLength(0);
    expect(hands.advance(1, [{ ...star, hand: star.hand }])).toHaveLength(1);
    const hot = new WeekRound([0, 1, 2].find((w) => twistOf(w) === 'chilli')!);
    const chilli = hot.stars.find((s) => s.kind === 'chilli')!;
    hot.advance(chilli.from + 20, []);
    expect(hot.advance(1, [{ x: chilli.x, y: chilli.y, hand: null }])[0]!.points).toBe(-2);
    expect(hot.points).toBe(0);
  });
});

describe('the top 10', () => {
  it('takes nicknames, not numbers or addresses', () => {
    expect(nickname('  Kavi  ')).toBe('Kavi');
    expect(nickname('மீரா')).toBe('மீரா');
    expect(nickname('Kavi 9876543210')).not.toMatch(/\d{5}/);
    expect(nickname('a@b.c<i>')).toBe('ab.ci');
  });
  it('reads only what looks like scores, ten at most', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ name: 'N' + i, points: i }));
    const list = readList([...many, null, { name: 'x' }, 7]);
    expect(list).toHaveLength(10);
    expect(list[0]).toEqual({ name: 'N13', points: 13 });
    expect(readList('no')).toEqual([]);
  });
});

describe('moves that run the page', () => {
  const still = { here: true, aside: 0, hands: 0 } as const;
  function run(page: MovePage, seen: Parameters<MovePage['advance']>[1], seconds: number) {
    const out: string[] = [];
    for (let t = 0; t < seconds; t += 0.05) {
      const w = page.advance(0.05, seen);
      if (w) out.push(w);
    }
    return out;
  }
  it('goes on once for a lean, and further while it lasts', () => {
    const page = new MovePage();
    run(page, still, 0.5);
    expect(run(page, { ...still, aside: 0.5 }, 0.6)).toEqual(['next']);
    expect(run(page, { ...still, aside: 0.3 }, 0.3)).toEqual([]);
    expect(run(page, still, 0.3)).toEqual([]);
    expect(run(page, { ...still, aside: -0.6 }, 1.4)).toEqual(['previous', 'previous']);
  });
  it('opens with one hand held up, goes back with two, and never twice', () => {
    const page = new MovePage();
    // Hands that were up already do not count.
    expect(run(page, { ...still, hands: 1 }, 2)).toEqual([]);
    run(page, still, 0.1);
    expect(run(page, { ...still, hands: 1 }, holdFor * 0.8)).toEqual([]);
    run(page, still, 0.1);
    expect(run(page, { ...still, hands: 1 }, 3)).toEqual(['open']);
    run(page, still, 0.1);
    expect(run(page, { ...still, hands: 1 }, 0.3)).toEqual([]);
    expect(run(page, { ...still, hands: 2 }, 2)).toEqual(['back']);
  });
  it('does nothing for an empty room', () => {
    const page = new MovePage();
    expect(run(page, { here: false, aside: 1, hands: 1 }, 3)).toEqual([]);
  });
});

describe('the TV in your room', () => {
  it('stays in the photo', () => {
    expect(place({ ...start, x: 4, y: -2, size: 9, turn: 3 })).toMatchObject({
      x: 1,
      y: 0,
      turn: 1,
    });
  });
  it('turned away, its far side is smaller', () => {
    const p = { ...start, turn: 0.6 };
    const [l, r] = [edgeAt(p, 1000, 800, 0), edgeAt(p, 1000, 800, 1)];
    expect(l.height).toBeGreaterThan(r.height);
    expect(r.x - l.x).toBeLessThan(edgeAt(start, 1000, 800, 1).x - edgeAt(start, 1000, 800, 0).x);
    expect(edgeAt(start, 1000, 800, 0).height).toBeCloseTo(edgeAt(start, 1000, 800, 1).height);
  });
});

describe('booking', () => {
  it('writes a message without empty lines and keeps it whole in the link', () => {
    const text = message('Hello & hi', '', false, 'Day: 1/2?');
    expect(text).toBe('Hello & hi\nDay: 1/2?');
    expect(new URL(whatsappLink(text)).searchParams.get('text')).toBe(text);
    expect(new URL(whatsappLink(text)).pathname).toBe(testMode ? '/' : expect.stringMatching(/\d/));
  });
});

describe('the drawn player', () => {
  it('stands on the floor and moves without a break', () => {
    for (const name of Object.keys(acts) as ActName[]) {
      const { long } = acts[name];
      let before = drawing(actAt(name, -0.02));
      for (let t = 0; t <= long * 2; t += 0.02) {
        const now = drawing(actAt(name, t));
        const all = now.limbs.flatMap((l) => l.points);
        for (const [x, y] of all) {
          expect(Number.isFinite(x + y)).toBe(true);
          expect(y).toBeLessThan(0.02);
        }
        expect(Math.hypot(now.head[0] - before.head[0], now.head[1] - before.head[1])).toBeLessThan(
          0.12,
        );
        before = now;
      }
    }
  });
});
