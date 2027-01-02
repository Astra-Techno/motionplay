/**
 * What a page itself gives to its structured data: its questions, its films, its article. It says so while it is
 * drawn (`useStructured`), so the data cannot say anything that the page does not show.
 */
import { shallowReactive } from 'vue';
import { useRoute } from 'vue-router';
import type { Node } from './schema';

const given = shallowReactive(new Map<string, Node[]>());

export function useStructured(...nodes: (Node | undefined)[]): void {
  const { path } = useRoute();
  const now = given.get(path) ?? [];
  const ids = new Set(now.map((n) => n['@id']));
  given.set(path, [
    ...now,
    ...nodes.filter((n): n is Node => !!n && !(n['@id'] && ids.has(n['@id']))),
  ]);
}
export const collected = (path: string): readonly Node[] => given.get(path) ?? [];
/** Before a page is drawn again. */
export const forgetStructured = (path: string): void => void given.delete(path);
