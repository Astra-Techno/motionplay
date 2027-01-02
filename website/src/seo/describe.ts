/**
 * What the dashboard's list of pages needs to know and cannot read from the finished page (tools/seo/pages.mjs writes
 * it down): what kind of page it is, its short name, which picture is shared, and where its words lie in the code.
 */
import { gameAt, modeAt } from '../catalogue';
import { crumbsOf } from '../crumbs';
import { guide, guideIds, guidePath } from '../guides';
import { inLang } from '../i18n';
import { shareName } from '../media';
import { faqPath } from '../nav';

export type PageKind = 'page' | 'game' | 'guide' | 'faq' | 'legal';
const legal = ['/privacy/', '/camera-privacy/', '/terms/', '/safety/'];

export function describe(path: string) {
  const plain = inLang(path, 'en');
  const id = guideIds.find((g) => guidePath(g) === plain);
  const kind: PageKind = id
    ? 'guide'
    : gameAt(plain) || modeAt(plain)
      ? 'game'
      : plain === faqPath
        ? 'faq'
        : legal.includes(plain)
          ? 'legal'
          : 'page';
  const crumbs = crumbsOf(path);
  return {
    kind,
    /** Empty for the front page and for pages without a name in the menus. */
    name: crumbs.length > 1 && crumbs.at(-1)!.path === path ? crumbs.at(-1)!.name : '',
    image: shareName(path) ?? '',
    ...(id
      ? { reviewed: guide(id).reviewed, source: `website/src/content/guides/${id}.ts` }
      : kind === 'faq'
        ? { source: 'website/src/content/faq/' }
        : {}),
  };
}
