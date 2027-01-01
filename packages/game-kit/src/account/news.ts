/** Announcements from the team: one at a time, each closed for good by whoever has read it. Pure. */
import { KEYS, fieldsOf, listOf, readJson, textOf, timeOf, type Store } from './keys';

export interface News {
  readonly id: string;
  readonly kind: string;
  readonly title: string;
  readonly words: string;
  readonly critical: boolean;
  readonly endsAt: number | null;
}

export const checkNews = (items: unknown): readonly News[] =>
  listOf(items)
    .slice(0, 50)
    .map((raw): News => {
      const n = fieldsOf(raw);
      return {
        id: textOf(n['id'], 40),
        kind: textOf(n['kind'], 20),
        title: textOf(n['title'], 160),
        words: textOf(n['words'], 800),
        critical: n['critical'] === true,
        endsAt: timeOf(n['endsAt']),
      };
    })
    .filter((n) => n.id && n.title);

const closedNews = (store: Store): readonly string[] =>
  listOf(readJson(store, KEYS.news)).filter((id): id is string => typeof id === 'string');

/** The one to show: an important one first. */
export function nextNews(all: readonly News[], store: Store, now: number): News | null {
  const closed = closedNews(store);
  const open = all.filter((n) => !closed.includes(n.id) && (n.endsAt === null || n.endsAt > now));
  return open.find((n) => n.critical) ?? open[0] ?? null;
}
export const closeNews = (id: string, store: Store): void =>
  store.setItem(KEYS.news, JSON.stringify([id, ...closedNews(store)].slice(0, 60)));
