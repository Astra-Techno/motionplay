/**
 * How far a player got in one game, in a form that joins (website/contracts/progress.json). The twin
 * of the server's website/server/app/V1/Join.php: two documents joined give the same result in any
 * order and any number of times, so nothing is overwritten and nothing counts twice. Pure.
 */
import contract from '../../../../../website/contracts/progress.json';
import { isFields, type Fields } from '../keys';

export type Choice = string | number | boolean;
export interface Pref {
  readonly v: Choice;
  readonly at: string;
}
export type Numbers = Readonly<Record<string, number>>;
export interface Doc {
  /** The higher one stays. */
  readonly best?: Numbers;
  /** The lower one stays (a time). */
  readonly low?: Numbers;
  readonly set?: Readonly<Record<string, readonly string[]>>;
  /** What each installation counted itself; the total is the sum. */
  readonly count?: Readonly<Record<string, Numbers>>;
  readonly prefs?: Readonly<Record<string, Pref>>;
}

const most = contract.limits;
const WORD = /^[A-Za-z0-9_][A-Za-z0-9 _.:/-]*$/;
const NEVER = ['__proto__', 'constructor', 'prototype'];
const AT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$/;
const isWord = (v: unknown, length: number): v is string =>
  typeof v === 'string' && v.length <= length && WORD.test(v) && !NEVER.includes(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 1e12;
const isChoice = (v: unknown): v is Choice =>
  typeof v === 'boolean' ||
  (typeof v === 'string' && v.length <= 200 && !/\p{Cc}/u.test(v)) ||
  // Smaller ones are written differently by PHP and by browsers.
  (isNumber(v) && (v === 0 || Math.abs(v) >= 0.0001));
const isPref = (v: unknown): v is Pref =>
  isFields(v) && isChoice(v['v']) && typeof v['at'] === 'string' && AT.test(v['at']);

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Names in order, each once, the first of the alphabet when there are too many; '' parts go. */
function tidy<T>(names: ReadonlyMap<string, T>, empty: (v: T) => boolean = () => false) {
  const list = [...names].filter(([, v]) => !empty(v)).sort(([a], [b]) => byText(a, b));
  return list.length ? Object.fromEntries(list.slice(0, most.names)) : undefined;
}
const words = (list: readonly string[]): readonly string[] =>
  [...new Set(list)].sort(byText).slice(0, most.setLength);
/** Of too many installations the highest stay. */
function readings(all: ReadonlyMap<string, number>): Numbers {
  const list = [...all];
  if (list.length > most.names) {
    list.sort(([a, x], [b, y]) => y - x || byText(a, b));
    list.length = most.names;
  }
  return Object.fromEntries(list.sort(([a], [b]) => byText(a, b)));
}
/** One way to write one moment: without noughts at the end of the fraction. */
const at = (v: string): string => v.replace(/(\.\d*?)0*Z$/, '$1Z').replace(/\.Z$/, 'Z');
const moment = (v: string): string => v.replace(/[Z.]/g, '').padEnd(20, '0');

function newer(a: Pref, b: Pref): Pref {
  const when = byText(moment(a.at), moment(b.at));
  return (when || byText(JSON.stringify(a.v), JSON.stringify(b.v))) >= 0 ? a : b;
}

function joinNames<T>(
  a: Readonly<Record<string, T>> | undefined,
  b: Readonly<Record<string, T>> | undefined,
  one: (v: T) => T,
  two: (x: T, y: T) => T,
): Map<string, T> {
  const out = new Map<string, T>();
  for (const side of [a, b])
    for (const [name, v] of Object.entries(side ?? {})) {
      const before = out.get(name);
      out.set(name, before === undefined ? one(v) : two(before, one(v)));
    }
  return out;
}

export function join(a: Doc, b: Doc): Doc {
  const same = <T>(v: T): T => v;
  const best = tidy(joinNames(a.best, b.best, same, Math.max));
  const low = tidy(joinNames(a.low, b.low, same, Math.min));
  const set = tidy(
    joinNames(a.set, b.set, words, (x, y) => words([...x, ...y])),
    (v) => v.length === 0,
  );
  const count = tidy(
    joinNames(
      a.count,
      b.count,
      (v) => readings(new Map(Object.entries(v))),
      (x, y) => readings(joinNames(x, y, same, Math.max)),
    ),
    (v) => Object.keys(v).length === 0,
  );
  const prefs = tidy(joinNames(a.prefs, b.prefs, (p) => ({ v: p.v, at: at(p.at) }), newer));
  return {
    ...(best ? { best } : {}),
    ...(count ? { count } : {}),
    ...(low ? { low } : {}),
    ...(prefs ? { prefs } : {}),
    ...(set ? { set } : {}),
  };
}

/** Whatever came from a server or a storage: only what keeps to the contract is left. */
export function clean(raw: unknown): Doc {
  if (!isFields(raw)) return {};
  const part = <T>(name: string, fits: (v: unknown) => T | null): Record<string, T> => {
    const from = raw[name];
    const out: Record<string, T> = {};
    if (!isFields(from)) return out;
    for (const [n, v] of Object.entries(from as Fields)) {
      const fine = isWord(n, most.nameLength) ? fits(v) : null;
      if (fine !== null) out[n] = fine;
    }
    return out;
  };
  const number = (v: unknown): number | null => (isNumber(v) ? v : null);
  return join(
    {
      best: part('best', number),
      low: part('low', number),
      set: part('set', (v) =>
        Array.isArray(v) ? v.filter((w): w is string => isWord(w, most.wordLength)) : null,
      ),
      count: part('count', (v) =>
        isFields(v)
          ? Object.fromEntries(
              Object.entries(v).filter(
                (e): e is [string, number] =>
                  isWord(e[0], most.nameLength) && isNumber(e[1]) && e[1] >= 0,
              ),
            )
          : null,
      ),
      prefs: part('prefs', (v) => (isPref(v) ? v : null)),
    },
    {},
  );
}

export const isEmpty = (d: Doc): boolean => Object.keys(d).length === 0;
export const sameDoc = (a: Doc, b: Doc): boolean =>
  JSON.stringify(join(a, {})) === JSON.stringify(join(b, {}));
export const fitsServer = (d: Doc): boolean =>
  new TextEncoder().encode(JSON.stringify(d)).length <= most.bytes;
export const total = (d: Doc, name: string): number =>
  Object.values(d.count?.[name] ?? {}).reduce((a, b) => a + b, 0);
