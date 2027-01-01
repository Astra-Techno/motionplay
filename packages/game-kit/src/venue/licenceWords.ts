/** What the staff reads about the licence. Plain English, like the rest of the settings. */
import type { Feature, LicenceKind, LicenceProblem, LicenceView } from './licence';

export const KIND_WORDS: Readonly<Record<LicenceKind, string>> = {
  demo: 'Demo',
  studio: 'Studio',
  school: 'School',
  event: 'Event',
  gaming_centre: 'Gaming centre',
};

export const FEATURE_WORDS: Readonly<Record<Feature, string>> = {
  studio_sessions: 'Paid sessions',
  billing: 'Payments and receipts',
  queue: 'Queue',
  leaderboards: 'Score boards',
  branding: 'Your name and colours',
  operator_console: 'Operator’s phone',
  multi_station: 'Several screens',
  analytics_export: 'Numbers to take away',
  school_classes: 'School classes',
  event_personalisation: 'Names for an event',
};

export const PROBLEM_WORDS: Readonly<Record<LicenceProblem, string>> = {
  not_licence: 'This is not a whole licence text. It begins with MPLIC1 and is one long line.',
  unknown_key: 'This version does not know who made this licence. Update the app first.',
  bad_signature: 'The text was changed on its way. Ask for it again.',
  newer_form: 'This licence needs a newer version. Update the app first.',
  other_device: 'This licence is for another device. Compare the device codes.',
  withdrawn: 'This licence was taken back.',
  replaced: 'A newer licence on this device has taken its place.',
  older: 'This device has a newer one already.',
  over: 'This licence has run out. Ask for a new one.',
  off: 'This version needs no licence.',
  busy: 'No answer. Try again in a moment.',
};

const DAY_MS = 86_400_000;
/** Whole days that are left, counting the one that runs. */
export const daysLeft = (until: number, now: number): number =>
  Math.max(0, Math.ceil((until - now) / DAY_MS));
const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);
export const dayWords = (at: number): string =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** A licence until midnight ends with the day before. */
const lastDay = (until: number): string => dayWords(until - 1);

/** One line for the settings page, and a title with a sentence for the licence's own page. */
export function describeLicence(
  l: LicenceView,
  now: number,
): { readonly line: string; readonly title: string; readonly text: string } {
  const left = l.until === null ? null : daysLeft(l.until, now);
  switch (l.state) {
    case 'off':
      return {
        line: 'Not needed',
        title: 'No licence needed',
        text: 'This version asks for no licence. Everything works.',
      };
    case 'demo':
      return {
        line: `Demo, ${days(left ?? 0)} left`,
        title: `Demo, ${days(left ?? 0)} left`,
        text: 'Everything works. After the demo, new paid sessions need a licence; free play goes on.',
      };
    case 'ok':
      return {
        line: l.until === null ? 'Valid' : `Valid until ${lastDay(l.until)}`,
        title: 'The licence is valid',
        text: l.until === null ? 'It has no end.' : `Until ${lastDay(l.until)}.`,
      };
    case 'grace':
      return {
        line: `Renew it: ${days(left ?? 0)} left`,
        title: `Renew the licence: ${days(left ?? 0)} left`,
        text: 'It has run out, and everything still works for these days. Players see nothing of it.',
      };
    case 'ended':
      return {
        line: 'No licence',
        title: l.number ? 'The licence has run out' : 'The demo is over',
        text: 'New paid sessions wait for a licence. Free play, and everything recorded so far, stay open.',
      };
  }
}
