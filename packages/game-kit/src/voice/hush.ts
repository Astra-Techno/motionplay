/**
 * Everybody who speaks, so that a pause can stop all of them at once. Ending the sound alone is not
 * enough: a voice that says two lines in a row would take the end of the first for its turn to say
 * the second, and lines that wait behind it would follow.
 */
const speakers = new Set<() => void>();

/** While something is being said, `stop` ends it and everything that waits behind it. */
export function speaks(stop: () => void): void {
  speakers.add(stop);
}
export function spoken(stop: () => void): void {
  speakers.delete(stop);
}
/** Nobody says another word of what was going on: the game stands still, or nobody is there. */
export function hushAll(): void {
  const now = [...speakers];
  speakers.clear();
  for (const stop of now) stop();
}
