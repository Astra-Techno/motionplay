/**
 * That something went wrong, as one short word from the list below: never what the message said, which
 * could hold an address or a name. Something that fails in every frame counts once. Pure.
 */
export type Where = 'game' | 'stage' | 'page' | 'sync';

/** In one round, or between two. */
export const MOST_ERRORS = 3;

/** Kinds of errors that browsers themselves know. */
const KNOWN: Readonly<Record<string, string>> = {
  TypeError: 'type',
  RangeError: 'range',
  ReferenceError: 'reference',
  SyntaxError: 'syntax',
  RuntimeError: 'wasm',
  CompileError: 'wasm',
  LinkError: 'wasm',
  QuotaExceededError: 'storage_full',
  SecurityError: 'security',
  NotAllowedError: 'not_allowed',
  NotSupportedError: 'not_supported',
  InvalidStateError: 'invalid_state',
  NetworkError: 'network',
  TimeoutError: 'timeout',
  EncodingError: 'picture',
  Error: 'error',
};

/** Null: nothing went wrong, something was only stopped (by leaving a page, for example). */
export function codeOf(reason: unknown): string | null {
  const name =
    typeof reason === 'object' && reason !== null ? (reason as { name?: unknown }).name : undefined;
  if (name === 'AbortError') return null;
  return typeof name === 'string' && Object.hasOwn(KNOWN, name) ? KNOWN[name]! : 'other';
}

export function createErrorNotes(tell: (where: Where, code: string) => void) {
  let seen = new Set<string>();
  return {
    add(where: Where, code: string): void {
      const one = `${where} ${code}`;
      if (seen.size >= MOST_ERRORS || seen.has(one)) return;
      seen.add(one);
      tell(where, code);
    },
    /** A new round has begun. */
    fresh(): void {
      seen = new Set();
    },
  };
}
