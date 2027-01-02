/**
 * Everything the website may count, in one place. What is not in this table cannot be sent: `track()`
 * only takes these names and values, and `cleaned()` drops whatever does not look like a short word
 * of our own, so a name, a number or a sentence of a visitor never gets through. Explained for the
 * owner in docs/website-discovery/CONVERSION_TRACKING.md; change both together.
 */
import type { Lang } from '../i18n';
import type { Kind } from '../lib/enquiry';
import type { DemoId } from '../nav';

/** Only says which values a parameter may have. */
const word = <T extends string = string>() => '' as T;

interface Event {
  readonly params: Readonly<Record<string, string>>;
  /** At most once while a page is open. */
  readonly once?: true;
  /** Never sent, and why. */
  readonly off?: string;
}

/** A page's address, title and the page before go with every event by themselves (start.ts). */
export const events = {
  /** A page is shown, also without a new load. */
  page_view: { params: {} },
  /** A way to the app is pressed. `place`: header, footer, or the page it stood on. */
  download_click: { params: { place: word() } },
  /** The app file itself is asked for. */
  file_download: { params: { file_name: word(), file_extension: word(), place: word() } },
  /** The page of a game is shown. */
  game_view: { params: { game: word() } },
  /** A demonstration begins. Nothing is ever said about how it goes. */
  demo_start: { params: { demo: word<DemoId>() } },
  demo_complete: { params: { demo: word<DemoId>() } },
  /** The server has kept a new enquiry. */
  generate_lead: { params: { kind: word<Kind>(), solution: word() } },
  /** The same, when it asks for a demonstration. */
  demo_request: { params: { solution: word() } },
  whatsapp_click: { params: { place: word() } },
  /** The first change of a figure. */
  calculator_use: { params: {}, once: true },
  sign_up: {
    params: {},
    off: 'An account is opened on /account/, and nothing is counted there. Accounts are not open yet either.',
  },
  /** The same page in another language. */
  language_change: { params: { to: word<Lang>() } },
  /** Read down to three quarters, and open for half a minute. */
  guide_read: { params: { guide: word() }, once: true },
} as const satisfies Readonly<Record<string, Event>>;

export type EventName = keyof typeof events;
export type Given<N extends EventName> = (typeof events)[N]['params'];

/** One of our own short names: no spaces, no @, no capital letters, no telephone number. */
export const isWord = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-z0-9][a-z0-9._-]{0,39}$/.test(v) && !/\d{5}/.test(v);

/** The values that may go out with this event, or null when it may not go out at all. Pure. */
export function cleaned(
  name: string,
  given: Readonly<Record<string, unknown>>,
): Record<string, string> | null {
  const event = Object.hasOwn(events, name) ? (events as Record<string, Event>)[name] : undefined;
  if (!event || event.off) return null;
  return Object.fromEntries(
    Object.keys(event.params)
      .map((key) => [key, given[key]] as const)
      .filter((pair): pair is [string, string] => isWord(pair[1])),
  );
}
