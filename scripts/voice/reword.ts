/**
 * Puts the words a speaker really said into the game's own text, so that the screen shows what is
 * heard. Works on the source of a game's lines; changes one line or nothing. Pure.
 */
export class CannotReword extends Error {}

const quoted = (s: string): string => (s.includes("'") ? JSON.stringify(s) : `'${s}'`);
const forms = (s: string): string[] => [`'${s.replaceAll("'", "\\'")}'`, JSON.stringify(s)];

export function reword(source: string, key: string, before: string, after: string): string {
  const words = after.trim();
  if (!words || /[{}\n]/.test(words)) throw new CannotReword('These are not words to say.');
  const starts = [...source.matchAll(new RegExp(`^  ${key}: `, 'gm'))].map((m) => m.index);
  for (const from of starts) {
    const next = /^(?: {2}\w+: |\})/m.exec(source.slice(from + 1));
    const to = next ? from + 1 + next.index : source.length;
    const put = (old: string, now: string, block = source.slice(from, to)): string | null => {
      const found = forms(old).filter((f) => block.split(f).length === 2);
      return found.length ? block.replace(found[0]!, () => quoted(now)) : null;
    };
    const whole = put(before, words);
    if (whole !== null) return source.slice(0, from) + whole + source.slice(to);
    // The cricket shouts are kept in two parts: a shout in large letters, and the rest.
    for (const m of before.matchAll(/ /g)) {
      const [shout, rest] = [before.slice(0, m.index), before.slice(m.index + 1)];
      const one = put(shout, '\u0001');
      if (one === null || put(rest, '\u0002', one) === null) continue;
      const parts = /^(.*?[!,.?])\s+(.+)$/.exec(words);
      if (!parts)
        throw new CannotReword('This line needs a shout first, with "!" or "," after it.');
      const done = put(rest, parts[2]!, put(shout, parts[1]!)!)!;
      return source.slice(0, from) + done + source.slice(to);
    }
  }
  throw new CannotReword(`I can't find "${before}" once in the line ${key}.`);
}
