/** The way to a page in short names, for the line above the foot and for search engines. */
import { games, modes } from './catalogue';
import { inLang, langOf, type Lang } from './i18n';
import {
  demoIds,
  demoPath,
  faqPath,
  partnerIds,
  partnerPath,
  solutionIds,
  solutionPath,
} from './nav';
import { settings } from './settings';
import { ui } from './words/ui';

function names(lang: Lang): Readonly<Record<string, string>> {
  const u = ui[lang];
  return {
    '/solutions/': u.menu.solutions,
    ...Object.fromEntries(solutionIds.map((id) => [solutionPath(id), u.solution[id].name])),
    '/experiences/': u.menu.experiences,
    ...Object.fromEntries([...games, ...modes].map((g) => [g.path, g.name])),
    '/technology/': u.menu.technology,
    '/hardware/': u.menu.hardware,
    '/business/': u.menu.business,
    '/business/calculator/': u.menu.calculator.name,
    ...Object.fromEntries(partnerIds.map((id) => [partnerPath(id), u.partner[id].name])),
    '/about/': u.menu.about,
    '/contact/': u.foot.contact,
    '/download/': u.menu.download,
    [faqPath]: u.foot.questions,
    '/privacy/': u.foot.privacy,
    '/camera-privacy/': u.foot.camera,
    '/terms/': u.foot.terms,
    '/safety/': u.foot.safety,
    ...Object.fromEntries(demoIds.map((id) => [demoPath(id), u.demo[id].name])),
  };
}
/** From the front page to this one. A step without a page of its own is left out. */
export function crumbsOf(path: string): { path: string; name: string }[] {
  const lang = langOf(path);
  const known = names(lang);
  const steps = inLang(path, 'en').split('/').filter(Boolean);
  const list = steps
    .map((_, i) => `/${steps.slice(0, i + 1).join('/')}/`)
    .filter((p) => known[p])
    .map((p) => ({ path: inLang(p, lang), name: known[p]! }));
  return [{ path: inLang('/', lang), name: settings.brand.name }, ...list];
}
