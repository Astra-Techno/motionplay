/**
 * From what was heard to one command, or to none. Careful on purpose: a television talks too. The
 * whole sentence has to be a wish, not only a word of it, and where two are equally near the
 * player is asked. Pure.
 */
import type { PlayLevel } from '../player/style';
import { distance, saysNot, wordsOf } from './normalise';
import { NO, OPEN_BEFORE, OPEN_BEHIND, VOCABULARY, YES, type Meaning } from './vocabulary';

export interface SpokenGame {
  readonly id: string;
  /** Its title, and whatever else people call it, in both languages. */
  readonly names: readonly string[];
}
export type Match =
  | { readonly kind: 'command'; readonly meaning: Meaning; readonly exact: boolean }
  /** Two or three that it may have been. */
  | { readonly kind: 'unclear'; readonly options: readonly Meaning[] }
  | { readonly kind: 'none' };

const MOST_OPTIONS = 3;
/** Short words sound alike: they must be right. Longer ones may be a little off. */
const allowed = (text: string): number => {
  const n = [...text].length;
  return n < 6 ? 0 : n < 12 ? 1 : 2;
};
const flat = (words: readonly string[]): string => words.join(' ');
const form = (line: string): string => flat(wordsOf(line));
/** The recogniser writes one word as two, and two as one. */
const tight = (text: string): string => text.replaceAll(' ', '');
const keyOf = (m: Meaning): string =>
  `${m.command} ${m.context.game ?? ''} ${(m.context.level ?? '') as PlayLevel | ''}`;

interface Line {
  readonly text: string;
  readonly meaning: Meaning;
}

export function createMatcher(games: readonly SpokenGame[]) {
  const lines: Line[] = VOCABULARY.flatMap(({ command, context, lines: all }) =>
    all.map((l) => ({ text: tight(form(l)), meaning: { command, context } })),
  );
  const titles: Line[] = games.flatMap(({ id, names }) =>
    names.map((n) => ({
      text: tight(form(n)),
      meaning: { command: 'OPEN_GAME' as const, context: { game: id } },
    })),
  );
  const strip = (words: readonly string[]): string[] => {
    let w = [...words];
    for (const b of OPEN_BEFORE.map(wordsOf).sort((a, c) => c.length - a.length))
      if (b.length && w.length > b.length && b.every((x, i) => w[i] === x)) {
        w = w.slice(b.length);
        break;
      }
    for (let again = true; again;) {
      again = false;
      for (const e of OPEN_BEHIND.map(wordsOf))
        if (e.length && w.length > e.length && flat(w.slice(-e.length)) === flat(e)) {
          w = w.slice(0, -e.length);
          again = true;
        }
    }
    return w;
  };

  /** The nearest ones, and how far away. */
  function near(words: readonly string[]): { far: number; found: Meaning[] } {
    let far = Infinity;
    let found = new Map<string, Meaning>();
    const look = (said: string, all: readonly Line[]): void => {
      for (const l of all) {
        const most = Math.min(allowed(l.text), allowed(said));
        const d = said === l.text ? 0 : distance(said, l.text, most);
        if (d > most || d > far) continue;
        if (d < far) found = new Map();
        far = d;
        found.set(keyOf(l.meaning), l.meaning);
      }
    };
    const whole = tight(flat(words));
    if (!whole) return { far, found: [] };
    look(whole, lines);
    look(tight(flat(strip(words))), titles);
    return { far, found: [...found.values()] };
  }

  /** "Cricket or wall volley": both, so that one can be asked for. */
  function both(words: readonly string[]): Meaning[] {
    const at = words.findIndex((w) => w === 'or' || w === 'அல்லது');
    if (at < 1) return [];
    return [words.slice(0, at), words.slice(at + 1)].flatMap((part) => near(strip(part)).found);
  }

  return {
    /** `heard`: what it may have been, the best guess first. */
    match(heard: readonly string[]): Match {
      let best: { far: number; found: Meaning[] } = { far: Infinity, found: [] };
      for (const text of heard) {
        const words = wordsOf(text);
        if (saysNot(words)) return { kind: 'none' };
        const either = both(words);
        if (either.length > 1) return { kind: 'unclear', options: either.slice(0, MOST_OPTIONS) };
        const here = near(words);
        if (here.far < best.far) best = here;
        if (best.far === 0) break; // the first guess that is a wish word for word
      }
      const { far, found } = best;
      if (!found.length) return { kind: 'none' };
      if (found.length === 1) return { kind: 'command', meaning: found[0]!, exact: far === 0 };
      return { kind: 'unclear', options: found.slice(0, MOST_OPTIONS) };
    },
    /** To a question of ours; null: neither. */
    yesOrNo(heard: readonly string[]): boolean | null {
      const plain = (t: string): string =>
        t
          .toLowerCase()
          .normalize('NFC')
          .replace(/[^\p{L}\p{M} ]+/gu, '')
          .trim();
      const is = (all: readonly string[], t: string): boolean => {
        const said = [plain(t), flat(wordsOf(t))];
        return all.some((a) => said.includes(plain(a)) || said.includes(form(a)));
      };
      for (const t of heard) {
        if (is(NO, t)) return false;
        if (is(YES, t)) return true;
      }
      return null;
    },
  };
}
export type Matcher = ReturnType<typeof createMatcher>;
