/**
 * Title, description and what search engines and chats show for each page. The build writes it into the finished
 * page (`headLines`), and the running page keeps it right when somebody goes on to another one (`applyHead`).
 */
import { counted, gameAt, modeAt, released } from './catalogue';
import { businessMeta } from './content/meta/business';
import { companyMeta } from './content/meta/company';
import { guidesMeta } from './content/meta/guides';
import { homeMeta } from './content/meta/home';
import { productMeta } from './content/meta/product';
import { crumbsOf } from './crumbs';
import { inLang, langOf, langs, languages } from './i18n';
import { shareImage } from './media';
import { collected } from './seo/collect';
import { indexed, robotsOf } from './seo/indexing';
import {
  application,
  breadcrumbs,
  ids,
  inScript,
  itemList,
  organization,
  service,
  videoGame,
  webPage,
  website,
  whole,
  type Node,
  type PageType,
} from './seo/schema';
import { address, inWords, named, settings } from './settings';

export interface Meta {
  readonly title: string;
  readonly about: string;
}
/** By address, without the language. */
export type Metas = Readonly<Record<string, Meta>>;
/** Real dates only (contracts/pages.json): when a page first came online, and when its words last changed. */
export interface Dates {
  readonly published?: string;
  readonly modified?: string;
}

export function metaOf(path: string): Meta | undefined {
  const lang = langOf(path);
  const plain = inLang(path, 'en');
  const all = [homeMeta, businessMeta, productMeta, companyMeta, guidesMeta];
  const own = homeMeta[lang]['/'];
  if (plain === '/' && own)
    return {
      title: settings.seo.title[lang] || own.title,
      about: settings.seo.about[lang] || own.about,
    };
  return all.map((m) => m[lang][plain]).find(Boolean) ?? all.map((m) => m.en[plain]).find(Boolean);
}
const filled = (text: string, path: string) => counted(named(text), langOf(path));
export function titleOf(path: string): string {
  // What the owner published in the dashboard stands as it is, without the name of the brand behind it.
  const given = settings.seo.pages[path]?.title;
  if (given) return given;
  const meta = metaOf(path);
  if (!meta) return settings.brand.name;
  const title = filled(meta.title, path);
  return inLang(path, 'en') === '/'
    ? `${settings.brand.name} – ${title}`
    : title.includes(settings.brand.name)
      ? title
      : `${title} | ${settings.brand.name}`;
}
export const aboutOf = (path: string): string =>
  settings.seo.pages[path]?.about ||
  filled(metaOf(path)?.about ?? inWords(settings.brand.tagline, langOf(path)), path);

const types: Readonly<Record<string, PageType>> = {
  '/about/': 'AboutPage',
  '/contact/': 'ContactPage',
  '/experiences/': 'CollectionPage',
  '/solutions/': 'CollectionPage',
  '/guides/': 'CollectionPage',
};
/** What this page tells search engines about itself, the brand, and the thing it shows. */
export function structured(path: string, dates: Dates = {}): Node[] {
  const lang = langOf(path);
  const plain = inLang(path, 'en');
  const about = aboutOf(path);
  const meta = metaOf(path);
  const crumbs = crumbsOf(path);
  const own = collected(path);
  const out: Node[] = [organization(lang), website()];
  let main: string | undefined;

  const game = gameAt(plain);
  if (plain === '/' || plain === '/download/') {
    out.push(application(lang, about));
    main = ids.app();
  } else if (game?.status === 'released') {
    out.push(videoGame(game, lang, about));
    main = ids.game(plain);
  } else if (modeAt(plain)) {
    main = undefined;
  } else if (plain === '/experiences/') {
    const list = itemList(
      path,
      filled(meta!.title, path),
      released.map((g) => ({ path: inLang(g.path, lang), name: g.name })),
    );
    out.push(list);
    main = list['@id'];
  } else if (/^\/solutions\/.+/.test(plain)) {
    const one = service(path, lang, crumbs.at(-1)!.name, about);
    out.push(one);
    main = one['@id'];
  }
  const first = own.find((n) => n['@type'] === 'Article');
  out.splice(
    2,
    0,
    webPage({
      path,
      lang,
      type: own.some((n) => n['@type'] === 'FAQPage') ? 'FAQPage' : (types[plain] ?? 'WebPage'),
      title: titleOf(path),
      about,
      image: shareImage(path),
      ...dates,
      crumbs: crumbs.length > 1,
      main: first?.['@id'] ?? main,
    }),
  );
  if (crumbs.length > 1) out.push(breadcrumbs(path, crumbs));
  // The questions of a page belong to the page itself: one thing with one id.
  for (const n of own)
    if (n['@type'] === 'FAQPage') Object.assign(out[2]!, { mainEntity: n.mainEntity });
    else out.push(n);
  return out;
}

type Tag = readonly [
  'title' | 'meta' | 'link' | 'script',
  Readonly<Record<string, string>>,
  string?,
];
/** All that belongs to this one page, in the order in which it is written. */
export function headTags(path: string, dates: Dates = {}): Tag[] {
  const meta = metaOf(path);
  const lang = langOf(path);
  const plain = inLang(path, 'en');
  const title = titleOf(path);
  const about = aboutOf(path);
  const open = !!meta && indexed(path);
  const say = (name: string, content: string): Tag => ['meta', { name, content }];
  const show = (property: string, content: string): Tag => ['meta', { property, content }];
  const out: Tag[] = [
    ['title', {}, title],
    say('description', about),
    say('robots', robotsOf(path, !!meta)),
    show('og:type', collected(path).some((n) => n['@type'] === 'Article') ? 'article' : 'website'),
    show('og:title', title),
    show('og:description', about),
    show('og:site_name', settings.brand.name),
    show('og:locale', languages[lang].og),
    ...langs.filter((l) => l !== lang).map((l) => show('og:locale:alternate', languages[l].og)),
    say('twitter:card', 'summary_large_image'),
    say('twitter:title', title),
    say('twitter:description', about),
  ];
  if (path === '/' && settings.seo.google)
    out.push(say('google-site-verification', settings.seo.google));
  if (path === '/' && settings.seo.bing) out.push(say('msvalidate.01', settings.seo.bing));
  if (!open || !address()) return out;
  const image = shareImage(path);
  out.push(
    ['link', { rel: 'canonical', href: whole(path) }],
    // A language that may not be found leaves the group.
    ...langs
      .filter((l) => indexed(inLang(path, l)))
      .map((l): Tag => ['link', { rel: 'alternate', hreflang: l, href: whole(inLang(path, l)) }]),
    ...(indexed(plain)
      ? [['link', { rel: 'alternate', hreflang: 'x-default', href: whole(plain) }] as Tag]
      : []),
    show('og:url', whole(path)),
  );
  if (image)
    out.push(
      show('og:image', whole(image)),
      show('og:image:type', 'image/jpeg'),
      show('og:image:width', '1200'),
      show('og:image:height', '630'),
      show('og:image:alt', title),
      say('twitter:image', whole(image)),
    );
  out.push(['script', { type: 'application/ld+json' }, inScript(structured(path, dates))]);
  return out;
}

const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
/** The lines for the page's <head>, for the build. */
export const headLines = (path: string, dates?: Dates): string =>
  headTags(path, dates)
    .map(([tag, attributes, text]) => {
      const inside = Object.entries(attributes)
        .map(([k, v]) => ` ${k}="${safe(v)}"`)
        .join('');
      return text === undefined
        ? `<${tag}${inside} />`
        : `<${tag}${inside}>${tag === 'script' ? text : safe(text)}</${tag}>`;
    })
    .join('\n    ');

const mine =
  'title, meta[name=description], meta[name=robots], meta[property^="og:"], meta[name^="twitter:"], link[rel=canonical], link[rel=alternate][hreflang], script[type="application/ld+json"]';
/** The same in the running page, after a way from one page to the next. */
export function applyHead(path: string): void {
  const now = headTags(path).filter(([, a]) => !/verification|msvalidate/.test(a.name ?? ''));
  const old = document.head.querySelectorAll(mine);
  const fresh = now.map(([tag, attributes, text]) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  });
  old.forEach((e) => e.remove());
  document.head.append(...fresh);
}
