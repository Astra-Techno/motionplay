/** The games played last on this device, newest first. Only their ids are kept. */
export const RECENT_KEY = 'motionplay.recent.v1';
const KEEP = 5;

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

export function recentGames(store: Store | null = defaultStore()): readonly string[] {
  try {
    const ids: unknown = JSON.parse(store?.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === 'string').slice(0, KEEP)
      : [];
  } catch {
    return [];
  }
}

export function notePlayed(id: string, store: Store | null = defaultStore()): void {
  try {
    const rest = recentGames(store).filter((other) => other !== id);
    store?.setItem(RECENT_KEY, JSON.stringify([id, ...rest].slice(0, KEEP)));
  } catch {
    /* quota or blocked storage: remembering is optional */
  }
}
