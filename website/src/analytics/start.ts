/**
 * Visitor statistics, loaded only while the owner has entered an ID. It asks the visitor, and only
 * after a yes it adds Google's script: Google Analytics, or the Tag Manager if there is an ID of one
 * (then Analytics is set up inside it, and is never loaded twice). Why it is built like this:
 * docs/website-discovery/GA4_GTM_SETUP.md.
 */
import { nextTick } from 'vue';
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';
import { inLang, langOf } from '../i18n';
import { settings } from '../settings';
import { cameFrom, campaign, meaning, pageAddress } from './address';
import { asking, isApart, opener, through } from './base';
import { keep, kept, place, refused, type Choice } from './choice';
import { cleaned, events, type EventName } from './events';

type Layer = { dataLayer?: unknown[] } & Record<string, unknown>;
const google = window as unknown as Layer;
/** Google's own way of talking to its script: the list of arguments itself, not a copy. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._: unknown[]): void {
  // eslint-disable-next-line prefer-rest-params
  (google.dataLayer ??= []).push(arguments);
}

let router: Router;
/** Google's script is on this page. */
let loaded = false;
let first = { from: '', campaign: {} as Record<string, string> };
/** The address and title that go with every event, and what was counted on this page already. */
let page: Record<string, string> = {};
let done = new Set<string>();
let shown = '';
let stopReading: (() => void) | undefined;

const here = (): RouteLocationNormalizedLoaded => router.currentRoute.value;
const known = (path: string) => router.resolve(path).name !== 'missing';
const nameOf = (route: RouteLocationNormalizedLoaded) =>
  String(route.name ?? '').replace(new RegExp(`^${langOf(route.path)}-`), '');

function send(name: EventName, given: Readonly<Record<string, string>>): void {
  const values = cleaned(name, given);
  if (!loaded || !values || isApart(here().path)) return;
  if ('once' in events[name]) {
    if (done.has(name)) return;
    done.add(name);
  }
  if (settings.analytics.gtm) google.dataLayer!.push({ event: name, ...page, ...values });
  else gtag('event', name, { ...page, ...values });
}

/** Adds Google's script, once, and always after `page` is known. Advertising stays denied for good. */
function load(): void {
  const { ga4, gtm } = settings.analytics;
  loaded = true;
  through(send);
  const denied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', { ...denied, analytics_storage: 'denied' });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  // Also what Google's script sends by itself then names the plain page and not the whole address.
  gtag('set', page);
  if (gtm) google.dataLayer!.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  else {
    gtag('js', new Date());
    gtag('config', ga4, {
      ...first.campaign,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      // Ninety days from the first visit, not from the last, and only for this very address.
      cookie_expires: 90 * 86_400,
      cookie_update: false,
      cookie_domain: 'none',
    });
  }
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/${gtm ? 'gtm.js' : 'gtag/js'}?id=${gtm || ga4}`;
  document.head.append(script);
}

/** What Google's script keeps in the browser, under every name of this website. */
function forget(): void {
  const parts = location.hostname.split('.');
  const names = document.cookie.split('; ').map((c) => c.split('=')[0]!);
  for (const name of names.filter((n) => /^_(ga|gid|gat)/.test(n)))
    for (const domain of ['', ...parts.map((_, i) => `;domain=${parts.slice(i).join('.')}`)])
      document.cookie = `${name}=;path=/;max-age=0${domain}`;
}
/** Nothing more is sent, and the page comes again without the script: a script cannot be unloaded. */
function withdraw(): void {
  loaded = false;
  through(null);
  if (settings.analytics.ga4) google[`ga-disable-${settings.analytics.ga4}`] = true;
  gtag('consent', 'update', { analytics_storage: 'denied' });
  forget();
  location.reload();
}

/** A guide counts as read at three quarters of its length and after half a minute in view. */
function reading(guide: string): () => void {
  let seconds = 0;
  let far = false;
  const look = () => {
    const text = document.querySelector('main article')?.getBoundingClientRect();
    far ||= Boolean(text && innerHeight - text.top >= text.height * 0.75);
  };
  const timer = setInterval(() => {
    if (document.visibilityState === 'visible') seconds++;
    if (seconds < 30 || !far) return;
    stop();
    send('guide_read', { guide });
  }, 1000);
  const stop = () => {
    clearInterval(timer);
    removeEventListener('scroll', look);
  };
  addEventListener('scroll', look, { passive: true });
  look();
  return stop;
}

/** A page is on the screen: one page_view, and what the page itself stands for. */
async function view(from?: string): Promise<void> {
  const route = here();
  if (!route.name || isApart(route.path) || shown === route.path) return;
  shown = route.path;
  const { titleOf } = await import('../head');
  if (shown !== route.path || !(loaded || kept() === 'yes')) return;
  // An address that does not exist may hold anything: all of them count as one.
  const path = route.name === 'missing' ? '/404/' : route.path;
  page = {
    page_location: pageAddress(location.origin, path),
    page_title: titleOf(route.path),
    page_referrer: page.page_location ?? first.from,
  };
  done = new Set();
  if (loaded) gtag('set', page);
  else load();
  send('page_view', {});
  const id = String(route.params.id ?? '');
  const name = nameOf(route);
  if (name === 'experience') send('game_view', { game: id });
  if (name === 'paint') send('game_view', { game: 'paint-your-world' });
  if (from && from !== route.path && inLang(from, 'en') === inLang(route.path, 'en'))
    send('language_change', { to: langOf(route.path) });
  stopReading?.();
  await nextTick();
  if (name === 'guide' && shown === route.path) stopReading = reading(id);
}

/** What holds for the page that is open now: nothing, the question, or counting. */
function look(from?: string): void {
  const said = refused() ? 'no' : kept();
  if (loaded && said !== 'yes') return withdraw();
  stopReading?.();
  if (isApart(here().path)) {
    shown = '';
    asking.value = false;
  } else if (said === 'yes') {
    asking.value = false;
    void view(from);
  } else {
    if (said === 'no') forget();
    asking.value = said === null;
  }
}

/** The visitor's answer, now or at any later time. */
export function choose(choice: Choice): void {
  keep(choice);
  const back = opener.value ?? document.querySelector<HTMLElement>('#main');
  opener.value = null;
  if (loaded && choice === 'yes') asking.value = false;
  else look();
  back?.focus({ preventScroll: true });
}

/** Where a pressed thing stood: what it says itself, the bar, the foot, or the page. */
const placeOf = (e: Element): string =>
  e.closest<HTMLElement>('[data-place]')?.dataset.place ??
  (e.closest('header') ? 'header' : e.closest('footer') ? 'footer' : nameOf(here()));

function pressed(e: MouseEvent): void {
  const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
  const what = loaded && link && meaning(link.href, location.href, settings.download.url);
  if (!what) return;
  const where = placeOf(link);
  if (what === 'chat') return send('whatsapp_click', { place: where });
  send('download_click', { place: where });
  if (what === 'file') {
    const file = new URL(link.href).pathname.split('/').pop()!.toLowerCase();
    send('file_download', {
      file_name: file,
      file_extension: file.split('.').pop()!,
      place: where,
    });
  }
}

export function begin(site: Router): void {
  router = site;
  first = {
    from: cameFrom(document.referrer, location.origin, known),
    campaign: campaign(location.search),
  };
  document.addEventListener('click', pressed, true);
  // The answer was given or taken back in another tab.
  addEventListener('storage', (e) => e.key === place && look());
  // To a page on which nothing may be: with a new load, so that Google's script is not there either.
  router.beforeEach((to) => {
    if (!loaded || !isApart(to.path)) return true;
    if (location.pathname === to.path) location.reload();
    else location.assign(to.fullPath);
    return new Promise<never>(() => undefined);
  });
  router.afterEach((to, from, failure) => {
    if (!failure && to.path !== from.path) look(from.path);
  });
  look();
}
