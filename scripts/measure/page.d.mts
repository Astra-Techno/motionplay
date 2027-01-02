/** Runs in the page before anything else; everything it knows is in `window.__held`. */
export function countEverything(): void;
export interface Held {
  frame: { draws: number; points: number; frames: number };
  graphics(): { contexts: number; textureMB: number; bufferMB: number; Program?: number };
}
