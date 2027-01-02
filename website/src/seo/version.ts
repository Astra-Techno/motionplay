/**
 * Number and size of the newest build in the structured data of the page that is open. A finished page holds neither,
 * because both change with every build (lib/appVersion.ts reads them from the server). Only the app's own part is
 * touched, and a block that cannot be read stays as it is.
 */
import { ids, inScript, withVersion, type Node } from './schema';

/** The text of the block with the version in it, or undefined when it says so already or has no app. Pure. */
export function versioned(text: string, version: string, size: number): string | undefined {
  let graph: unknown;
  try {
    graph = (JSON.parse(text) as { '@graph'?: unknown })['@graph'];
  } catch {
    return undefined;
  }
  if (!Array.isArray(graph)) return undefined;
  const nodes = graph as Node[];
  const at = nodes.findIndex((n) => n['@id'] === ids.app() && n['@type']);
  if (at < 0) return undefined;
  const now = inScript(nodes.map((n, i) => (i === at ? withVersion(n, version, size) : n)));
  return now === text ? undefined : now;
}
/**
 * Writes it, and again when the head of the page is made anew: after a way from another page that happens a moment
 * later than the page itself (main.ts). Gives back what ends it.
 */
export function keepVersion(version: string, size: number): () => void {
  const write = () => {
    for (const e of document.head.querySelectorAll('script[type="application/ld+json"]')) {
      const now = versioned(e.textContent, version, size);
      if (now) e.textContent = now;
    }
  };
  write();
  const watcher = new MutationObserver(write);
  watcher.observe(document.head, { childList: true });
  return () => watcher.disconnect();
}
