/**
 * The released games, the one place where the website knows what there is: pages, lists, counts, structured data
 * and llms.txt all ask here. The ids are those of the app (contracts/games.json; tests/unit/websiteCatalogue.test.ts
 * holds them and the names together). What is said about a game is in content/, by language. Before a fact is
 * changed here it has to be true in apps/web/src/games/<id>.
 */
import type { Lang, Local } from './i18n';

export type GroupId = 'sports' | 'adventure' | 'learning' | 'entertainment' | 'art';
export interface Game {
  readonly id: string;
  /** The name that the app shows: the same in every language. */
  readonly name: string;
  readonly path: string;
  readonly group: GroupId;
  /** In the app that everybody can download, or still to come: then no page may call it available. */
  readonly status: 'released' | 'planned';
  /** The month in which it came into the app for everybody (PROGRESS.md). */
  readonly since: '2026-12' | '2027-01';
  /** What is known from real devices. `owner`: an earlier version, by the owner, on a real TV and phone. */
  readonly tried: 'owner' | 'computer';
  /** For schema.org, in English. */
  readonly genre: readonly string[];
  /** Words on the screen, and the voice of the device. */
  readonly screen: readonly Lang[];
  readonly voice: readonly Lang[];
  /** At the same time. In every game one person plays; some have turns with names. */
  readonly players: 1;
  readonly turns: boolean;
  readonly seated: boolean;
  /** Only where the game itself has age groups. */
  readonly ages?: readonly [number, number];
  /** A film in `media/` that was recorded in the game. */
  readonly film?: string;
}
const at = (id: string) => `/experiences/${id}/`;
const both = ['en', 'ta'] as const;

/** In the order of the website: what people understand from a distance stands first. */
export const games = [
  {
    id: 'skybound',
    name: 'Skybound',
    path: at('skybound'),
    group: 'adventure',
    status: 'released',
    since: '2026-12',
    tried: 'owner',
    genre: ['Adventure', 'Endless runner'],
    screen: ['en'],
    voice: both,
    players: 1,
    turns: true,
    seated: false,
    film: 'skybound',
  },
  {
    id: 'cricket',
    name: 'Six Ball Challenge',
    path: at('cricket'),
    group: 'sports',
    status: 'released',
    since: '2026-12',
    tried: 'owner',
    genre: ['Sports', 'Cricket'],
    screen: ['en'],
    voice: both,
    players: 1,
    turns: false,
    seated: false,
    film: 'cricket',
  },
  {
    id: 'wall-volley',
    name: 'Wall Volley',
    path: at('wall-volley'),
    group: 'sports',
    status: 'released',
    since: '2026-12',
    tried: 'owner',
    genre: ['Sports', 'Volleyball'],
    screen: ['en'],
    voice: both,
    players: 1,
    turns: true,
    seated: false,
    film: 'wall-volley',
  },
  {
    id: 'ring-rivals',
    name: 'Ring Rivals',
    path: at('ring-rivals'),
    group: 'sports',
    status: 'released',
    since: '2027-01',
    tried: 'computer',
    genre: ['Sports', 'Boxing'],
    screen: ['en'],
    voice: [],
    players: 1,
    turns: false,
    seated: false,
    film: 'ring-rivals',
  },
  {
    id: 'motion-warriors',
    name: 'Motion Warriors',
    path: at('motion-warriors'),
    group: 'adventure',
    status: 'released',
    since: '2027-01',
    tried: 'computer',
    genre: ['Action', 'Fighting'],
    screen: both,
    voice: both,
    players: 1,
    turns: false,
    seated: true,
    film: 'motion-warriors',
  },
  {
    id: 'brain-jump',
    name: 'Brain Jump',
    path: at('brain-jump'),
    group: 'learning',
    status: 'released',
    since: '2026-12',
    tried: 'computer',
    genre: ['Educational', 'Quiz'],
    screen: both,
    voice: both,
    players: 1,
    turns: false,
    seated: true,
    ages: [3, 10],
    film: 'brain-jump',
  },
  {
    id: 'dance-twin',
    name: 'Dance Twin',
    path: at('dance-twin'),
    group: 'entertainment',
    status: 'released',
    since: '2026-12',
    tried: 'computer',
    genre: ['Dance', 'Music'],
    screen: ['en'],
    voice: both,
    players: 1,
    turns: false,
    seated: false,
    film: 'dance-twin',
  },
  {
    id: 'paint-your-world',
    name: 'Paint Your World',
    path: at('paint-your-world'),
    group: 'art',
    status: 'released',
    since: '2027-01',
    tried: 'computer',
    genre: ['Art', 'Creative'],
    screen: both,
    voice: both,
    players: 1,
    turns: false,
    seated: true,
    film: 'paint-world',
  },
] as const satisfies readonly Game[];
export type CatalogueId = (typeof games)[number]['id'];

/** Parts of a game with a page of their own: never counted as games. */
export const modes = [
  {
    id: 'dance-studio',
    name: 'Dance Twin Studio',
    path: at('dance-studio'),
    of: 'dance-twin' satisfies CatalogueId,
    film: 'dance-studio',
  },
] as const;

export const released: readonly Game[] = games.filter((g: Game) => g.status === 'released');
export const gameAt = (path: string): Game | undefined => games.find((g) => g.path === path);
export const modeAt = (path: string) => modes.find((m) => m.path === path);
export const gameOf = (id: CatalogueId): Game => games.find((g) => g.id === id)!;

/** `{games}` and `{Games}` in the words: how many there are, so that no text can go out of date. */
const numbers: Local<readonly string[]> = {
  en: 'no one two three four five six seven eight nine ten eleven twelve'.split(' '),
  ta: 'பூஜ்ஜியம் ஒரு இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பத்து பதினொரு பன்னிரண்டு'.split(' '),
};
export function counted(text: string, lang: Lang): string {
  const word = numbers[lang][released.length] ?? String(released.length);
  return text
    .replaceAll('{games}', word)
    .replaceAll('{Games}', word.charAt(0).toUpperCase() + word.slice(1));
}
