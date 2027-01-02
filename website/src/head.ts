/** Title, description and what search engines and chats show for each page. */
import { businessMeta } from './content/meta/business';
import { companyMeta } from './content/meta/company';
import { homeMeta } from './content/meta/home';
import { productMeta } from './content/meta/product';
import { inLang, langOf, langs, languages } from './i18n';
import { shareImage } from './media';
import { accountPath, appPath, tvTestPath } from './nav';
import { address, companyName, inWords, named, settings } from './settings';

export interface Meta {
  readonly title: string;
  readonly about: string;
}
/** By address, without the language. */
export type Metas = Readonly<Record<string, Meta>>;

/** Pages that nobody should find by searching: about one event, or only about the visitor. */
const hidden = new Set(['/demos/party-page/', accountPath, appPath, tvTestPath]);

export function metaOf(path: string): Meta | undefined {
  const lang = langOf(path);
  const plain = inLang(path, 'en');
  const all = [homeMeta, businessMeta, productMeta, companyMeta];
  const own = homeMeta[lang]['/'];
  if (plain === '/' && own)
    return {
      title: settings.seo.title[lang] || own.title,
      about: settings.seo.about[lang] || own.about,
    };
  return all.map((m) => m[lang][plain]).find(Boolean) ?? all.map((m) => m.en[plain]).find(Boolean);
}
export function titleOf(path: string): string {
  const meta = metaOf(path);
  if (!meta) return settings.brand.name;
  return inLang(path, 'en') === '/'
    ? `${settings.brand.name}: ${named(meta.title)}`
    : `${named(meta.title)} | ${settings.brand.name}`;
}

const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The company and the site; on inner pages also the way that leads there. No invented ratings. */
export function structured(path: string): object[] {
  const lang = langOf(path);
  const at = (p: string) => address() + p;
  const site = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: companyName(),
    brand: settings.brand.name,
    url: at('/'),
    description: inWords(settings.brand.tagline, lang),
    address: { '@type': 'PostalAddress', addressLocality: settings.company.place.en },
    ...(settings.contact.email ? { email: settings.contact.email } : {}),
    ...(settings.contact.phone ? { telephone: settings.contact.phone } : {}),
    sameAs: Object.values(settings.social).filter(Boolean),
  };
  const steps = inLang(path, 'en').split('/').filter(Boolean);
  const crumbs = ['/', ...steps.map((_, i) => `/${steps.slice(0, i + 1).join('/')}/`)]
    .map((p) => ({ path: p, meta: metaOf(inLang(p, lang)) }))
    .filter((c) => c.path === '/' || c.meta);
  if (crumbs.length < 2)
    return [
      site,
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: settings.brand.name,
        url: at('/'),
        inLanguage: langs,
      },
    ];
  return [
    site,
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.path === '/' ? settings.brand.name : named(c.meta!.title),
        item: at(inLang(c.path, lang)),
      })),
    },
  ];
}

/** The lines for the page's <head>, for the build. */
export function headLines(path: string): string {
  const meta = metaOf(path);
  const lang = langOf(path);
  const title = safe(titleOf(path));
  const about = safe(named(meta?.about ?? inWords(settings.brand.tagline, lang)));
  const plain = inLang(path, 'en');
  const [first, id] = plain.split('/').filter(Boolean);
  const out = [
    `<title>${title}</title>`,
    `<meta name="description" content="${about}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${about}" />`,
    `<meta property="og:site_name" content="${safe(settings.brand.name)}" />`,
    `<meta property="og:locale" content="${languages[lang].og}" />`,
    ...langs
      .filter((l) => l !== lang)
      .map((l) => `<meta property="og:locale:alternate" content="${languages[l].og}" />`),
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...(path === '/' && settings.seo.google
      ? [`<meta name="google-site-verification" content="${safe(settings.seo.google)}" />`]
      : []),
  ];
  if (!meta || hidden.has(plain)) {
    out.push(`<meta name="robots" content="noindex, nofollow" />`);
    return out.join('\n    ');
  }
  if (address()) {
    const at = (p: string) => safe(address() + p);
    const image = shareImage(first === 'solutions' ? id : undefined);
    out.push(
      `<link rel="canonical" href="${at(path)}" />`,
      ...langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${at(inLang(path, l))}" />`),
      `<link rel="alternate" hreflang="x-default" href="${at(plain)}" />`,
      `<meta property="og:url" content="${at(path)}" />`,
      ...(image
        ? [
            `<meta property="og:image" content="${at(image)}" />`,
            `<meta property="og:image:width" content="1200" />`,
            `<meta property="og:image:height" content="630" />`,
          ]
        : []),
      ...structured(path).map(
        (s) =>
          `<script type="application/ld+json">${JSON.stringify(s).replaceAll('<', '\\u003c')}</script>`,
      ),
    );
  }
  return out.join('\n    ');
}
