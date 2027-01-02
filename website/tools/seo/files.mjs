// robots.txt, the site map, and when a page last changed. Used by tools/build.mjs and the checks.
import { createHash } from 'node:crypto';

/**
 * The services that collect pages to train AI models, by the names in their own documentation (read on 2 January
 * 2027, docs/website-discovery/CRAWLER_POLICY.md). Search engines and the robots that fetch a page because somebody
 * asked for it are not here: they stay welcome whatever is set.
 */
export const trainers = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
  'Amazonbot',
];

/** A robot with a group of its own reads only that one, so every group carries all its lines. */
export function robots({ site, closed, training }) {
  const shut = closed.map((p) => `Disallow: ${p}`);
  return [
    'User-agent: *',
    ...shut,
    ...(training === 'block'
      ? ['', ...trainers.map((t) => `User-agent: ${t}`), 'Disallow: /']
      : []),
    ...(site ? ['', `Sitemap: ${site}/sitemap.xml`] : []),
    '',
  ].join('\n');
}

export function siteMap({ site, pages, langs, inLang, dates }) {
  const at = (p) => `${site}${p}`;
  const open = new Set(pages);
  const rows = pages.map((p) => {
    // A language that may not be found is not named either, as in src/head.ts.
    const others = [...langs.map((l) => [l, inLang(p, l)]), ['x-default', inLang(p, 'en')]]
      .filter(([, to]) => open.has(to))
      .map(([l, to]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${at(to)}"/>`);
    const day = dates[p]?.modified;
    return `  <url><loc>${at(p)}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}${others.join('')}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

/** What a reader finds on a page, without menu and foot, as a short mark: another mark, other words. */
export function textOf(page) {
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(page)?.[1] ?? page;
  const words = main
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(words).digest('hex').slice(0, 12);
}
export const dateOf = (row, mark) =>
  row && row.words === mark ? { published: row.published, modified: row.modified } : undefined;
