// @vitest-environment jsdom
/** Goals and challenges: what a round changes, the days and weeks, and that a hall keeps nothing. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { clean, fitsServer, sameDoc } from '../../packages/game-kit/src/account/progress/document';
import { ACHIEVEMENTS } from '../../packages/game-kit/src/account/progress/achievements';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { noteReport, type RoundReport } from '../../packages/game-kit/src/game/report';
import {
  bestsOf,
  emptyBook,
  gotOf,
  hasKitExtra,
  isDone,
  KEEP_SPANS,
  offerState,
  oneOf,
  pathOf,
  spanOf,
  withRound,
  type Book,
  type News,
} from '../../packages/game-kit/src/progress/book';
import {
  challengesOf,
  DAY_MINUTES,
  MOST,
  THREE_GAMES,
} from '../../packages/game-kit/src/progress/challenges';
import { spanKey } from '../../packages/game-kit/src/progress/days';
import {
  loadGoals,
  offersNow,
  roundNews,
  watchRounds,
} from '../../packages/game-kit/src/progress/live';
import {
  bookOf,
  createGoalStore,
  forgetGoals,
  GOALS_KEY,
  hasExtra,
  switchGoals,
  wear,
  wornOf,
} from '../../packages/game-kit/src/progress/store';
import type { GameGoals, GoalGame, Wishes } from '../../packages/game-kit/src/progress/types';
import { playsNow } from '../../packages/game-kit/src/progress/who';
import { forgetPlayers } from '../../packages/game-kit/src/store/players';
import type { GameInfo } from '../../packages/game-kit/src/game/types';

const words = (en: string) => ({ en, ta: `${en} ta` });
const goals: GameGoals = {
  best: { stat: 'metres', unit: words('m'), apart: ['gentle'] },
  achievements: [
    { id: 'first', name: words('First'), text: words('one'), need: { stat: 'rounds', n: 1 } },
    { id: 'coins', name: words('Coins'), text: words('50'), need: { stat: 'coins', n: 50 } },
    { id: 'ways', name: words('Ways'), text: words('2'), need: { stat: 'ways', n: 2 } },
  ],
  missions: [
    { id: 'big', text: words('20 at once'), need: { stat: 'coins', n: 20, once: true } },
    {
      id: 'clean',
      text: words('clean'),
      need: { stat: 'metres', n: 100, once: true, atMost: { stat: 'stumbles', n: 0 } },
    },
  ],
  path: [
    { id: 's1', text: words('a'), need: { stat: 'practice', n: 1 }, next: words('Easy now') },
    { id: 's2', text: words('b'), need: { stat: 'metres', n: 200, once: true } },
    {
      id: 's3',
      text: words('c'),
      need: { stat: 'metres', n: 200, once: true, levels: ['normal'] },
      next: words('Advanced now'),
    },
  ],
  challenges: [],
  extras: [{ id: 'x', name: words('X'), colour: '#fff', after: 'coins' }],
};
const report = (more: Partial<RoundReport> = {}): RoundReport => ({
  game: 'run',
  mode: 'full',
  level: 'normal',
  ended: 'done',
  score: 100,
  seconds: 60,
  stats: { metres: 100, coins: 10 },
  ...more,
});
const none = { day: [], week: [] } as const;
const NOW = new Date(2027, 0, 2, 20, 0).getTime();
function play(
  b: Book,
  r: RoundReport,
  ms = NOW,
  offers: Parameters<typeof withRound>[1]['offers'] = none,
) {
  return withRound(b, { report: r, goals, ms, offers });
}
const kinds = (news: readonly News[]) => news.map((n) => n.kind);

describe('personal bests', () => {
  it('the first round has nothing to beat, a better one is told once, an equal one is not', () => {
    let { book, news } = play(emptyBook, report());
    expect(kinds(news)).not.toContain('best');
    ({ book, news } = play(book, report({ stats: { metres: 140 } })));
    expect(news.find((n) => n.kind === 'best')).toMatchObject({ value: 140, before: 100 });
    ({ book, news } = play(book, report({ stats: { metres: 140 } })));
    expect(kinds(news)).not.toContain('best');
    expect(bestsOf(book, 'run')).toEqual([
      { name: 'b.full.normal', mode: 'full', level: 'normal', apart: [], value: 140 },
    ]);
  });

  it('adaptive, other ways and helped rounds never beat a fair one', () => {
    let { book } = play(emptyBook, report());
    for (const r of [
      report({ level: 'adaptive', stats: { metres: 900 } }),
      report({ mode: 'party', stats: { metres: 900 } }),
      report({ stats: { metres: 900, gentle: 1 } }),
    ]) {
      const next = play(book, r);
      expect(kinds(next.news)).not.toContain('best');
      book = next.book;
    }
    expect(bestsOf(book, 'run')).toHaveLength(4);
    expect(bestsOf(book, 'run')[0]!.value).toBe(100);
  });

  it('practice and rounds that were broken off never count', () => {
    const { book } = play(emptyBook, report());
    const left = play(book, report({ ended: 'left', stats: { metres: 999 } }));
    expect(left.book).toBe(book);
    expect(left.news).toEqual([]);
    const practice = play(book, report({ ended: 'practice', stats: { metres: 999, coins: 99 } }));
    expect(bestsOf(practice.book, 'run')[0]!.value).toBe(100);
    expect(isDone(practice.book, 'run', goals.missions[0]!)).toBe(false);
    expect(gotOf(practice.book, 'run', goals.achievements[1]!)).toBe(10);
  });

  it("what the game had kept before counts as the player's best", () => {
    const round = { report: report({ stats: { metres: 300 } }), goals, ms: NOW, offers: none };
    expect(kinds(withRound(emptyBook, { ...round, older: 400 }).news)).not.toContain('best');
    expect(kinds(withRound(emptyBook, { ...round, older: 200 }).news)).toContain('best');
  });

  it('a broken number breaks nothing', () => {
    const { book } = play(
      emptyBook,
      report({ stats: { metres: NaN, coins: -5 }, seconds: Infinity, score: -1 }),
    );
    expect(bestsOf(book, 'run')).toEqual([]);
    expect(JSON.stringify(book)).not.toContain('null');
  });
});

describe('goals', () => {
  it('add up over rounds, happen once, and bring their extra', () => {
    const first = play(emptyBook, report());
    expect(first.news.find((n) => n.kind === 'achievement')).toMatchObject({ id: 'first' });
    let { book } = first;
    for (let i = 0; i < 3; i++) ({ book } = play(book, report()));
    expect(gotOf(book, 'run', goals.achievements[1]!)).toBe(40);
    const there = play(book, report());
    expect(kinds(there.news)).toEqual(['achievement', 'extra']);
    expect(there.book.marks['run']!['coins']).toBe(new Date(NOW).toISOString().replace('.000', ''));
    expect(play(there.book, report()).news).toEqual([]);
  });

  it('a goal of one round does not add up, and `atMost` holds', () => {
    let { book } = play(emptyBook, report({ stats: { coins: 15, metres: 120, stumbles: 1 } }));
    ({ book } = play(book, report({ stats: { coins: 15 } })));
    expect(isDone(book, 'run', goals.missions[0]!)).toBe(false);
    expect(isDone(book, 'run', goals.missions[1]!)).toBe(false);
    ({ book } = play(book, report({ stats: { coins: 21, metres: 120, stumbles: 0 } })));
    expect(isDone(book, 'run', goals.missions[0]!)).toBe(true);
    expect(isDone(book, 'run', goals.missions[1]!)).toBe(true);
  });

  it('the path: who did a later step needs no earlier one, and an idea is given once', () => {
    const r = play(emptyBook, report({ stats: { metres: 250 } }));
    expect(pathOf(r.book, 'run', goals).map((p) => p.done)).toEqual([true, true, true]);
    expect(r.news.filter((n) => n.kind === 'step')).toMatchObject([{ id: 's3' }]);
    // Practice afterwards: no advice to try Easy.
    const later = play(r.book, report({ ended: 'practice' }));
    expect(kinds(later.news)).not.toContain('step');
    expect(pathOf(emptyBook, 'run', goals).map((p) => p.now)).toEqual([true, false, false]);
  });

  it('one thing at most is shown', () => {
    const { news } = play(emptyBook, report({ stats: { metres: 250, coins: 60 } }));
    expect(news.length).toBeGreaterThan(3);
    expect(oneOf(news)).toMatchObject({ kind: 'achievement', id: 'first' });
    expect(oneOf([])).toBeNull();
  });

  it('a game without goals keeps its best score all the same', () => {
    const r = { goals: null, ms: NOW, offers: none };
    const { book } = withRound(emptyBook, { ...r, report: report({ game: 'new-game', score: 7 }) });
    const { news } = withRound(book, { ...r, report: report({ game: 'new-game', score: 9 }) });
    expect(news).toMatchObject([{ kind: 'best', value: 9 }]);
  });
});

// ---- The eight games' own goals.
const infos = import.meta.glob<GameInfo>('../../apps/web/src/games/*/info.ts', {
  eager: true,
  import: 'default',
});
const apps = Object.entries(infos).map(([path, info]) => ({
  ...info,
  id: path.split('/').at(-2)!,
}));
const free: Wishes = { level: null, noJump: false, noSquat: false, seated: false, slower: false };
const allGames = (): Promise<readonly GoalGame[]> => loadGoals(apps);
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('challenges', () => {
  it('the same date gives the same ones everywhere, another date others', async () => {
    const games = await allGames();
    const of = (ms: number) => challengesOf('day', ms, games, free).map((o) => o.key);
    expect(of(day(2027, 1, 2, 0))).toEqual(of(day(2027, 1, 2, 23)));
    // The order of the menu changes nothing.
    expect(challengesOf('day', NOW, [...games].reverse(), free).map((o) => o.key)).toEqual(of(NOW));
    const month = Array.from({ length: 28 }, (_, i) => of(day(2027, 2, i + 1)).join());
    expect(new Set(month).size).toBeGreaterThan(20);
    for (const list of month) {
      const ids = list.split(',').map((k) => k.split(':')[0]);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(ids.length).toBeLessThanOrEqual(MOST.day);
      expect(new Set(ids).size).toBe(ids.length); // another game each
    }
  });

  it('a day takes about ten minutes', async () => {
    const games = await allGames();
    for (let i = 0; i < 60; i++) {
      const offers = challengesOf('day', day(2027, 3, i + 1), games, free);
      const minutes = offers.map(
        (o) =>
          games
            .find((g) => g.id === o.game)!
            .goals!.challenges.find((c) => `${o.game}:${c.id}` === o.key)!.minutes,
      );
      expect(minutes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(DAY_MINUTES);
    }
  });

  it('the day, the week and the year change by the local clock; a week begins on Monday', () => {
    expect(spanKey('day', day(2026, 12, 31, 23))).toBe('d2026-12-31');
    expect(spanKey('day', day(2027, 1, 1, 0))).toBe('d2027-01-01');
    for (const d of [day(2026, 12, 28, 0), day(2027, 1, 1), day(2027, 1, 3, 23)])
      expect(spanKey('week', d)).toBe('w2026-12-28');
    expect(spanKey('week', day(2027, 1, 4, 0))).toBe('w2027-01-04');
  });

  it('keep to the wishes and to the games that are here', async () => {
    const games = await allGames();
    for (let i = 1; i <= 40; i++) {
      const ms = day(2027, 4, i);
      for (const wish of ['noJump', 'noSquat', 'seated', 'slower'] as const)
        for (const o of [
          ...challengesOf('day', ms, games, { ...free, [wish]: true }),
          ...challengesOf('week', ms, games, { ...free, [wish]: true }),
        ]) {
          if (o.key === THREE_GAMES.id) continue;
          const game = games.find((g) => g.id === o.game)!;
          expect(game.suits, o.key).toContain(wish);
          const c = game.goals!.challenges.find((x) => o.key.endsWith(`:${x.id}`))!;
          expect(c.not ?? [], o.key).not.toContain(wish);
        }
      const two = games.filter((g) => ['cricket', 'paint-your-world'].includes(g.id));
      for (const o of challengesOf('week', ms, two, free))
        expect(['cricket', 'paint-your-world']).toContain(o.game);
    }
    expect(challengesOf('day', NOW, [{ id: 'new', title: 'New', goals: null }], free)).toEqual([]);
  });

  it('done is done, what was missed is gone, and a clock that jumps back gives nothing twice', () => {
    const offer = { key: 'run:c', game: 'run', text: words('30'), need: { stat: 'coins', n: 30 } };
    const offers = { day: [offer], week: [] };
    const friday = day(2027, 1, 1);
    const saturday = day(2027, 1, 2);
    let news: readonly News[];
    let { book } = play(emptyBook, report({ stats: { coins: 20 } }), friday, offers);
    expect(offerState(spanOf(book, 'day', friday), offer)).toEqual({
      done: false,
      got: 20,
      of: 30,
    });
    // The next day begins with nothing: no carry-over, and no word about the day before.
    ({ book, news } = play(book, report({ stats: { coins: 20 } }), saturday, offers));
    expect(kinds(news)).not.toContain('challenge');
    expect(offerState(spanOf(book, 'day', saturday), offer).got).toBe(20);
    ({ book, news } = play(book, report({ stats: { coins: 20 } }), saturday, offers));
    expect(news.find((n) => n.kind === 'challenge')).toMatchObject({ id: 'run:c', span: 'day' });
    // The box has lost its time and thinks it is Friday: Friday goes on where it was.
    ({ book } = play(book, report({ stats: { coins: 5 } }), friday, offers));
    expect(offerState(spanOf(book, 'day', friday), offer).got).toBe(25);
    ({ book, news } = play(book, report({ stats: { coins: 50 } }), saturday, offers));
    expect(kinds(news)).not.toContain('challenge');
    expect(offerState(spanOf(book, 'day', saturday), offer)).toEqual({
      done: true,
      got: 30,
      of: 30,
    });
    for (let i = 0; i < 40; i++) ({ book } = play(book, report(), day(2027, 5, i + 1)));
    expect(book.spans).toHaveLength(KEEP_SPANS);
  });

  it('three different games in a week; the same one again adds nothing', () => {
    const offers = {
      day: [],
      week: [{ key: THREE_GAMES.id, game: '', text: THREE_GAMES.text, need: THREE_GAMES.need }],
    };
    let book = emptyBook;
    let news: readonly News[] = [];
    for (const game of ['a', 'b', 'a', 'b'])
      ({ book, news } = play(book, report({ game }), NOW, offers));
    expect(kinds(news)).not.toContain('challenge');
    ({ news } = play(book, report({ game: 'c' }), NOW, offers));
    expect(kinds(news)).toContain('challenge');
  });
});

describe("the games' goals", () => {
  const id = /^[a-z0-9][a-z0-9-]{0,31}$/;
  it('every game has them, with both languages, and keeps to the rules', async () => {
    const games = await allGames();
    expect(games).toHaveLength(8);
    for (const game of games) {
      const g = game.goals!;
      expect(g, game.id).not.toBeNull();
      expect(g.achievements.length, game.id).toBeGreaterThanOrEqual(4);
      expect(g.achievements.length, game.id).toBeLessThanOrEqual(6);
      expect(g.missions.length, game.id).toBeGreaterThanOrEqual(3);
      expect(g.path.length, game.id).toBeGreaterThanOrEqual(3);
      const all = [...g.achievements, ...g.missions, ...g.path];
      expect(new Set(all.map((x) => x.id)).size, game.id).toBe(all.length);
      for (const x of [...all, ...g.challenges]) {
        expect(x.id, game.id).toMatch(id);
        expect(x.text.en, x.id).not.toMatch(/[஀-௿]/);
        expect(x.text.ta, x.id).toMatch(/[஀-௿]/);
        expect(x.need.n, x.id).toBeGreaterThan(0);
        // Never for strength, height, a long time or days in a row.
        expect(['power', 'seconds', 'painted', 'smashes'], x.id).not.toContain(x.need.stat);
      }
      for (const c of g.challenges) expect(['ways', 'waysWon'], c.id).not.toContain(c.need.stat);
      for (const x of g.extras ?? [])
        expect(
          g.achievements.map((a) => a.id),
          x.id,
        ).toContain(x.after);
    }
  });

  it('the codes that the accounts know are there and say the same', async () => {
    const games = await allGames();
    const has = (game: string, code: string, rounds: readonly Partial<RoundReport>[]) => {
      const { goals: own } = games.find((g) => g.id === game)!;
      let book = emptyBook;
      for (const r of rounds)
        ({ book } = withRound(book, {
          report: report({ ...r, game }),
          goals: own,
          ms: NOW,
          offers: none,
        }));
      return book.marks[game]?.[code] !== undefined;
    };
    for (const [game, rules] of Object.entries(ACHIEVEMENTS))
      for (const { code } of rules)
        expect(
          games.find((g) => g.id === game)!.goals!.achievements.map((a) => a.id),
          code,
        ).toContain(code);
    const won = (mode: string) => ({ mode, stats: { won: 1 } });
    expect(has('motion-warriors', 'first-win', [{ stats: { won: 0 } }])).toBe(false);
    expect(has('motion-warriors', 'first-win', [won('quick')])).toBe(true);
    expect(has('motion-warriors', 'ten-dodges', [{ stats: { perfectDodges: 9 } }])).toBe(false);
    expect(
      has('motion-warriors', 'ten-dodges', [
        { stats: { perfectDodges: 9 } },
        { stats: { perfectDodges: 1 } },
      ]),
    ).toBe(true);
    expect(has('motion-warriors', 'warrior-rank', [{ stats: { xp: 299 } }])).toBe(false);
    expect(has('motion-warriors', 'warrior-rank', [{ stats: { xp: 300 } }])).toBe(true);
    expect(has('ring-rivals', 'first-robot', [won('tinker')])).toBe(true);
    expect(has('ring-rivals', 'champion', ['tinker', 'volt', 'anvil'].map(won))).toBe(false);
    expect(has('ring-rivals', 'champion', [won('crown')])).toBe(true);
    const four = ['tinker', 'tinker', 'volt', 'anvil', 'crown'];
    expect(has('ring-rivals', 'all-robots', four.slice(0, 4).map(won))).toBe(false);
    expect(has('ring-rivals', 'all-robots', four.map(won))).toBe(true);
  });

  it('a full book still has the shape that the accounts join, and fits their server', async () => {
    const games = await allGames();
    for (const { id: game, goals: own } of games) {
      let book = emptyBook;
      const ways = [...Object.keys(own!.ways ?? {}), 'one', 'two'];
      for (const mode of ways)
        for (const level of ['easy', 'normal', 'advanced', 'adaptive'] as const)
          ({ book } = withRound(book, {
            report: report({
              game,
              mode,
              level,
              score: 9,
              stats: {
                metres: 9,
                bestRally: 9,
                runs: 9,
                firstTry: 4,
                bestCombo: 2,
                won: 1,
                coins: 1,
              },
            }),
            goals: own,
            ms: NOW,
            offers: none,
          }));
      const doc = book.docs[game]!;
      expect(sameDoc(clean(doc), doc), game).toBe(true);
      expect(clean(doc), game).toEqual(doc);
      expect(fitsServer(doc), game).toBe(true);
      // The adapters' own names have no dot: the two never meet in one document.
      for (const part of Object.values(doc))
        for (const name of Object.keys(part as object)) expect(name).toContain('.');
    }
  });
});

describe('the store', () => {
  const memory = (first: Record<string, string> = {}) => {
    const all = new Map(Object.entries(first));
    return {
      getItem: (k: string) => all.get(k) ?? null,
      setItem: (k: string, v: string) => void all.set(k, v),
    };
  };
  it('keeps every player apart, and one or all can be forgotten', () => {
    const disk = memory();
    const store = createGoalStore(disk);
    store.put('guest', play(emptyBook, report()).book);
    store.put('p1', play(emptyBook, report({ stats: { metres: 5 } })).book);
    const again = createGoalStore(disk);
    expect(bestsOf(again.of('guest'), 'run')[0]!.value).toBe(100);
    expect(bestsOf(again.of('p1'), 'run')[0]!.value).toBe(5);
    expect(again.of('nobody')).toEqual(emptyBook);
    again.forget('p1');
    expect(createGoalStore(disk).of('p1')).toEqual(emptyBook);
    expect(createGoalStore(disk).of('guest')).not.toEqual(emptyBook);
    again.forget();
    expect(disk.getItem(GOALS_KEY)).toBe('{"players":{}}');
  });

  it('damage in one book costs the others nothing; a full storage stops no game', () => {
    const good = play(emptyBook, report()).book;
    const store = createGoalStore(
      memory({
        [GOALS_KEY]: JSON.stringify({ players: { a: good, b: 'broken', c: { docs: 7 } } }),
      }),
    );
    expect(store.of('a')).toEqual(good);
    expect(store.of('b').marks).toEqual({});
    expect(store.of('c').docs).toEqual({});
    const full = createGoalStore({
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    });
    expect(full.put('a', good)).toBe(false);
    expect(full.of('a')).toEqual(good);
  });
});

describe('a round of a game', () => {
  let stop = (): void => undefined;
  beforeEach(async () => {
    localStorage.clear();
    forgetGoals();
    await allGames();
    stop = watchRounds(apps, () => NOW);
  });
  afterEach(() => {
    stop();
    playsNow(null);
    switchGoals(true);
    changeExhibition({ on: false });
    forgetGoals();
  });
  const over = (more: Partial<RoundReport> = {}) =>
    noteReport(report({ game: 'cricket', mode: 'six', stats: { runs: 9, balls: 6 }, ...more }));

  it('goes into the book of whoever plays', () => {
    over();
    expect(roundNews.value).toMatchObject({ game: 'cricket' });
    expect(bookOf('guest').marks['cricket']).toHaveProperty('first-over');
    playsNow('p7');
    over({ stats: { runs: 3, balls: 6 } });
    expect(bestsOf(bookOf(), 'cricket')[0]!.value).toBe(3);
    expect(bestsOf(bookOf('guest'), 'cricket')[0]!.value).toBe(9);
  });

  it('in a hall nothing of a visitor is kept or shown', () => {
    over();
    const before = localStorage.getItem(GOALS_KEY);
    changeExhibition({ on: true });
    over({ stats: { runs: 36, balls: 6, sixes: 6 } });
    expect(localStorage.getItem(GOALS_KEY)).toBe(before);
    expect(roundNews.value).toBeNull();
  });

  it('switched off it counts nothing and deletes nothing', () => {
    over();
    switchGoals(false);
    const before = localStorage.getItem(GOALS_KEY);
    over();
    expect(localStorage.getItem(GOALS_KEY)).toBe(before);
    expect(before).toContain('first-over');
  });

  it('a best that the game kept before the goals is not called new again', () => {
    localStorage.setItem('skybound.distance.v1', '500');
    const run = (metres: number) =>
      noteReport(report({ game: 'skybound', mode: 'full', stats: { metres } }));
    run(200);
    run(400);
    expect(kinds(roundNews.value!.news)).not.toContain('best');
    run(501);
    expect(kinds(roundNews.value!.news)).toContain('best');
  });

  it('"Forget all players" takes the goals with it', async () => {
    over();
    await forgetPlayers([]);
    expect(bookOf()).toEqual(emptyBook);
    expect(localStorage.getItem(GOALS_KEY)).not.toContain('first-over');
  });

  it('an extra comes with its achievement, is worn by one player, and never in a hall', async () => {
    expect(hasExtra('dance-twin', { after: 'join-in' })).toBe(false);
    noteReport(report({ game: 'dance-twin', mode: 'sunshine', stats: { joined: 10 } }));
    expect(hasExtra('dance-twin', { after: 'join-in' })).toBe(true);
    expect(hasKitExtra(bookOf(), 'frame-leaf')).toBe(true);
    expect(hasKitExtra(bookOf(), 'menu-forest')).toBe(false);
    wear('frame', 'frame-leaf');
    wear('menu', 'menu-forest'); // not earned
    await nextTick();
    expect([wornOf('frame'), wornOf('menu')]).toEqual(['frame-leaf', '']);
    playsNow('p7');
    expect(wornOf('frame')).toBe('');
    playsNow(null);
    changeExhibition({ on: true });
    expect(hasExtra('dance-twin', { after: 'join-in' })).toBe(false);
  });

  it('today is made from the games here', async () => {
    expect(offersNow(await allGames(), NOW).day.length).toBeGreaterThanOrEqual(2);
  });
});
