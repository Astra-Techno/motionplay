/** Title, description and what search engines and chats show for each page. Pure. */
import { site } from '../site.config';
import { games, type GameId, type PlaceId } from './games';
import { inLang, langOf, words } from './site';

export interface Head {
  readonly title: string;
  readonly about: string;
  readonly image: string;
  /** Pages about one party are nobody else's business. */
  readonly hidden: boolean;
}

export function headFor(path: string): Head {
  const lang = langOf(path);
  const t = words[lang];
  const [first, id] = path
    .replace(/^\/ta(?=\/)/, '')
    .split('/')
    .filter(Boolean);
  const make = (title: string, about: string, image: string = games.skybound.cover): Head => ({
    title: `${title} · ${site.name}`,
    about,
    image,
    hidden: first === 'party',
  });
  switch (first) {
    case undefined:
      return { ...make('', t.meta.home), title: `${site.name}: ${t.hero.title}` };
    case 'games': {
      const g = t.game[id as GameId];
      return make(g.name, `${g.line} ${g.about}`, games[id as GameId].cover);
    }
    case 'for': {
      const p = t.place[id as PlaceId];
      return make(p.name, `${p.title}. ${p.about}`);
    }
    case 'plan':
      return make(t.plan.title, t.plan.lead);
    case 'room':
      return make(t.room.title, t.room.lead);
    case 'week':
      return make(t.week.title, t.week.lead);
    case 'party':
      return make(t.party.title, t.party.lead);
    case 'teachers':
      return make(t.teacher.title, t.teacher.lead, games['brain-jump'].cover);
    case 'privacy':
      return make(t.privacy.title, t.foot.camera);
    default:
      return { ...make(t.missing.title, t.meta.home), hidden: true };
  }
}

const safe = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The lines for the page's <head>, for the build. */
export function headLines(path: string): string {
  const h = headFor(path);
  const lang = langOf(path);
  const out = [
    `<title>${safe(h.title)}</title>`,
    `<meta name="description" content="${safe(h.about)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${safe(h.title)}" />`,
    `<meta property="og:description" content="${safe(h.about)}" />`,
    `<meta property="og:site_name" content="${safe(site.name)}" />`,
    `<meta property="og:locale" content="${lang === 'ta' ? 'ta_IN' : 'en_IN'}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (h.hidden) out.push(`<meta name="robots" content="noindex, nofollow" />`);
  if (site.address) {
    const at = (p: string) => safe(site.address + p);
    out.push(
      `<link rel="canonical" href="${at(path)}" />`,
      `<link rel="alternate" hreflang="en" href="${at(inLang(path, 'en'))}" />`,
      `<link rel="alternate" hreflang="ta" href="${at(inLang(path, 'ta'))}" />`,
      `<meta property="og:url" content="${at(path)}" />`,
      `<meta property="og:image" content="${at(h.image)}" />`,
    );
  }
  return out.join('\n    ');
}
