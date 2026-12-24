/** Player names for games where people take turns. Pure. */

/** Longest player name, so a name always fits one line of a board. */
export const nameLength = 16;

const fillers = /^(?:(?:no|nope|sorry|ok|okay|hi|hello|hey|um+|uh+|so|yeah|yes|well)[,.!]?\s+)+/i;
const intros =
  /^(?:(?:my|the) name(?:'s| is)|name(?:'s| is)?|i am|i'm|im|it's|it is|its|this is|call me|me)\s+/i;
const notNames = new Set(['no', 'yes', 'ok', 'okay', 'hello', 'hi', 'what', 'nothing', 'sorry']);

/**
 * A player's name from what speech recognition heard, best guess first: "my name is anu" and
 * "no, it's Ravi Kumar" give "Anu" and "Ravi Kumar". Null when none of the guesses is a name.
 */
export function nameFromSpeech(texts: readonly string[]): string | null {
  for (const text of texts) {
    let t = text
      .replace(/\p{C}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.?!,]+$/g, '')
      .replace(fillers, '')
      .replace(intros, '');
    t = t.replace(/\s+(?:here|please|thanks|thank you)$/i, '').trim();
    const words = t.split(' ').filter(Boolean);
    if (!words.length || words.length > 3) continue;
    if (words.some((w) => !/^[\p{L}\p{M}'-]+$/u.test(w))) continue;
    if (words.length === 1 && notNames.has(words[0]!.toLowerCase())) continue;
    const name = cleanName(
      words.map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1)).join(' '),
    );
    if (name) return name;
  }
  return null;
}

/** Trimmed, single spaces, no control characters, at most `nameLength` characters. */
export function cleanName(text: string): string {
  return [...text.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()]
    .slice(0, nameLength)
    .join('')
    .trim();
}
