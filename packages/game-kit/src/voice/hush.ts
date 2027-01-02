/**
 * Everybody who speaks, so that a pause can stop all of them at once. Ending the sound alone is not
 * enough: a voice that says two lines in a row would take the end of the first for its turn to say
 * the second, and lines that wait behind it would follow.
 */
const speakers = new Set<() => void>();
/** Those who only fill a silence (the companion): they stop as soon as anybody else begins. */
const fillers = new Set<() => void>();
let filling = false;
let lastAt = -Infinity;
const clock = (): number => performance.now();

/** While something is being said, `stop` ends it and everything that waits behind it. */
export function speaks(stop: () => void): void {
  lastAt = clock();
  if (!filling) for (const end of [...fillers]) end();
  speakers.add(stop);
}
export function spoken(stop: () => void): void {
  if (speakers.delete(stop)) lastAt = clock();
}
/** Nobody says another word of what was going on: the game stands still, or nobody is there. */
export function hushAll(): void {
  const now = [...speakers];
  speakers.clear();
  for (const stop of now) stop();
}

/**
 * When somebody last had something to say, on the page's clock: also when nothing could be heard,
 * because then the words stood on the screen. Now, while somebody is speaking.
 */
export const lastWordAt = (): number => (speakers.size ? clock() : lastAt);
/** `end` is called when somebody else begins to speak. Returns a function that ends this. */
export function fillsSilence(end: () => void): () => void {
  fillers.add(end);
  return () => void fillers.delete(end);
}
/** Begins a line of a filler: it does not silence itself. */
export function asFiller<T>(begin: () => T): T {
  filling = true;
  try {
    return begin();
  } finally {
    filling = false;
  }
}
