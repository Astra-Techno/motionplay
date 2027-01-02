/** The pages of the site and where they stand in the menus. Their names are in words/ui.ts. */
export const solutionIds = [
  'schools',
  'play-areas',
  'malls',
  'events',
  'corporate',
  'home',
] as const;
export type SolutionId = (typeof solutionIds)[number];

export const partnerIds = [
  'event-partner',
  'operator',
  'distributor',
  'installation',
  'international',
] as const;
export type PartnerId = (typeof partnerIds)[number];

export const demoIds = [
  'dance',
  'gestures',
  'challenge',
  'room',
  'planner',
  'class',
  'party-page',
] as const;
export type DemoId = (typeof demoIds)[number];

export const solutionPath = (id: SolutionId) => `/solutions/${id}/`;
export const partnerPath = (id: PartnerId) => `/business/${id}/`;
export const demoPath = (id: DemoId) => `/demos/${id}/`;

/** The contact page with the form set to what the visitor pressed. */
export function contactPath(
  kind: 'demo' | 'partnership' | 'contact' | 'quote',
  solution?: string,
  /** station, arena or mega */
  setup?: string,
) {
  return `/contact/?kind=${kind}${solution ? `&solution=${solution}` : ''}${setup ? `&setup=${setup}` : ''}`;
}
/** All questions and answers; `/faq/#iphone` leads to one of them. */
export const faqPath = '/faq/';
/** The guides; each has a page beneath it. */
export const guidesPath = '/guides/';
/** The short address typed with a remote: Android gets the app file, every other device the page. */
export const appPath = '/app/';
/** What this TV's browser can do, in big words, with a report to send back. */
export const tvTestPath = '/app/tv-test/';
/** The customer's account: links to it show only while the server has accounts on. */
export const accountPath = '/account/';
/** What a deletion removes, and the deletion: an app store asks for such an address. */
export const deletePath = '/account/delete/';
/** One of the games, with a page that is built for it alone. */
export const paintPath = '/experiences/paint-your-world/';
