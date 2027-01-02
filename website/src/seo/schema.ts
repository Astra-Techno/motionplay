/**
 * Structured data (schema.org) in typed parts that point to one another by `@id`. Every value comes from the
 * settings, the catalogue or the words of the page. There are no ratings, prices of licences, awards or street
 * addresses here, because there are none to tell. What each type is for: docs/website-discovery/STRUCTURED_DATA.md.
 */
import app from '../../contracts/app.json';
import filmFacts from '../../contracts/films.json';
import type { Game } from '../catalogue';
import { inLang, languages, type Lang, type Local } from '../i18n';
import { film, picture } from '../media';
import { address, companyName, inWords, named, settings } from '../settings';

export interface Node {
  '@type': string | readonly string[];
  '@id'?: string;
  [key: string]: unknown;
}
/** A whole address: search engines do not take half ones here. */
export const whole = (path: string): string =>
  /^https?:/.test(path) ? path : address() + (path.startsWith('/') ? path : `/${path}`);
export const ids = {
  organization: () => whole('/#organization'),
  website: () => whole('/#website'),
  app: () => whole('/#app'),
  page: (path: string) => whole(path) + '#page',
  crumbs: (path: string) => whole(path) + '#breadcrumb',
  game: (path: string) => whole(inLang(path, 'en')) + '#game',
};
const point = (id: string) => ({ '@id': id });

/** The sentence that says what it is, the same everywhere (docs/website-discovery/BRAND_ENTITY.md). */
export const whatItIs: Local<string> = {
  en: '{brand} is a camera-based motion gaming platform that enables players to control interactive games through body movements instead of handheld controllers.',
  ta: '{brand} என்பது கேமராவால் இயங்கும் உடலசைவு விளையாட்டுத் தளம்; கையில் பிடிக்கும் கன்ட்ரோலர் இல்லாமல், உடல் அசைவுகளாலேயே விளையாட்டுகளை இயக்கலாம்.',
};

export function organization(lang: Lang): Node {
  const { email, phone } = settings.contact;
  const same = Object.values(settings.social).filter(Boolean);
  return {
    '@type': 'Organization',
    '@id': ids.organization(),
    name: companyName(),
    url: whole('/'),
    logo: { '@type': 'ImageObject', url: whole('/icon-512.png'), width: 512, height: 512 },
    description: named(whatItIs[lang]),
    slogan: inWords(settings.brand.tagline, lang),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Sivakasi',
      addressRegion: 'Tamil Nadu',
      addressCountry: 'IN',
    },
    ...(email || phone
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'sales',
            ...(email ? { email } : {}),
            ...(phone ? { telephone: phone } : {}),
            url: whole(inLang('/contact/', lang)),
            availableLanguage: ['en', 'ta'],
          },
        }
      : {}),
    ...(same.length ? { sameAs: same } : {}),
  };
}
export const website = (): Node => ({
  '@type': 'WebSite',
  '@id': ids.website(),
  name: settings.brand.name,
  url: whole('/'),
  inLanguage: Object.keys(languages),
  publisher: point(ids.organization()),
});

export type PageType = 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage' | 'FAQPage';
export interface PageFacts {
  readonly path: string;
  readonly lang: Lang;
  readonly type: PageType;
  readonly title: string;
  readonly about: string;
  readonly image?: string;
  readonly published?: string;
  readonly modified?: string;
  readonly crumbs: boolean;
  /** What the page is about, when that stands beside it. */
  readonly main?: string;
}
export const webPage = (p: PageFacts): Node => ({
  '@type': p.type,
  '@id': ids.page(p.path),
  url: whole(p.path),
  name: p.title,
  description: p.about,
  inLanguage: p.lang,
  isPartOf: point(ids.website()),
  publisher: point(ids.organization()),
  ...(p.image ? { primaryImageOfPage: { '@type': 'ImageObject', url: whole(p.image) } } : {}),
  ...(p.published ? { datePublished: p.published } : {}),
  ...(p.modified ? { dateModified: p.modified } : {}),
  ...(p.crumbs ? { breadcrumb: point(ids.crumbs(p.path)) } : {}),
  ...(p.main ? { mainEntity: point(p.main) } : {}),
});
export const breadcrumbs = (
  path: string,
  list: readonly { path: string; name: string }[],
): Node => ({
  '@type': 'BreadcrumbList',
  '@id': ids.crumbs(path),
  itemListElement: list.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: whole(c.path),
  })),
});

/** Free for players today (contracts/app-settings.json, `all_games_free`). Commercial use is agreed separately. */
const freeToday = (lang: Lang) => ({
  '@type': 'Offer',
  price: '0',
  priceCurrency: 'INR',
  url: whole(inLang('/download/', lang)),
});
/** The number of the version is not here: the page adds it from the newest build (`withVersion`). */
export const application = (lang: Lang, description: string): Node => ({
  '@type': ['MobileApplication', 'SoftwareApplication'],
  '@id': ids.app(),
  name: settings.download.app || settings.brand.name,
  description,
  applicationCategory: 'GameApplication',
  operatingSystem: 'Android 8.0 or newer',
  softwareRequirements:
    'Android TV, Android TV box, phone or tablet with an ARM processor and a camera; a TV can use an Android phone as its camera over the same Wi-Fi',
  url: whole(inLang('/download/', lang)),
  downloadUrl: whole(app.url),
  installUrl: whole(inLang('/download/', lang)),
  inLanguage: ['en', 'ta'],
  isAccessibleForFree: true,
  offers: freeToday(lang),
  publisher: point(ids.organization()),
  ...(picture('skybound', 1600) ? { screenshot: whole(picture('skybound', 1600)!.src) } : {}),
});
/** In the running page, once the server has said which build is the newest: never an old number. */
export const withVersion = (node: Node, version: string, size: number): Node => ({
  ...node,
  softwareVersion: version,
  fileSize: `${Math.round(size / 1024 / 1024)} MB`,
});

export const videoGame = (game: Game, lang: Lang, description: string): Node => ({
  '@type': ['VideoGame', 'MobileApplication'],
  '@id': ids.game(game.path),
  name: game.name,
  description,
  url: whole(inLang(game.path, lang)),
  genre: game.genre,
  applicationCategory: 'GameApplication',
  operatingSystem: 'Android 8.0 or newer',
  gamePlatform: ['Android TV', 'Android'],
  playMode: 'https://schema.org/SinglePlayer',
  numberOfPlayers: { '@type': 'QuantitativeValue', value: game.players },
  inLanguage: game.screen,
  isPartOf: point(ids.app()),
  isAccessibleForFree: true,
  offers: freeToday(lang),
  publisher: point(ids.organization()),
  ...(game.ages
    ? {
        audience: {
          '@type': 'PeopleAudience',
          suggestedMinAge: game.ages[0],
          suggestedMaxAge: game.ages[1],
        },
      }
    : {}),
  ...(game.film && picture(game.film, 1600) ? { image: whole(picture(game.film, 1600)!.src) } : {}),
  ...(game.film && film(game.film) ? { trailer: video(game.film, game.name, description) } : {}),
});

const facts = filmFacts.films as Readonly<Record<string, { seconds: number; online: string }>>;
/** A film in `media/`. Its length and the day it came online are measured, not guessed (contracts/films.json). */
export function video(name: string, title: string, description: string): Node | undefined {
  const src = film(name);
  const still = picture(name, 1600)?.src;
  const known = facts[name];
  if (!src || !still || !known) return undefined;
  return {
    '@type': 'VideoObject',
    name: title,
    description,
    thumbnailUrl: whole(still),
    contentUrl: whole(src),
    uploadDate: known.online,
    duration: `PT${Math.round(known.seconds)}S`,
  };
}

export const service = (path: string, lang: Lang, name: string, description: string): Node => ({
  '@type': 'Service',
  '@id': whole(path) + '#service',
  name,
  description,
  serviceType: name,
  url: whole(path),
  provider: point(ids.organization()),
  availableChannel: {
    '@type': 'ServiceChannel',
    serviceUrl: whole(inLang('/contact/', lang)),
  },
});
export const itemList = (
  path: string,
  name: string,
  items: readonly { path: string; name: string }[],
): Node => ({
  '@type': 'ItemList',
  '@id': whole(path) + '#list',
  name,
  numberOfItems: items.length,
  itemListElement: items.map((i, n) => ({
    '@type': 'ListItem',
    position: n + 1,
    name: i.name,
    url: whole(i.path),
  })),
});
/** Only for the page whose whole purpose is its questions, and only with the words that stand there. */
export const questions = (list: readonly { q: string; a: string }[]) =>
  list.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  }));
export const article = (a: {
  path: string;
  lang: Lang;
  title: string;
  about: string;
  image?: string;
  published: string;
  modified: string;
  section?: string;
}): Node => ({
  '@type': 'Article',
  '@id': whole(a.path) + '#article',
  headline: a.title,
  description: a.about,
  inLanguage: a.lang,
  datePublished: a.published,
  dateModified: a.modified,
  ...(a.section ? { articleSection: a.section } : {}),
  ...(a.image ? { image: whole(a.image) } : {}),
  author: point(ids.organization()),
  publisher: point(ids.organization()),
  mainEntityOfPage: point(ids.page(a.path)),
});

/** One block for a page. `<` is written so that no text can end the block. */
export const inScript = (nodes: readonly Node[]): string =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c');
