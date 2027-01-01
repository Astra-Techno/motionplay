/**
 * Small settings on this device: reading, repairing and writing them. Nothing here ever throws: a
 * blocked, full or damaged storage gives the default back and tells a writer `false`. Pure: the
 * storage is passed in (see `local.ts` for the reactive store made of this).
 */
import '../zodConfig';
import { z } from 'zod';

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** This device's storage, or null where it is blocked or does not exist. */
export function defaultStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

/** What stands under the key, as JSON; null when there is nothing or it can't be read. */
export function readStored(key: string, store: Store | null = defaultStore()): unknown {
  try {
    return JSON.parse(store?.getItem(key) ?? 'null') as unknown;
  } catch {
    return null;
  }
}

/** False when it could not be kept (no room, or storage blocked). */
export function writeStored(
  key: string,
  value: unknown,
  store: Store | null = defaultStore(),
): boolean {
  try {
    store?.setItem(key, JSON.stringify(value));
    return store !== null;
  } catch {
    return false;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** The stored value where it is good; a damaged field alone gets its default back. */
export function repaired<T>(schema: z.ZodType<T>, raw: unknown, fallback: T): T {
  const whole = schema.safeParse(raw);
  if (whole.success) return whole.data;
  if (!(schema instanceof z.ZodObject) || !isRecord(raw)) return structuredClone(fallback);
  const fields = schema.shape as Record<string, z.ZodType>;
  const out = { ...structuredClone(fallback) } as Record<string, unknown>;
  for (const [name, field] of Object.entries(fields)) {
    const one = field.safeParse(raw[name]);
    if (one.success) out[name] = one.data;
  }
  return out as T;
}
