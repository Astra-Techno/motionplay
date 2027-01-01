import type { Store } from '../../../packages/game-kit/src/account/keys';

/** A browser's storage for tests, with everything in it open to see. */
export function memory(seed: Record<string, string> = {}): Store & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}
