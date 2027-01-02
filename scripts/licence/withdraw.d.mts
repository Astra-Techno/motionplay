// Types for scripts/licence/withdraw.mjs, for the tests.
export function makeList(
  numbers: string,
  entries: readonly object[],
  now: number,
): { v: number; issuedAt: number; withdrawn: string[] };
