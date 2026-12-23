/**
 * The New Year look for party mode: which year the party welcomes and the countdown to
 * midnight. Pure: the time comes in as a Date in the device's own time zone.
 */

/** The New Year theme runs from December 20 to January 7. */
export function newYearSeason(now: Date): boolean {
  const m = now.getMonth(),
    d = now.getDate();
  return (m === 11 && d >= 20) || (m === 0 && d <= 7);
}

/** The year the party welcomes: next year in December, this year in January. */
export function partyYear(now: Date): number {
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}

/** The label on the party pill, such as "New Year party · 2027", or "Party night" off season. */
export function partyLabel(now: Date): string {
  return newYearSeason(now) ? `New Year party · ${partyYear(now)}` : 'Party night';
}

/** hh:mm:ss, or mm:ss under an hour. */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    sec = s % 60;
  const two = (v: number) => String(v).padStart(2, '0');
  return h ? `${two(h)}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`;
}

export type MidnightView =
  | {
      readonly kind: 'countdown';
      readonly label: string;
      readonly time: string;
      readonly ms: number;
    }
  | { readonly kind: 'cheers'; readonly label: string };

/** How long the screens wish everyone a happy New Year after midnight. */
export const cheersMs = 2 * 3600_000;

/**
 * The bar on the party screens: on New Year's Eve a countdown to the New Year, and for two
 * hours after midnight a happy New Year. Other evenings in the season count down to midnight
 * from 6 PM. Otherwise there is no bar (null).
 */
export function midnightView(now: Date): MidnightView | null {
  if (!newYearSeason(now)) return null;
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = next.getTime() - now.getTime();
  const sinceMidnight =
    now.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (now.getMonth() === 0 && now.getDate() === 1 && sinceMidnight < cheersMs)
    return { kind: 'cheers', label: `Happy New Year ${now.getFullYear()}!` };
  if (now.getMonth() === 11 && now.getDate() === 31)
    return { kind: 'countdown', label: 'New Year in', time: clockText(ms), ms };
  if (now.getHours() >= 18)
    return { kind: 'countdown', label: 'Midnight in', time: clockText(ms), ms };
  return null;
}
