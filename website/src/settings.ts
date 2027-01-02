/** The brand, contact and other settings: baked in by the build, then freshened by the server. */
import { reactive, ref } from 'vue';
import { site } from '../site.config';
import type { Lang, Local } from './i18n';

export const currencies = ['INR', 'USD', 'GBP', 'EUR', 'AUD'] as const;
export type Currency = (typeof currencies)[number];
export type Money = Partial<Record<Currency, Record<string, Record<string, number>>>>;

export interface PageWords {
  title?: string;
  about?: string;
  /** The address of a picture of this build. */
  image?: string;
  hidden?: boolean;
}

export interface SiteSettings {
  brand: {
    name: string;
    logo: string | null;
    domain: string;
    tagline: Local<string>;
    colours: { accent: string; accent2: string };
  };
  company: { name: string; founder: string; place: Local<string> };
  contact: { email: string; phone: string; whatsapp: string };
  social: Record<'linkedin' | 'youtube' | 'instagram' | 'facebook' | 'x', string>;
  currency: Currency;
  download: { url: string; version: string; preview: boolean; app: string };
  legalReviewed: boolean;
  hiddenCategories: string[];
  calculator: Money;
  /**
   * The front page in search results; empty: the website's own words. `google` and `bing` prove the owner.
   * `training`: whether robots.txt lets services collect the site to train AI models. Being found by search
   * and by AI answers does not depend on it (docs/website-discovery/CRAWLER_POLICY.md).
   */
  seo: {
    title: Local<string>;
    about: Local<string>;
    google: string;
    bing: string;
    training: 'allow' | 'block';
    /**
     * Only from the running server, by address: what the owner published in the dashboard for single pages. The
     * finished pages hold the same already (server/app/Seo/Publisher.php); this is for the way from one to the next.
     */
    pages: Record<string, PageWords>;
  };
  /**
   * Visitor statistics: the ID of Google Analytics, or of a Tag Manager that holds it. Without one
   * nothing is loaded, asked or sent (src/analytics/base.ts).
   */
  analytics: { ga4: string; gtm: string };
  packages: Partial<Record<'station' | 'arena' | 'mega', Record<string, string>>>;
  clips: { file: string; poster: string; words: Local<string> }[];
  /** Only the running server says that accounts are open: a built page never does. */
  accounts: { on: boolean };
}

type Plain = Record<string, unknown>;
const plain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Lays an answer over the settings. Only parts that exist and are of the same kind count, and an
 * empty text means "not set"; so a strange answer can never break a page. Pure.
 */
export function layOver<T>(base: T, over: unknown, open = false): T {
  if (!plain(base) || !plain(over)) return base;
  const out: Plain = { ...base };
  for (const [key, value] of Object.entries(over)) {
    if (key === '__proto__' || value === '' || value === undefined) continue;
    const now = out[key];
    if (now === undefined) {
      if (open && ['string', 'number', 'object', 'boolean'].includes(typeof value))
        out[key] = value;
    } else if (now === null || value === null) {
      if (key === 'logo' && (value === null || typeof value === 'string')) out[key] = value;
    } else if (plain(now))
      out[key] = layOver(now, value, open || ['calculator', 'packages', 'pages'].includes(key));
    else if (Array.isArray(now) ? Array.isArray(value) : typeof now === typeof value)
      out[key] = value;
  }
  return out as T;
}

const colour = (c: string, other: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : other);
const own = (address: string) => /^\/(?!\/)[\w./-]+$/.test(address);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const pageWords = (v: unknown): PageWords => {
  const p = plain(v) ? v : {};
  return {
    title: text(p.title),
    about: text(p.about),
    image: own(text(p.image)) ? text(p.image) : '',
    hidden: p.hidden === true,
  };
};
const link = (address: string) => address === '' || /^https:\/\//.test(address) || own(address);

/** What came from outside is only used where it cannot do harm. Pure. */
export function safe(s: SiteSettings): SiteSettings {
  // A number would do for a text, but the pages count on texts.
  const packages = Object.fromEntries(
    Object.entries(s.packages).map(([id, rows]) => [
      id,
      Object.fromEntries(Object.entries(plain(rows) ? rows : {}).map(([k, v]) => [k, String(v)])),
    ]),
  ) as SiteSettings['packages'];
  const social = Object.fromEntries(
    Object.entries(s.social).map(([k, v]) => [k, /^https:\/\//.test(v) ? v : '']),
  ) as SiteSettings['social'];
  return {
    ...s,
    brand: {
      ...s.brand,
      logo: s.brand.logo && own(s.brand.logo) ? s.brand.logo : null,
      domain: s.brand.domain.replace(/^https?:\/\/|\/+$/g, ''),
      colours: {
        accent: colour(s.brand.colours.accent, site.brand.colours.accent),
        accent2: colour(s.brand.colours.accent2, site.brand.colours.accent2),
      },
    },
    contact: { ...s.contact, whatsapp: s.contact.whatsapp.replace(/\D/g, '') },
    social,
    packages,
    currency: currencies.includes(s.currency) ? s.currency : 'INR',
    analytics: {
      ga4: /^G-[A-Z0-9]{10}$/.test(s.analytics.ga4) ? s.analytics.ga4 : '',
      gtm: /^GTM-[A-Z0-9]{6,8}$/.test(s.analytics.gtm) ? s.analytics.gtm : '',
    },
    seo: {
      ...s.seo,
      training: s.seo.training === 'block' ? 'block' : 'allow',
      pages: Object.fromEntries(Object.entries(s.seo.pages).map(([p, v]) => [p, pageWords(v)])),
    },
    download: { ...s.download, url: link(s.download.url) ? s.download.url : '' },
  };
}

/** What the dashboard gave for this build (tools/build.mjs --settings), over site.config.ts. */
const baked = (): SiteSettings => ({
  ...layOver(structuredClone(site), __SETTINGS__),
  // Only the running server says it: what the owner takes out of the dashboard is gone at once.
  analytics: { ...site.analytics },
  accounts: { on: false },
});

export const settings: SiteSettings = reactive(safe(baked()));

/** Whether the server has been asked yet, and whether it answered. */
export const heard = ref<'asking' | 'yes' | 'no'>(__PRIVATE__ ? 'yes' : 'asking');

/** Asks the server once. Without an answer the baked values stay, silently. */
export async function freshen(): Promise<void> {
  if (__PRIVATE__) return;
  heard.value = 'asking';
  let answered = false;
  try {
    const answer = await fetch('/api/settings', { headers: { Accept: 'application/json' } });
    if (!answer.ok || !answer.headers.get('content-type')?.includes('json')) return;
    Object.assign(settings, safe(layOver(baked(), await answer.json())));
    paint();
    answered = true;
  } catch {
    /* No server, or offline. */
  } finally {
    heard.value = answered ? 'yes' : 'no';
  }
}
/** Brand colours from the settings, over those in style.css. */
export function paint(): void {
  const { accent, accent2 } = settings.brand.colours;
  document.documentElement.style.setProperty('--blue', accent);
  document.documentElement.style.setProperty('--sky', accent2);
}

/** The site's own address, or '' while there is none. */
export const address = (): string =>
  settings.brand.domain ? `https://${settings.brand.domain}` : '';
/** Our own logo has the name drawn in: it fits only while the settings give no other logo or name. */
export const hasDrawnName = (): boolean =>
  !settings.brand.logo && settings.brand.name === 'MoveNWow';
export const companyName = (): string => settings.company.name || settings.brand.name;
/** The name the app shows on a TV or phone. */
export const appName = (): string => settings.download.app || settings.brand.name;
/** `{brand}`, `{company}` and `{app}` in the words become the names of today. */
export const named = (text: string): string =>
  text
    .replaceAll('{brand}', settings.brand.name)
    .replaceAll('{company}', companyName())
    .replaceAll('{app}', appName());
export const inWords = (text: Local<string>, lang: Lang): string => text[lang] || text.en;
