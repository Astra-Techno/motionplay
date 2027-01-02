import type { PageLink } from '../../content/solution';
import { partnerIds, partnerPath, solutionIds, solutionPath } from '../../nav';
import type { Ui } from '../../words/ui';

/** Pages by the name and line that the menus give them, for `RelatedPages`. */
export function waysTo(ui: Ui, ...paths: string[]): PageLink[] {
  const known = new Map([
    ['/business/', ui.menu.start],
    ['/business/calculator/', ui.menu.calculator],
    ...solutionIds.map((id) => [solutionPath(id), ui.solution[id]] as const),
    ...partnerIds.map((id) => [partnerPath(id), ui.partner[id]] as const),
  ]);
  return paths.map((p) => [p, known.get(p)!.name, known.get(p)!.line]);
}
