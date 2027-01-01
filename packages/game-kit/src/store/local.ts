/**
 * One reactive store for a few settings of this device. Reads once when it is made, repairs a
 * damaged field alone, and says whether a change could be remembered. Never throws.
 */
import { reactive } from 'vue';
import type { z } from 'zod';
import { defaultStore, readStored, repaired, writeStored, type Store } from './storage';

export { defaultStore, readStored, repaired, writeStored, type Store } from './storage';

export interface LocalStore<T extends object> {
  readonly key: string;
  /** Reactive. After changing it directly call `save()`. */
  readonly state: T;
  /** Changes some fields and keeps them. False: it works now, but could not be remembered. */
  set(change: Partial<T>): boolean;
  /** False when it could not be remembered (no room, or storage blocked). */
  save(): boolean;
  /** Reads the storage again, for example after another tab or a clean-up changed it. */
  reload(): void;
}

export function createStore<T extends object>(
  key: string,
  schema: z.ZodType<T>,
  fallback: T,
  store: Store | null = defaultStore(),
): LocalStore<T> {
  const read = (): T => repaired(schema, readStored(key, store) ?? {}, fallback);
  const state = reactive(read()) as T;
  const save = (): boolean => writeStored(key, state, store);
  return {
    key,
    state,
    save,
    set(change) {
      Object.assign(state, change);
      return save();
    },
    reload: () => void Object.assign(state, read()),
  };
}
