/** Made-up names to choose from, so that nobody has to give a real one. Pure. */
const FIRST = ['Blue', 'Swift', 'Lucky', 'Brave', 'Golden', 'Happy', 'Silver', 'Merry', 'Clever'];
const SECOND = ['Falcon', 'Tiger', 'Deer', 'Kite', 'Peacock', 'Dolphin', 'Lion', 'Parrot', 'Comet'];

/** `count` different names, none of them in `taken`. */
export function suggestAliases(
  count: number,
  taken: readonly string[],
  random: () => number,
): readonly string[] {
  const free = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`)).filter(
    (name) => !taken.includes(name),
  );
  const chosen: string[] = [];
  while (chosen.length < count && free.length)
    chosen.push(...free.splice(Math.floor(random() * free.length), 1));
  return chosen;
}
