/**
 * When the menu may ask "Did you have a WOW moment?": after enough rounds, never in the first
 * minutes, at most once in so many days, and only when somebody has just played. Pure.
 */
import { fieldsOf, readJson, type Store } from '../account/keys';

export interface PromptRules {
  readonly days: number;
  readonly rounds: number;
}
export interface Prompt {
  /** A round was played to its end. */
  played(game: string): void;
  /** The game to ask about; null: not now. */
  due(rules: PromptRules): string | null;
  /** It was asked, whatever came of it. */
  asked(): void;
}

const DAY_MS = 86_400_000;

export function createPrompt(store: Store, key: string, now: () => number): Prompt {
  /** In this visit only: whoever comes back tomorrow is not asked about yesterday. */
  let last: string | null = null;
  const read = (): { rounds: number; askedAt: number } => {
    const k = fieldsOf(readJson(store, key));
    const n = (v: unknown): number => (typeof v === 'number' && v > 0 ? v : 0);
    return { rounds: n(k['rounds']), askedAt: n(k['askedAt']) };
  };
  const write = (rounds: number, askedAt: number): void =>
    store.setItem(key, JSON.stringify({ rounds, askedAt }));
  return {
    played(game) {
      last = game;
      const k = read();
      write(Math.min(1000, k.rounds + 1), k.askedAt);
    },
    due(rules) {
      if (!last) return null;
      const k = read();
      if (k.rounds < rules.rounds) return null;
      const since = now() - k.askedAt;
      // A clock that was set back must not ask again and again.
      if (k.askedAt && since < rules.days * DAY_MS) return null;
      return last;
    },
    asked() {
      last = null;
      write(read().rounds, now());
    },
  };
}
