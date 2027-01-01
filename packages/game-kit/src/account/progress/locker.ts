/**
 * Whose records the games have at the moment. The games keep one set on a device; here each player of
 * the family has their own, and the right one lies in the games' storage while they play. Pure:
 * storage, clock and adapters come in.
 *
 * Counters (experience, fights) come back from the server as a total of all devices. `base` is what
 * other devices brought into the number that the game shows here; only what is above it was played on
 * this device. So a total that comes from the cloud is never counted again.
 */
import { KEYS, fieldsOf, isFields, listOf, readJson, timeOf, type Store } from '../keys';
import { reached } from './achievements';
import type { Adapter, Records } from './adapters';
import {
  clean,
  fitsServer,
  isEmpty,
  join,
  sameDoc,
  total,
  type Choice,
  type Doc,
  type Pref,
} from './document';

/** Whoever plays without being one of the family's players. Never leaves the device. */
export const GUEST = 'guest';
/** Visitors of an exhibition. Never leaves the device either. */
export const HALL = 'hall';

type Docs = Record<string, Doc>;
interface Book {
  owner: string;
  /** This device's own name in the counters: random, and unknown to the account. */
  me: string;
  base: Record<string, Record<string, number>>;
  /** The choices as the games' storage held them last: only a change is a choice of this player. */
  ways: Record<string, Record<string, Choice>>;
  docs: Record<string, Docs>;
  /** What each of them has achieved: game, code, and when it was first noticed. */
  marks: Record<string, Record<string, Record<string, string>>>;
  /** Games of a player that the server has not seen in their newest form. */
  due: Record<string, string[]>;
  /** The question what to do with the guest's progress was answered. */
  asked: boolean;
}

export interface Mark {
  readonly game: string;
  readonly code: string;
  readonly at: string;
}

export interface LockerOptions {
  readonly store: Store;
  readonly adapters: readonly Adapter[];
  /** UTC in whole seconds. */
  readonly stamp: () => string;
  readonly newName: () => string;
  /** Games whose code runs in this page: they keep their records in memory. */
  readonly opened: () => ReadonlySet<string>;
}

export interface Locker {
  /** Null while this device has never kept anything for an account. */
  owner(): string | null;
  /** Takes what the games have written since. False: another tab has changed the player. */
  collect(): boolean;
  /** Puts away the records of one and brings those of another. True when the games' storage changed. */
  switchTo(owner: string): boolean;
  /** The records of whoever plays here, as the cloud has changed them, for games not opened yet. */
  bring(): void;
  /** A finished round: the best score of every game, and how many were played. */
  noteScore(game: string, score: number): void;
  /** From the server. */
  take(owner: string, game: string, doc: Doc): void;
  due(owner: string): readonly { readonly game: string; readonly data: Doc }[];
  /** The server has joined what was sent and answered with the result. */
  sent(owner: string, game: string, what: Doc, joined: Doc): void;
  docs(owner: string): Readonly<Docs>;
  /** What they have achieved. */
  marks(owner: string): readonly Mark[];
  /** From the server: the earlier time counts. */
  takeMarks(owner: string, marks: readonly Mark[]): void;
  /** The guest has made progress, and nobody has said yet whose it is. */
  hasQuestion(): boolean;
  /** `to` null: it stays with the guest. */
  answer(to: string | null): void;
  /** The account goes, and what its active player did on this device stays, as the guest's. */
  stayHere(): void;
  /** Only these players are still there. */
  keepOnly(players: readonly string[]): void;
}

/**
 * For a setting that was simply there, perhaps the game's own default: any real choice made on any
 * device is newer than this.
 */
const LONG_AGO = '2000-01-01T00:00:00Z';

const newest = (docs: Docs | undefined, game: string): Doc => docs?.[game] ?? {};

export function createLocker(o: LockerOptions): Locker {
  function load(): Book | null {
    const raw = readJson(o.store, KEYS.records);
    if (!isFields(raw) || typeof raw['owner'] !== 'string' || typeof raw['me'] !== 'string')
      return null;
    const docs: Record<string, Docs> = {};
    for (const [owner, games] of Object.entries(fieldsOf(raw['docs'])))
      docs[owner] = Object.fromEntries(
        Object.entries(fieldsOf(games)).map(([g, d]) => [g, clean(d)]),
      );
    const base: Book['base'] = {};
    for (const [game, names] of Object.entries(fieldsOf(raw['base'])))
      base[game] = Object.fromEntries(
        Object.entries(fieldsOf(names)).filter((e): e is [string, number] => Number(e[1]) > 0),
      );
    const ways = Object.fromEntries(
      Object.entries(fieldsOf(raw['ways'])).map(([game, names]) => [
        game,
        fieldsOf(names) as Record<string, Choice>,
      ]),
    );
    const due = Object.fromEntries(
      Object.entries(fieldsOf(raw['due'])).map(([owner, games]) => [
        owner,
        listOf(games).filter((g): g is string => typeof g === 'string'),
      ]),
    );
    const marks: Book['marks'] = {};
    for (const [owner, games] of Object.entries(fieldsOf(raw['marks'])))
      for (const [game, codes] of Object.entries(fieldsOf(games)))
        for (const [code, at] of Object.entries(fieldsOf(codes)))
          if (timeOf(at) !== null) ((marks[owner] ??= {})[game] ??= {})[code] = at as string;
    const { owner, me, asked } = raw as { owner: string; me: string; asked?: unknown };
    return { owner, me, base, ways, docs, marks, due, asked: asked === true };
  }
  function save(b: Book): void {
    const text = JSON.stringify({ v: 1, ...b });
    if (o.store.getItem(KEYS.records) !== text) o.store.setItem(KEYS.records, text);
  }
  const begin = (): Book => ({
    owner: GUEST,
    me: o.newName(),
    base: {},
    ways: {},
    docs: {},
    marks: {},
    due: {},
    asked: false,
  });
  const isPlayer = (owner: string): boolean => owner !== GUEST && owner !== HALL;
  const fresh = (b: Book | null): Book => b ?? begin();
  /** The player this page works for; another tab may have moved on. */
  let mine: string | null = load()?.owner ?? null;
  const elsewhere = (b: Book): boolean => (mine ??= b.owner) !== b.owner;

  function isDue(b: Book, owner: string, game: string): void {
    if (isPlayer(owner) && !b.due[owner]?.includes(game))
      b.due[owner] = [...(b.due[owner] ?? []), game];
  }
  function mark(b: Book, owner: string, game: string, code: string, at: string): boolean {
    const codes = ((b.marks[owner] ??= {})[game] ??= {});
    const before = codes[code];
    if (before !== undefined && timeOf(before)! <= timeOf(at)!) return false;
    codes[code] = at;
    return before === undefined;
  }
  /** Something has changed in this document: is a new achievement in it? The server has to hear of it. */
  function notice(b: Book, owner: string, game: string): void {
    if (owner === HALL) return;
    for (const code of reached(game, newest(b.docs[owner], game)))
      if (b.marks[owner]?.[game]?.[code] === undefined) {
        mark(b, owner, game, code, o.stamp());
        isDue(b, owner, game);
      }
  }

  function put(b: Book, owner: string, game: string, doc: Doc): void {
    const before = newest(b.docs[owner], game);
    const after = join(before, doc);
    if (sameDoc(before, after)) return;
    b.docs[owner] = { ...b.docs[owner], [game]: after };
    isDue(b, owner, game);
    notice(b, owner, game);
  }

  /** The games' own numbers as a document of this device. */
  function asDoc(b: Book, game: string, r: Records): Doc {
    const known = newest(b.docs[b.owner], game);
    const count: Record<string, Record<string, number>> = {};
    for (const [name, n] of Object.entries(r.total ?? {})) {
      const own = n - (b.base[game]?.[name] ?? 0);
      if (own > 0) count[name] = { [b.me]: own };
    }
    const prefs: Record<string, Pref> = {};
    const before = b.ways[game] ?? {};
    for (const [name, v] of Object.entries(r.prefs ?? {}))
      if (before[name] !== v && known.prefs?.[name]?.v !== v)
        prefs[name] = { v, at: before[name] === undefined ? LONG_AGO : o.stamp() };
    b.ways[game] = { ...r.prefs };
    return { best: r.best ?? {}, set: r.set ?? {}, count, prefs };
  }

  function gather(b: Book): void {
    for (const a of o.adapters) {
      const r = a.read(o.store);
      if (r) put(b, b.owner, a.game, asDoc(b, a.game, r));
    }
  }

  function lay(b: Book, games: (game: string) => boolean): void {
    for (const a of o.adapters) {
      if (!games(a.game)) continue;
      const doc = newest(b.docs[b.owner], a.game);
      const sums: Record<string, number> = {};
      const brought: Record<string, number> = {};
      for (const name of Object.keys(doc.count ?? {})) {
        sums[name] = total(doc, name);
        brought[name] = sums[name]! - (doc.count?.[name]?.[b.me] ?? 0);
      }
      const prefs = Object.fromEntries(
        Object.entries(doc.prefs ?? {}).map(([name, p]) => [name, p.v]),
      );
      a.write(o.store, { best: doc.best ?? {}, set: doc.set ?? {}, total: sums, prefs });
      b.base[a.game] = brought;
      b.ways[a.game] = { ...a.read(o.store)?.prefs };
    }
  }
  const closed = (game: string): boolean => !o.opened().has(game);

  return {
    owner: () => load()?.owner ?? null,
    collect() {
      const b = load();
      if (!b) return true; // nothing was ever kept: the games' own storage is enough
      if (elsewhere(b)) return false;
      gather(b);
      save(b);
      return true;
    },
    switchTo(owner) {
      const before = load();
      if (!before && owner === GUEST) return false;
      const b = fresh(before);
      mine = owner;
      if (b.owner === owner) return false;
      gather(b);
      b.owner = owner;
      lay(b, () => true);
      save(b);
      return true;
    },
    bring() {
      const b = load();
      if (!b || elsewhere(b) || !isPlayer(b.owner)) return;
      gather(b);
      lay(b, closed);
      save(b);
    },
    noteScore(game, score) {
      const b = fresh(load());
      if (elsewhere(b)) return;
      const rounds = (newest(b.docs[b.owner], game).count?.['rounds']?.[b.me] ?? 0) + 1;
      put(b, b.owner, game, {
        ...(score > 0 ? { best: { score } } : {}),
        count: { rounds: { [b.me]: rounds } },
      });
      save(b);
    },
    take(owner, game, doc) {
      const b = fresh(load());
      const before = newest(b.docs[owner], game);
      const theirs = clean(doc);
      const after = join(before, theirs);
      b.docs[owner] = { ...b.docs[owner], [game]: after };
      // What the server has not: that is still to be sent.
      if (sameDoc(after, theirs)) b.due[owner] = (b.due[owner] ?? []).filter((g) => g !== game);
      notice(b, owner, game);
      save(b);
    },
    due(owner) {
      const b = load();
      return (b?.due[owner] ?? [])
        .map((game) => ({ game, data: newest(b!.docs[owner], game) }))
        .filter(({ data }) => !isEmpty(data) && fitsServer(data));
    },
    sent(owner, game, what, joined) {
      const b = load();
      if (!b) return;
      const now = newest(b.docs[owner], game);
      b.docs[owner] = { ...b.docs[owner], [game]: join(now, clean(joined)) };
      // Something may have been played while it was on its way.
      if (sameDoc(now, what)) b.due[owner] = (b.due[owner] ?? []).filter((g) => g !== game);
      notice(b, owner, game);
      save(b);
    },
    docs: (owner) => load()?.docs[owner] ?? {},
    marks: (owner) =>
      Object.entries(load()?.marks[owner] ?? {}).flatMap(([game, codes]) =>
        Object.entries(codes).map(([code, at]) => ({ game, code, at })),
      ),
    takeMarks(owner, marks) {
      const b = load();
      if (!b || !marks.length) return;
      for (const m of marks) if (timeOf(m.at) !== null) mark(b, owner, m.game, m.code, m.at);
      save(b);
    },
    hasQuestion() {
      const b = load();
      if (b?.asked) return false;
      const look = fresh(b);
      if (look.owner === GUEST) gather(look);
      return Object.values(look.docs[GUEST] ?? {}).some(
        (d) => d.best !== undefined || d.set !== undefined || d.count !== undefined,
      );
    },
    answer(to) {
      const b = fresh(load());
      if (elsewhere(b)) return;
      gather(b);
      b.asked = true;
      if (to !== null) {
        // What the guest achieved keeps its day.
        for (const [game, codes] of Object.entries(b.marks[GUEST] ?? {}))
          for (const [code, at] of Object.entries(codes))
            if (mark(b, to, game, code, at)) isDue(b, to, game);
        delete b.marks[GUEST];
        for (const [game, doc] of Object.entries(b.docs[GUEST] ?? {})) {
          const theirs = newest(b.docs[to], game);
          // Both were counted on this device: here they add up, where two readings would not.
          const count: Record<string, Record<string, number>> = {};
          for (const [name, n] of Object.entries(doc.count ?? {}))
            count[name] = { [b.me]: (n[b.me] ?? 0) + (theirs.count?.[name]?.[b.me] ?? 0) };
          // A choice made by a guest never replaces one that the player made, here or elsewhere.
          const prefs = Object.fromEntries(
            Object.entries(doc.prefs ?? {}).map(([name, p]) => [name, { v: p.v, at: LONG_AGO }]),
          );
          put(b, to, game, { ...doc, count, prefs });
        }
        delete b.docs[GUEST];
        if (b.owner === GUEST || b.owner === to) lay(b, () => true);
      }
      save(b);
    },
    stayHere() {
      const b = load();
      if (!b || elsewhere(b)) return;
      gather(b);
      if (isPlayer(b.owner)) {
        for (const [game, codes] of Object.entries(b.marks[b.owner] ?? {}))
          for (const [code, at] of Object.entries(codes)) mark(b, GUEST, game, code, at);
        for (const [game, doc] of Object.entries(b.docs[b.owner] ?? {})) {
          const guest = newest(b.docs[GUEST], game);
          const count = Object.fromEntries(
            Object.keys(doc.count ?? {}).map((name) => [
              name,
              { [b.me]: total(doc, name) + total(guest, name) },
            ]),
          );
          put(b, GUEST, game, { ...doc, count });
        }
        b.owner = mine = GUEST;
        lay(b, () => true);
      }
      b.docs = Object.fromEntries(
        Object.entries(b.docs).filter(([owner]) => owner === GUEST || owner === HALL),
      );
      b.marks = Object.fromEntries(Object.entries(b.marks).filter(([owner]) => owner === GUEST));
      b.due = {};
      save(b);
    },
    keepOnly(players) {
      const b = load();
      if (!b) return;
      const stays = (owner: string): boolean => !isPlayer(owner) || players.includes(owner);
      if (!stays(b.owner)) {
        // They are gone: the guest's own records come back.
        b.owner = mine = GUEST;
        lay(b, () => true);
      }
      b.docs = Object.fromEntries(Object.entries(b.docs).filter(([owner]) => stays(owner)));
      b.marks = Object.fromEntries(Object.entries(b.marks).filter(([owner]) => stays(owner)));
      b.due = Object.fromEntries(Object.entries(b.due).filter(([owner]) => stays(owner)));
      save(b);
    },
  };
}
