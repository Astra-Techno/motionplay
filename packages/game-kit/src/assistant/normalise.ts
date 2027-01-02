/**
 * What a speech recogniser writes, brought to one form: small letters, no punctuation, one spelling.
 * A Tamil recogniser writes English words in Tamil letters ("கேம் ஸ்டார்ட் பண்ணு"), and an English
 * one writes Tamil in Latin letters, so both come back to the same words. Pure.
 */

/** English words as a Tamil recogniser writes them, and common other spellings. */
const SAME: Readonly<Record<string, string>> = {
  கேம்: 'game',
  கேமை: 'game',
  கேம்ஸ்: 'games',
  ஸ்டார்ட்: 'start',
  ஸ்டாப்: 'stop',
  பாஸ்: 'pause',
  பாஸ: 'pause',
  ஓபன்: 'open',
  ஹோம்: 'home',
  ஹோமுக்கு: 'home',
  நெக்ஸ்ட்: 'next',
  ப்ரீவியஸ்: 'previous',
  பிரீவியஸ்: 'previous',
  ரீஸ்டார்ட்: 'restart',
  ரெஸ்யூம்: 'resume',
  கன்டினியூ: 'continue',
  கண்டினியூ: 'continue',
  ஈஸி: 'easy',
  ஈசி: 'easy',
  ஹார்ட்: 'hard',
  நார்மல்: 'normal',
  மோட்: 'mode',
  மோடு: 'mode',
  ஹெல்ப்: 'help',
  ஸ்கோர்: 'score',
  ஸ்கோரை: 'score',
  வால்யூம்: 'volume',
  சவுண்ட்: 'sound',
  அப்: 'up',
  டவுன்: 'down',
  மியூட்: 'mute',
  அன்மியூட்: 'unmute',
  பேக்: 'back',
  ப்ளே: 'play',
  பிளே: 'play',
  எண்ட்: 'end',
  பிளேயர்: 'player',
  ப்ளேயர்: 'player',
  சேஞ்ச்: 'change',
  கேமரா: 'camera',
  செட்டிங்ஸ்: 'settings',
  aarambi: 'ஆரம்பி',
  niruthu: 'நிறுத்து',
  nirutthu: 'நிறுத்து',
  thodaru: 'தொடரு',
  vilaiyadu: 'விளையாடு',
  vilayadu: 'விளையாடு',
  vilaiyadalam: 'விளையாடலாம்',
  udhavi: 'உதவி',
  utthavi: 'உதவி',
  adutha: 'அடுத்த',
  po: 'போ',
  poda: 'போ',
  ponga: 'போ',
  போங்க: 'போ',
  போங்கள்: 'போ',
  amma: 'ஆமா',
  aama: 'ஆமா',
  aamaa: 'ஆமா',
  vendam: 'வேண்டாம்',
  vendaam: 'வேண்டாம்',
};
/** "Do": it says nothing by itself, and everybody says another one. */
const DO = new Set(
  'பண்ணு பண்ணுங்க பண்ணுங்கள் பண்ணவும் செய் செய்யுங்க செய்யுங்கள் செய்யவும் போடு போடுங்க போடுங்கள் pannu pannunga podu seyyu sei'.split(
    ' ',
  ),
);
/** In front of a wish, or behind it. */
const POLITE = new Set(
  'hey hi hello ok okay please now just moti mothi moty motti modi motie மோதி மோட்டி மோத்தி மோதீ மோடி ஹே ஹேய் ஏய் தயவுசெய்து தயவு ப்ளீஸ் பிளீஸ் கொஞ்சம் இப்போ இப்போது'.split(
    ' ',
  ),
);
const SMALL = new Set(['the', 'a', 'an', 'my', 'our', 'this', 'to', 'என்', 'இந்த']);
/** Longer openings, as they come out after the steps before them. */
const OPENINGS = [
  ['i', 'want'],
  ['i', 'would', 'like'],
  ['id', 'like'],
  ['can', 'you'],
  ['could', 'you'],
  ['can', 'we'],
  ['lets'],
  ['let', 'us'],
  ['we', 'want'],
];
const NEVER = new Set('dont not never cannot cant வேண்டாம் கூடாது இல்லை'.split(' '));

/** The words of it, without what says nothing. Never empty because of politeness alone. */
export function wordsOf(text: string): string[] {
  let words = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff'’‘`]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => SAME[w] ?? w);
  const ends = (w: string | undefined): boolean => w !== undefined && POLITE.has(w);
  for (;;) {
    const before = words.length;
    while (ends(words[0])) words = words.slice(1);
    while (ends(words.at(-1))) words = words.slice(0, -1);
    const opening = OPENINGS.find((o) => o.every((w, i) => words[i] === w));
    if (opening) words = words.slice(opening.length);
    if (words.length === before) break;
  }
  words = words.filter((w) => !SMALL.has(w));
  while (words.length > 1 && DO.has(words.at(-1)!)) words = words.slice(0, -1);
  return words;
}

/** "Don't stop", "நிறுத்த வேண்டாம்": better nothing than the opposite. */
export const saysNot = (words: readonly string[]): boolean =>
  words.length > 1 && words.some((w) => NEVER.has(w));

/** How many letters would have to change; more than `most` is not counted further. */
export function distance(a: string, b: string, most: number): number {
  const x = [...a];
  const y = [...b];
  if (Math.abs(x.length - y.length) > most) return most + 1;
  let row = y.map((_, i) => i + 1);
  row.unshift(0);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++)
      next[j] = Math.min(
        next[j - 1]! + 1,
        row[j]! + 1,
        row[j - 1]! + (x[i - 1] === y[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[y.length]!;
}
