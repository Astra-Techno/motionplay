/** What the visitor said about being counted, kept in their own browser. The first half is pure. */
export type Choice = 'yes' | 'no';
export const place = 'site.statistics';

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const written = (choice: Choice, now: number): string =>
  JSON.stringify({ choice, on: day(now) });
/** The kept answer. After twelve months, or when it cannot be read, there is none. */
export function read(text: string | null, now: number): Choice | null {
  try {
    const kept = JSON.parse(text ?? 'null') as { choice?: unknown; on?: unknown } | null;
    if (kept?.choice !== 'yes' && kept?.choice !== 'no') return null;
    const end = new Date(`${String(kept.on)}T00:00:00Z`);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    // A date of tomorrow or later comes from a clock that was wrong.
    return now < end.getTime() && String(kept.on) <= day(now + 86_400_000) ? kept.choice : null;
  } catch {
    return null;
  }
}

/** For browsers without storage: as long as the page is open. */
let memory: string | null = null;
export function keep(choice: Choice): void {
  memory = written(choice, Date.now());
  try {
    localStorage.setItem(place, memory);
  } catch {
    /* `memory` has it. */
  }
}
export function kept(): Choice | null {
  let text = memory;
  try {
    text = localStorage.getItem(place) ?? memory;
  } catch {
    /* As above. */
  }
  return read(text, Date.now());
}
/** The browser itself says no for its owner: Global Privacy Control, or the older Do Not Track. */
export function refused(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
}
