/**
 * Cuts one recording of several lines into its lines, at the pauses between them. It never guesses:
 * when the pauses do not show clearly where a line ends, it says so instead. Pure.
 */

/** Loudness is read this often. */
const FRAME_S = 0.01;
/** Quiet this short belongs to a word (the closed lips of a "p", a double consonant). */
const INSIDE_WORD_S = 0.2;
/** Shorter than any word: a tap on the phone, a click. */
const CLICK_S = 0.16;
/** The pause between two lines is at least this long... */
export const SHORTEST_PAUSE_S = 0.8;
/** ...and clearly longer than the longest one inside a line. */
const CLEARLY = 1.3;

export interface Piece {
  /** Seconds in the recording. */
  readonly from: number;
  readonly to: number;
}
export type Cut =
  | { readonly ok: true; readonly pieces: readonly Piece[] }
  | { readonly ok: false; readonly why: string; readonly pieces: readonly Piece[] };

/** Where somebody speaks. Knocks are left out; short quiet moments inside a word are not a pause. */
export function speechIn(samples: Float32Array, rate: number): Piece[] {
  const step = Math.round(rate * FRAME_S);
  const db: number[] = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += samples[j]! ** 2;
    db.push(10 * Math.log10(sum / step + 1e-10));
  }
  if (!db.length) return [];
  const sorted = [...db].sort((a, b) => a - b);
  const at = (part: number) => sorted[Math.floor((sorted.length - 1) * part)]!;
  const room = at(0.1);
  const voice = at(0.95);
  // A voice stands well above the room. Otherwise there is only the room.
  if (voice < -55 || voice - room < 12) return [];
  const loud = Math.max(room + 0.35 * (voice - room), voice - 38);
  const found: { from: number; to: number; frames: number }[] = [];
  db.forEach((d, i) => {
    if (d < loud) return;
    const last = found.at(-1);
    if (last && (i - last.to) * FRAME_S < INSIDE_WORD_S) {
      last.to = i + 1;
      last.frames++;
    } else found.push({ from: i, to: i + 1, frames: 1 });
  });
  return found
    .filter((p) => p.frames * FRAME_S >= CLICK_S)
    .map((p) => ({ from: p.from * FRAME_S, to: p.to * FRAME_S }));
}

const join = (speech: readonly Piece[], pause: number): Piece[] => {
  const out: Piece[] = [];
  for (const p of speech) {
    const last = out.at(-1);
    if (last && p.from - last.to < pause) out[out.length - 1] = { from: last.from, to: p.to };
    else out.push(p);
  }
  return out;
};
const seconds = (s: number): string => `${s.toFixed(1)} s`;

export function cutInto(count: number, speech: readonly Piece[]): Cut {
  const gaps = speech.slice(1).map((p, i) => p.from - speech[i]!.to);
  const sorted = [...gaps].sort((a, b) => b - a);
  const fail = (why: string): Cut => ({
    ok: false,
    why,
    pieces: join(speech, SHORTEST_PAUSE_S),
  });
  if (!speech.length) return fail('I hear nobody speaking.');
  if (speech.length < count) {
    const heard = join(speech, SHORTEST_PAUSE_S).length;
    return fail(`I hear ${heard} lines with a pause between them, and the set has ${count}.`);
  }
  const between = count > 1 ? sorted[count - 2]! : Infinity;
  const inside = sorted[count - 1] ?? 0;
  if (between < SHORTEST_PAUSE_S || between < inside * CLEARLY) {
    const heard = join(speech, SHORTEST_PAUSE_S).length;
    return fail(
      heard === count
        ? `The shortest pause between lines (${seconds(between)}) is not clearly longer than a pause inside one (${seconds(inside)}).`
        : `I hear ${heard} lines with a pause between them, and the set has ${count}.`,
    );
  }
  return { ok: true, pieces: join(speech, (between + inside) / 2) };
}

/** About how many syllables, to see whether a piece can be its line. Tamil and English. */
export function syllablesIn(text: string): number {
  let n = 0;
  // A Tamil letter is a syllable unless a dot (pulli) takes its vowel away.
  for (const m of text.matchAll(/[\u0B85-\u0BB9][\u0BBE-\u0BCD]?/gu))
    if (!m[0].endsWith('\u0BCD')) n++;
  for (const word of text.toLowerCase().match(/[a-z']+/g) ?? [])
    n += Math.max(1, (word.replace(/e$/, '').match(/[aeiouy]+/g) ?? []).length);
  return Math.max(1, n);
}

/**
 * The lines whose piece is much too long or too short for their words, compared with how fast this
 * person speaks: a line was left out, said twice or changed. Returns their places in the set.
 */
export function oddOnes(texts: readonly string[], pieces: readonly Piece[]): number[] {
  const pace = pieces.map((p, i) => (p.to - p.from) / (syllablesIn(texts[i]!) + 1.5));
  const usual = [...pace].sort((a, b) => a - b)[Math.floor(pace.length / 2)]!;
  return pace.flatMap((p, i) => (p > usual * 1.9 || p < usual / 1.9 ? [i] : []));
}

/** How badly these words fit these pieces: 0 when every piece is as long as its words say. */
export function misfit(texts: readonly string[], pieces: readonly Piece[]): number {
  const pace = pieces.map((p, i) => Math.log((p.to - p.from) / (syllablesIn(texts[i]!) + 1.5)));
  const mean = pace.reduce((a, b) => a + b, 0) / pace.length;
  return Math.sqrt(pace.reduce((a, b) => a + (b - mean) ** 2, 0) / pace.length);
}

/** What makes a piece as loud as the others: its speaking parts brought to one level, no clipping. */
export function gainFor(samples: Float32Array, rate: number, target = -18): number {
  const step = Math.round(rate * 0.02);
  const parts: number[] = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += samples[j]! ** 2;
    parts.push(sum / step);
  }
  const top = Math.max(...parts, 0);
  const speaking = parts.filter((p) => p > top / 100);
  if (!speaking.length) return 1;
  const now = 10 * Math.log10(speaking.reduce((a, b) => a + b, 0) / speaking.length);
  return 10 ** ((target - now) / 20);
}
