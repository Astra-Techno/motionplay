import { afterEach, describe, expect, it, vi } from 'vitest';
import starsOfWeeks from '../../website/contracts/stars.json';
import { actAt, acts, drawing, type ActName } from '../../website/src/body/acts';
import { words } from '../../website/src/demos/site';
import { games, gameIds, placeIds, solutionOf } from '../../website/src/games';
import { headLines, metaOf, titleOf } from '../../website/src/head';
import { inLang, langOf, langs } from '../../website/src/i18n';
import {
  body,
  check,
  consentVersion,
  empty,
  placeOf,
  quickOf,
  reachOf,
  rules,
  sourceOf,
  type Answers,
} from '../../website/src/lib/enquiry';
import { line, longestPacked, pack, unpack } from '../../website/src/lib/link';
import { holdFor, MovePage } from '../../website/src/lib/movePage';
import {
  checkResults,
  longest,
  mostScores,
  packResults,
  sampleResults,
  unpackResults,
} from '../../website/src/lib/party';
import { planEvent } from '../../website/src/lib/planner';
import {
  checkQuiz,
  longestAnswer,
  packQuiz,
  problemOf,
  questionsInQuiz,
  roundOf,
  sampleQuiz,
  unpackQuiz,
} from '../../website/src/lib/quiz';
import { edgeAt, place, start } from '../../website/src/lib/room';
import {
  askRound,
  enter,
  EntryError,
  loadTop,
  nameFits,
  nickname,
  readList,
} from '../../website/src/lib/top10';
import {
  mostIn,
  roundMs,
  seeded,
  starsOf,
  twistOf,
  weekEnds,
  weekOf,
  WeekRound,
  worth,
} from '../../website/src/lib/week';
import { message, whatsappLink } from '../../website/src/lib/whatsapp';
import { addresses, nameToPath, pathToName } from '../../website/src/router';
import { layOver, named, safe, settings } from '../../website/src/settings';
import { site } from '../../website/site.config';
import { ui } from '../../website/src/words/ui';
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

describe('the words of the demonstrations and the menus', () => {
  it('say the same things in both languages, and leave nothing empty', () => {
    expect(shape(words.ta).sort()).toEqual(shape(words.en).sort());
    expect(shape(ui.ta).sort()).toEqual(shape(ui.en).sort());
    for (const s of says([words, ui])) expect(s.trim()).not.toBe('');
  });
  it('have no dashes, exclamation marks, doubled spaces or names that must stay off the site', () => {
    // What children read while they play may be warmer.
    const quiet = { ...words.en, class: { ...words.en.class, game: null } };
    const quietTa = { ...words.ta, class: { ...words.ta.class, game: null } };
    for (const s of says([quiet, quietTa, ui])) expect(s).not.toMatch(/!/);
    for (const s of says([words, ui])) {
      expect(s).not.toMatch(/[\u2013\u2014]| {2}/);
      expect(s).not.toMatch(/prime ?axis|motionplay/i);
    }
  });
});

describe('addresses', () => {
  it('stay in their language and find their way back', () => {
    expect(langOf('/ta/')).toBe('ta');
    expect(langOf('/ta')).toBe('ta');
    expect(langOf('/tables/')).toBe('en');
    expect(inLang('/contact/?kind=demo', 'ta')).toBe('/ta/contact/?kind=demo');
    expect(inLang('/ta/demos/class#abc', 'en')).toBe('/demos/class/#abc');
    for (const a of addresses) {
      expect(a).toMatch(/^\/([a-z-]+\/)*$/);
      expect(inLang(inLang(a, 'ta'), 'en')).toBe(a);
      for (const lang of langs) {
        const path = inLang(a, lang);
        expect(nameToPath(pathToName(path))).toBe(path);
      }
    }
    expect(new Set(addresses).size).toBe(addresses.length);
    expect(nameToPath('../x')).toBe('/');
  });
  it('have a title and a description each, in both languages', () => {
    const missing: string[] = [];
    for (const lang of langs)
      for (const a of addresses) {
        const own = metaOf(inLang(a, lang));
        // Without words of its own a Tamil page would show the English ones.
        if (!own?.title || !own.about || (lang === 'ta' && !/[\u0b80-\u0bff]/.test(own.about)))
          missing.push(inLang(a, lang));
      }
    expect(missing).toEqual([]);
    for (const lang of langs) {
      const titles = addresses.map((a) => titleOf(inLang(a, lang)));
      expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
    }
  });
  it('keep only the results page of an event out of searches', () => {
    for (const lang of langs)
      expect(headLines(inLang('/demos/party-page/', lang))).toContain('noindex');
    expect(headLines('/')).not.toContain('noindex');
    expect(headLines('/solutions/schools/')).not.toContain('noindex');
  });
});

describe('the settings from the server', () => {
  it('are laid over the baked ones, and an empty text changes nothing', () => {
    const over = layOver(site, {
      brand: { name: 'Orbit', tagline: { en: 'Move', ta: '' }, logo: '/logo.svg' },
      contact: { email: '' },
      calculator: { INR: { 'gaming-centre': { investment: 1 } } },
      unknown: 'x',
    });
    expect(over.brand.name).toBe('Orbit');
    expect(over.brand.logo).toBe('/logo.svg');
    expect(over.brand.tagline).toEqual({ en: 'Move', ta: site.brand.tagline.ta });
    expect(over.contact.email).toBe(site.contact.email);
    expect(over.calculator.INR?.['gaming-centre']?.investment).toBe(1);
    expect(over).not.toHaveProperty('unknown');
    expect(site.brand.name).not.toBe('Orbit');
  });
  it('of another kind are left out', () => {
    for (const bad of [null, 'x', 5, [], { brand: 'x', contact: null, hiddenCategories: 'malls' }])
      expect(layOver(site, bad)).toEqual(site);
    layOver(site, JSON.parse('{"__proto__":{"evil":1}}'));
    expect({}).not.toHaveProperty('evil');
  });
  it('cannot bring a script, another host for the logo or a broken colour', () => {
    const it = safe(
      layOver(site, {
        brand: {
          domain: 'https://example.com/',
          logo: '//evil.example/x.svg',
          colours: { accent: 'red;}', accent2: '#aabbcc' },
        },
        social: { linkedin: 'javascript:alert(1)', youtube: 'https://youtube.com/x' },
        contact: { whatsapp: '+91 99999 00000' },
        download: { url: 'javascript:alert(1)' },
        currency: 'XYZ',
      }),
    );
    expect(it.brand).toMatchObject({ domain: 'example.com', logo: null });
    expect(it.brand.colours).toEqual({ accent: site.brand.colours.accent, accent2: '#aabbcc' });
    expect(it.social).toMatchObject({ linkedin: '', youtube: 'https://youtube.com/x' });
    expect(it.contact.whatsapp).toBe('919999900000');
    expect(it.download.url).toBe('');
    expect(it.currency).toBe('INR');
  });
  it('give the words their names', () => {
    expect(named('{brand} by {company}')).toBe(
      `${settings.brand.name} by ${settings.company.name || settings.brand.name}`,
    );
  });
});

describe('an enquiry', () => {
  const good = (): Answers => ({
    ...empty(),
    name: 'Meera',
    category: 'school',
    email: 'meera@example.com',
    contactBy: 'email',
    consent: true,
  });
  it('is told what is missing or wrong', () => {
    expect(check(good())).toEqual({});
    expect(check(empty())).toEqual({
      name: 'required',
      category: 'required',
      contactBy: 'required',
      consent: 'required',
      email: 'required',
    });
    expect(check({ ...good(), email: 'meera@example' })).toEqual({ email: 'invalid' });
    expect(check({ ...good(), phone: '12345' })).toEqual({ phone: 'invalid' });
    expect(check({ ...good(), phone: '+91 (99999) 00-000' })).toEqual({});
    expect(check({ ...good(), contactBy: 'whatsapp' })).toEqual({ phone: 'required' });
    expect(check({ ...good(), email: '', phone: '9999900000' })).toEqual({ email: 'required' });
    expect(check({ ...good(), message: 'x'.repeat(rules.longest.message + 1) })).toEqual({
      message: 'too_long',
    });
  });
  it('goes out as the contract says', () => {
    const about = {
      form: 'full',
      key: 'k',
      lang: 'ta',
      page: '/ta/contact/',
      source: '',
      seconds: 12.4,
      calculator: undefined,
    } as const;
    const sent = body({ ...good(), name: '  Meera ' }, about);
    expect(sent).toMatchObject({
      key: 'k',
      kind: 'demo',
      name: 'Meera',
      country: 'IN',
      consent: true,
      consentVersion,
      lang: 'ta',
      page: '/ta/contact/',
      seconds: 12,
      website: '',
    });
    expect(sent).not.toHaveProperty('calculator');
    const calculator = {
      model: 'gaming-centre',
      currency: 'INR',
      scenario: 'low',
      inputs: { price: 100 },
      results: { paybackMonths: null },
    };
    expect(body(good(), { ...about, calculator }).calculator).toEqual(calculator);
  });
  it('is quick with five answers', () => {
    const quick = quickOf(
      { ...good(), contactBy: '', country: '', city: 'Salem', budget: 'over_50l', message: 'mine' },
      { solution: 'malls', setup: 'arena' },
    );
    expect(check(quick, 'quick')).toEqual({});
    expect(quick).toMatchObject({ kind: 'contact', solution: 'malls', setup: 'arena' });
    // What was typed into the detailed form and is not on show stays there.
    expect([quick.budget, quick.message]).toEqual(['', '']);
    expect(check({ ...empty(), country: '' }, 'quick')).toEqual({
      name: 'required',
      category: 'required',
      city: 'required',
      consent: 'required',
      email: 'required',
    });
    expect(check({ ...quick, city: '', country: 'DE' }, 'quick')).toEqual({});
  });
  it('knows a number from an address, and a country from a city', () => {
    expect(reachOf(' +91 98765.43210 ')).toEqual({ email: '', phone: '+91 98765 43210' });
    expect(reachOf('a.b1@example.com')).toEqual({ email: 'a.b1@example.com', phone: '' });
    expect(reachOf('call me')).toEqual({ email: 'call me', phone: '' });
    const names = [
      { id: 'IN', name: 'India' },
      { id: 'DE', name: 'Germany' },
      { id: 'IN', name: 'இந்தியா' },
      { id: 'SG', name: 'Singapore' },
    ];
    const at = (text: string, phone = '') => Object.values(placeOf(text, names, phone)).join('|');
    expect(at('Madurai')).toBe('Madurai|');
    expect(at('Madurai', '+91 98765 43210')).toBe('Madurai|IN');
    expect(at(' germany ')).toBe('|DE');
    expect(at('Berlin, Germany.')).toBe('Berlin|DE');
    expect(at('மதுரை, இந்தியா')).toBe('மதுரை|IN');
    expect(at('Anna Nagar, Chennai')).toBe('Anna Nagar, Chennai|');
    expect(at('U.A.E.')).toBe('|AE');
    expect(at('Dubai')).toBe('Dubai|AE');
    expect(at('London, UK', '+91 98765 43210')).toBe('London|GB');
    expect(at('  ', '+91 98765 43210')).toBe('|');
  });
  it('remembers the campaign or the site that led here', () => {
    expect(sourceOf('?utm_source=a&utm_campaign=c', '', 'x.in')).toBe('a/c');
    expect(sourceOf('', 'https://news.example/1', 'x.in')).toBe('news.example');
    expect(sourceOf('', 'https://x.in/1', 'x.in')).toBe('');
    expect(sourceOf('', '', 'x.in')).toBe('');
  });
});

describe('links that carry a page', () => {
  it('bring back what was packed, in any script', () => {
    const v = { a: 'கவி 🎉', b: [1, 2] };
    expect(pack(v)).toMatch(/^[\w-]+$/);
    expect(unpack(pack(v))).toEqual(v);
    expect(unpack('%%%')).toBeNull();
    expect(unpack(pack(v).slice(0, 9))).toBeNull();
    expect(unpack(pack('x'.repeat(longestPacked)))).toBeNull();
    expect(unpack('')).toBeNull();
  });
  it('keep one clean line of text, with the joiners that Tamil and emoji need', () => {
    expect(line('  a\n\tb\u202e  c ', 10)).toBe('a b c');
    expect(line('க்\u200dஷ', 10)).toBe('க்\u200dஷ');
    expect(line('abcdef', 3)).toBe('abc');
    expect(line(5, 3)).toBe('');
  });
});

describe('the results page of an event', () => {
  it('travels in the link', () => {
    for (const lang of langs)
      expect(unpackResults(packResults(sampleResults[lang]))).toEqual(sampleResults[lang]);
  });
  it('fits into a link even when every field is full, in Tamil', () => {
    const full = checkResults({
      title: 'க'.repeat(99),
      host: 'க'.repeat(99),
      date: '2027-01-08',
      game: 'cricket',
      scores: Array.from({ length: 20 }, () => ({ name: 'க'.repeat(99), points: 1e9 })),
      thanks: 'க'.repeat(999),
    })!;
    expect(full.scores).toHaveLength(mostScores);
    expect([...full.scores[0]!.name]).toHaveLength(longest.name);
    expect(packResults(full).length).toBeLessThan(longestPacked);
    expect(unpackResults(packResults(full))).toEqual(full);
  });
  it('drops what makes no sense and puts the best first', () => {
    const p = checkResults({
      title: 'Annual day',
      host: { a: 1 },
      date: '2027-13-45',
      game: 'chess',
      scores: [
        { name: 'A', points: 3 },
        { name: '', points: 9 },
        null,
        { name: 'B', points: '12' },
      ],
      thanks: 4,
      extra: '<script>',
    })!;
    expect(p).toMatchObject({ host: '', date: '', game: 'cricket', thanks: '' });
    expect(p).not.toHaveProperty('extra');
    expect(p.scores).toEqual([
      { name: 'B', points: 12 },
      { name: 'A', points: 3 },
    ]);
    expect(checkResults({ title: ' ' })).toBeNull();
    expect(checkResults('x')).toBeNull();
  });
});

describe("a teacher's questions", () => {
  it('travel in the link, without the ones that cannot be played', () => {
    for (const lang of langs)
      expect(unpackQuiz(packQuiz(sampleQuiz[lang]))).toEqual(sampleQuiz[lang]);
    const first = sampleQuiz.en.questions[0];
    const half = { title: '', questions: [first, { ask: 'x', answers: ['1'] }] };
    expect(checkQuiz(half)?.questions).toHaveLength(1);
    expect(checkQuiz({ questions: [] })).toBeNull();
    const question = { ask: 'க'.repeat(200), answers: ['க', 'ச', 'த'].map((a) => a.repeat(50)) };
    const full = checkQuiz({ title: 'க'.repeat(99), questions: Array(9).fill(question) })!;
    expect(full.questions).toHaveLength(questionsInQuiz);
    expect([...full.questions[0]!.answers[0]]).toHaveLength(longestAnswer);
    expect(unpackQuiz(packQuiz(full))).toEqual(full);
  });
  it('are told what they lack', () => {
    expect(problemOf({ ask: '', answers: ['a', 'b', 'c'] })).toBe('empty');
    expect(problemOf({ ask: 'q', answers: ['a', '', 'c'] })).toBe('answers');
    expect(problemOf({ ask: 'q', answers: ['a', 'A ', 'c'] })).toBe('same');
    expect(problemOf({ ask: 'q', answers: ['a', 'b', 'c'] })).toBeNull();
  });
  it('make a round that Brain Jump can play to its end', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = roundOf(sampleQuiz.en, seeded(seed));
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

describe('the event planner', () => {
  const wish = { place: 'celebration', youngest: 6, oldest: 10, guests: 15, hours: 2 } as const;
  it('fills the time exactly, with a game only once', () => {
    for (const youngest of [3, 6, 14, 30])
      for (const oldest of [youngest, 40, 80])
        for (const hours of [1, 1.5, 2, 3, 6])
          for (const placeId of placeIds) {
            const { parts } = planEvent({ place: placeId, youngest, oldest, guests: 9, hours });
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
    expect(planEvent(wish).needHours).toBeNull();
    const tight = planEvent({ ...wish, guests: 60, hours: 1 });
    expect(tight.each).toBeLessThan(1);
    const { needHours } = tight;
    expect(planEvent({ ...wish, guests: 60, hours: needHours! + 0.5 }).each).toBeGreaterThan(0.95);
  });
  it('gives small children no cricket, and a class Brain Jump', () => {
    const small = planEvent({ ...wish, youngest: 3, oldest: 5 });
    expect(small.parts.map((p) => p.game)).not.toContain('cricket');
    const school = planEvent({ ...wish, place: 'school' });
    expect(school.parts.map((p) => p.game)).toContain('brain-jump');
  });
  it('sends every kind of event on as something the enquiry form knows', () => {
    for (const p of placeIds) expect(rules.solutions).toContain(solutionOf[p]);
    for (const id of gameIds) expect(games[id].turn).toBeGreaterThan(0);
  });
});

describe('the weekly challenge', () => {
  it('changes on Monday, for the whole world at once', () => {
    const monday = Date.UTC(2027, 0, 4);
    expect(weekOf(Date.UTC(2026, 11, 28))).toBe(0);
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
      expect(mostIn(week)).toBeLessThanOrEqual(160);
    }
  });
  it('has the stars that the server checks itself against (node website/tools/stars.mjs)', () => {
    for (const [week, { twist, stars }] of Object.entries(starsOfWeeks)) {
      expect(twistOf(Number(week))).toBe(twist);
      expect(starsOf(Number(week))).toEqual(stars);
    }
    expect(Object.keys(starsOfWeeks)).toHaveLength(6);
  });
  it('writes down what was caught and when, so that the server comes to the same points', () => {
    for (const week of [0, 1, 2]) {
      const random = seeded(week + 5);
      const round = new WeekRound(week);
      while (!round.over)
        round.advance(
          16 + random() * 40,
          round.live.filter(() => random() < 0.05).map(({ x, y }) => ({ x, y, hand: null })),
        );
      const stars = starsOf(week);
      expect(round.caught.length).toBeGreaterThan(5);
      expect(new Set(round.caught.map(([id]) => id)).size).toBe(round.caught.length);
      let points = 0;
      let before = 0;
      for (const [id, at] of round.caught) {
        const star = stars[id]!;
        expect(Number.isInteger(at)).toBe(true);
        expect(at).toBeGreaterThanOrEqual(before);
        expect(at).toBeGreaterThan(star.from - 1);
        expect(at).toBeLessThan(star.until + 1);
        points = Math.max(0, points + worth[star.kind]);
        before = at;
      }
      expect(points).toBe(round.points);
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

describe('the ten best', () => {
  const round = { week: 0, how: 'moves', token: 't', points: 4, caught: [[0, 612]] } as const;
  const answer = (status: number, said: unknown) =>
    vi.fn<typeof fetch>(() => Promise.resolve(Response.json(said, { status })));
  const fault = (p: Promise<unknown>) => p.catch((e: unknown) => (e as EntryError).fault);
  afterEach(() => vi.unstubAllGlobals());

  it('take nicknames, not numbers or addresses', () => {
    expect(nickname('  Kavi  ')).toBe('Kavi');
    expect(nickname('மீரா')).toBe('மீரா');
    expect(nickname('Kavi 9876543210')).not.toMatch(/\d{5}/);
    expect(nickname('a@b.c<i>')).toBe('ab.ci');
    for (const good of ['Kavi', ' S.Indu ', 'மீரா', 'Team 7', 'க்ஷ்'])
      expect(nameFits(good)).toBe(true);
    for (const bad of ['', ' ', '98765 43210', 'a@b.in', 'kavi.com', 'www.x', '<b>'])
      expect(nameFits(bad)).toBe(false);
  });
  it('read only what looks like scores, ten at most', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ name: 'N' + i, points: i }));
    const list = readList([...many, null, { name: 'x' }, 7]);
    expect(list).toHaveLength(10);
    expect(list[0]).toEqual({ name: 'N13', points: 13 });
    expect(readList('no')).toEqual([]);
  });
  it('ask for a round, and send what was caught instead of the points', async () => {
    const given = answer(201, { token: 'abc' });
    vi.stubGlobal('fetch', given);
    expect(await askRound(3, 'taps')).toBe('abc');
    expect(given.mock.calls[0]![0]).toBe('/api/top10/round');
    expect(JSON.parse(given.mock.calls[0]![1]!.body as string)).toEqual({ week: 3, how: 'taps' });

    const list = answer(200, [{ name: 'Kavi', points: 1 }]);
    vi.stubGlobal('fetch', list);
    expect(await enter(round, ' Kavi ')).toEqual({
      list: [{ name: 'Kavi', points: 1 }],
      shared: true,
    });
    expect(JSON.parse(list.mock.calls[0]![1]!.body as string)).toEqual({
      token: 't',
      name: 'Kavi',
      caught: [[0, 612]],
    });
  });
  it('say why a round was not taken', async () => {
    vi.stubGlobal('fetch', answer(422, { ok: false, error: 'name' }));
    expect(await fault(enter(round, 'Kavi'))).toBe('name');
    vi.stubGlobal('fetch', answer(422, { ok: false, error: 'token' }));
    expect(await fault(enter(round, 'Kavi'))).toBe('round');
    vi.stubGlobal('fetch', answer(503, { ok: false }));
    expect(await fault(enter(round, 'Kavi'))).toBe('offline');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    expect(await fault(enter(round, 'Kavi'))).toBe('offline');
    expect(await fault(enter(round, 'a@b.in'))).toBe('name');
  });
  it('are those of this device while there is no server', async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    });
    for (const none of [
      () => Promise.reject(new TypeError('offline')),
      answer(502, 'x'),
      // Some hosts answer everything with a page.
      () => Promise.resolve(new Response('<html>')),
    ]) {
      kept.clear();
      vi.stubGlobal('fetch', none);
      expect(await askRound(0, 'moves')).toBe('');
      expect(await loadTop(0, 'moves')).toEqual({ list: [], shared: false });
      await enter({ ...round, token: '' }, 'Kavi');
      expect(await loadTop(0, 'moves')).toEqual({
        list: [{ name: 'Kavi', points: 4 }],
        shared: false,
      });
      expect((await loadTop(0, 'taps')).list).toEqual([]);
    }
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

describe('the screen in your space', () => {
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

describe('WhatsApp', () => {
  const { contact } = settings;
  afterEach(() => void (settings.contact = contact));
  it('gets a message without empty lines, whole, and no link while there is no number', () => {
    const text = message('Hello & hi', '', false, 'Day: 1/2?');
    expect(text).toBe('Hello & hi\nDay: 1/2?');
    settings.contact = { ...contact, whatsapp: '' };
    expect(whatsappLink(text)).toBe('');
    settings.contact = { ...contact, whatsapp: '919999900000' };
    const link = new URL(whatsappLink(text));
    expect(link.pathname).toBe('/919999900000');
    expect(link.searchParams.get('text')).toBe(text);
  });
});

describe('the drawn figure', () => {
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
