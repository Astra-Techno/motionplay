/**
 * /llms.txt: what this website is and where things stand, for programs that read for somebody. It is made from the
 * pages' own titles and descriptions and from the questions of /faq/, so it cannot say anything else than they do.
 * Search engines do not use it (docs/website-discovery/GEO_STRATEGY.md): nothing depends on this file.
 */
import { counted, games, modes } from '../catalogue';
import { answerOf, pick } from '../content/faq';
import { guideIds, guidePath } from '../guides';
import { aboutOf, titleOf } from '../head';
import { solutionIds, solutionPath } from '../nav';
import { named, settings } from '../settings';
import { indexed } from './indexing';
import { whatItIs, whole } from './schema';

const say = (text: string) => counted(named(text), 'en');
const line = (path: string): string => {
  const title = titleOf(path).replace(` | ${settings.brand.name}`, '');
  return `- [${title}](${whole(path)}): ${aboutOf(path)}`;
};
const part = (title: string, paths: readonly string[]): string =>
  [`## ${title}`, '', ...paths.filter(indexed).map(line), ''].join('\n');

export const llms = (): string =>
  [
    `# ${settings.brand.name}`,
    '',
    `> ${say(whatItIs.en)}`,
    '',
    '## Short answers',
    '',
    ...pick(
      'controller',
      'my-tv',
      'phone-camera',
      'iphone',
      'space',
      'two-players',
      'free',
      'recording',
    ).flatMap((e) => [`- **${say(e.words.en.q)}** ${say(answerOf(e.words.en))}`]),
    '',
    part('Games', ['/experiences/', ...[...games, ...modes].map((g) => g.path)]),
    part('Play at home', ['/download/', '/faq/', '/solutions/home/', '/technology/']),
    part('Guides', ['/guides/', ...guideIds.map(guidePath)]),
    part('Schools, venues, events and partners', [
      ...solutionIds.filter((id) => id !== 'home').map(solutionPath),
      '/business/',
      '/hardware/',
    ]),
    part('Rules and contact', [
      '/camera-privacy/',
      '/privacy/',
      '/safety/',
      '/terms/',
      '/about/',
      '/contact/',
    ]),
    `Every page is also there in Tamil: put /ta before the path, as in ${whole('/ta/')}.`,
    '',
  ].join('\n');
