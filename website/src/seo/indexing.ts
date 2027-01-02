/**
 * Which pages may be found by searching. One list for the head of a page, the site map, robots.txt and the checks
 * (tools/seo/check.mjs): nowhere else is it decided.
 */
import { accountPath, appPath, tvTestPath } from '../nav';
import { inLang } from '../i18n';
import { settings } from '../settings';

/** Pages about one visitor or one event. They must stay open to robots, or nobody would read the "noindex". */
const unlisted: Readonly<Record<string, string>> = {
  [accountPath]: 'only about the visitor',
  [appPath]: 'a short address: the same as /download/, for the device that opens it',
  [tvTestPath]: 'a test of the TV that opens it',
  '/demos/party-page/': 'the results of one party, carried in the link',
};
/** For programs, not for people: robots.txt asks everybody to leave them alone. Their own doors guard them. */
export const closed = ['/admin/', '/api/', '/v1/'] as const;

/** The second half is the owner's: a page taken out of search in the dashboard, each language by itself. */
export const indexed = (path: string): boolean =>
  !(inLang(path, 'en') in unlisted) && !settings.seo.pages[path]?.hidden;
/** What a page says to robots. Large previews are wished for: pictures of games say more than words. */
export const robotsOf = (path: string, known = true): string =>
  known && indexed(path)
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'noindex, nofollow';
