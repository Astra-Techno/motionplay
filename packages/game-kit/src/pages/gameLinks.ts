/** Addresses of game pages that keep what was asked for at the first one. */
import type { LocationQuery } from 'vue-router';

/** Options of the address line that are for the whole visit, not for one game. */
const KEPT = ['graphics', 'renderer', 'trackers', 'delegate', 'e2e'] as const;

/** `to` with the test options of the page we are on. */
export function withOptions(to: string, query: LocationQuery): string {
  const more = new URLSearchParams();
  for (const name of KEPT) {
    const value = Array.isArray(query[name]) ? query[name][0] : query[name];
    if (value) more.set(name, value);
  }
  const extra = more.toString();
  return extra ? `${to}${to.includes('?') ? '&' : '?'}${extra}` : to;
}
