// What the owner published for single pages in the dashboard ("Search"): the browser shows the same on the way from page
// to page as the finished files do (website/server/app/Seo, tests/seo.php).
import { afterEach, describe, expect, it } from 'vitest';
import { aboutOf, headTags, titleOf } from '../../website/src/head';
import { shareImage, shareName, sharePictures } from '../../website/src/media';
import { describe as about } from '../../website/src/seo/describe';
import { indexed } from '../../website/src/seo/indexing';
import { layOver, safe, settings } from '../../website/src/settings';
import { site } from '../../website/site.config';
import { robots, siteMap } from '../../website/tools/seo/files.mjs';

const page = '/experiences/skybound/';
const publish = (pages: unknown) =>
  Object.assign(settings, safe(layOver(structuredClone(site), { seo: { pages } })));
const tags = (path: string) =>
  headTags(path).map(([tag, a, text]) => `${tag} ${Object.values(a).join(' ')} ${text ?? ''}`);
afterEach(() => void publish({}));

describe('words of single pages from the dashboard', () => {
  it('stand in every place, without the brand behind them', () => {
    const own = titleOf(page);
    publish({
      [page]: { title: 'A title of our own', about: 'And its description', image: '/assets/x.jpg' },
    });
    expect(titleOf(page)).toBe('A title of our own');
    expect(aboutOf(page)).toBe('And its description');
    expect(shareImage(page)).toBe('/assets/x.jpg');
    const all = tags(page).join('\n');
    expect(all).not.toContain(own);
    expect(all).toContain('og:title A title of our own');
    expect(all).toContain('"description":"And its description"');
    expect(titleOf('/ta' + page)).not.toBe('A title of our own');
  });

  it('take a page out of search, and out of the group of its languages', () => {
    publish({ ['/ta' + page]: { hidden: true } });
    expect(indexed('/ta' + page)).toBe(false);
    expect(tags('/ta' + page).join('\n')).toMatch(/robots noindex, nofollow/);
    expect(tags('/ta' + page).join('\n')).not.toMatch(/canonical|hreflang|ld\+json/);
    const english = tags(page).filter((t) => t.startsWith('link alternate'));
    expect(english).toHaveLength(2);
    expect(english.join()).not.toContain('/ta/');
  });

  it('can do no harm, whatever the answer holds', () => {
    publish({
      [page]: { title: 5, about: null, image: 'https://evil.test/x.jpg', hidden: 'yes' },
      '/x/': 7,
    });
    expect(settings.seo.pages[page]).toEqual({ title: '', about: '', image: '', hidden: false });
    expect(titleOf(page)).toContain('Skybound');
    expect(indexed(page)).toBe(true);
  });
});

describe('what the build tells the dashboard', () => {
  it('names each sort of page and a picture that is there', () => {
    expect(about(page)).toMatchObject({ kind: 'game', name: 'Skybound' });
    expect(about('/ta/guides/what-is-motion-gaming/')).toMatchObject({
      kind: 'guide',
      source: 'website/src/content/guides/what-is-motion-gaming.ts',
    });
    expect(about('/faq/').kind).toBe('faq');
    expect(about('/privacy/').kind).toBe('legal');
    expect(about('/').name).toBe('');
    for (const path of ['/', '/ta/', page, '/solutions/schools/'])
      expect(sharePictures()[shareName(path)!]).toBe(shareImage(path));
  });

  it('writes a site map in which a hidden language is not named', () => {
    const inLang = (p: string, l: string) =>
      l === 'ta' ? `/ta${p.replace(/^\/ta/, '')}` : p.replace(/^\/ta/, '');
    const map = siteMap({
      site: 'https://a.test',
      pages: ['/x/'],
      langs: ['en', 'ta'],
      inLang,
      dates: {},
    });
    expect(map).not.toContain('/ta/');
    expect(map.match(/hreflang/g)).toHaveLength(2);
    expect(robots({ site: 'https://a.test', closed: ['/admin/'], training: 'block' })).toContain(
      'GPTBot',
    );
  });
});
