// Types for scripts/licence/issue.mjs, for the tests.
export interface IssuedLicence {
  licence: string;
  until: number | null;
  [field: string]: unknown;
}
export function makeLicence(args: object, entries: readonly object[], now: number): IssuedLicence;
