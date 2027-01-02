/**
 * The recording list in the order it is spoken: short sets, one recording each. Every line has a
 * number, so the speaker can say "line 9 sounds wrong" and the importer knows which one it is.
 * Built from `docs/moti-voice-manifest.csv`. Pure.
 */
export interface ListedLine {
  readonly game: string;
  readonly key: string;
  readonly language: 'English' | 'Tamil';
  readonly text: string;
  readonly file: string;
  readonly mood: string;
}
export interface SetLine extends ListedLine {
  /** Counts through all sets. */
  readonly number: number;
}
export interface VoiceSet {
  readonly number: number;
  readonly game: string;
  readonly language: 'English' | 'Tamil';
  readonly lines: readonly SetLine[];
}

/**
 * The games of the first recording, with their lines in the order a round brings them. Lines they got
 * later come last of all, so that the numbers on a sheet that somebody already has stay right.
 */
const first: Readonly<Record<string, readonly string[]>> = {
  'Six Ball Challenge': ['start', 'four', 'six', 'miss', 'lastBall', 'done'],
  'Dance Twin': ['hello', 'dance', 'move', 'nice', 'wow', 'star', 'done'],
  Skybound: ['run', 'rush', 'far', 'veryFar', 'crash', 'best', 'again'],
};
/** After those, game by game. Tamil before English: a TV is more likely to lack a Tamil voice. */
const later = ['Wall Volley', 'Brain Jump'];
/** A mistake means saying the whole set again, so a set stays short. */
export const MOST_IN_A_SET = 8;

export function setsOf(lines: readonly ListedLine[]): VoiceSet[] {
  const sets: VoiceSet[] = [];
  let count = 0;
  const add = (game: string, language: ListedLine['language'], list: readonly ListedLine[]) => {
    if (list.length)
      sets.push({
        number: sets.length + 1,
        game,
        language,
        lines: list.map((l) => ({ ...l, number: ++count })),
      });
  };
  const of = (game: string, language: string) =>
    lines.filter((l) => l.game === game && l.language === language);
  for (const language of ['Tamil', 'English'] as const)
    for (const [game, order] of Object.entries(first)) {
      const own = of(game, language).filter((l) => order.includes(l.key));
      add(
        game,
        language,
        own.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)),
      );
    }
  const rest = new Set(lines.map((l) => l.game).filter((g) => !(g in first)));
  for (const game of [...later.filter((g) => rest.delete(g)), ...rest, ...Object.keys(first)])
    for (const language of ['Tamil', 'English'] as const) {
      const own = of(game, language).filter((l) => !first[game]?.includes(l.key));
      for (let i = 0; i < own.length; i += MOST_IN_A_SET)
        add(game, language, own.slice(i, i + MOST_IN_A_SET));
    }
  return sets;
}

/** Reads the list back from its spreadsheet, where every cell is quoted. */
export function readList(csv: string): ListedLine[] {
  const rows = csv
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .map((row) => [...row.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]!.replaceAll('""', '"')));
  return rows.slice(1).map(([game, key, language, text, file, mood]) => ({
    game: game!,
    key: key!,
    language: language as ListedLine['language'],
    text: text!,
    file: file!,
    mood: mood!,
  }));
}

export function asSetsDocument(sets: readonly VoiceSet[]): string {
  const out = [
    "# Moti's lines in the order to record them",
    '',
    'Made by `npm run voice:manifest`. One recording for each set; the number of a line is what the importer knows it by. How to record and import: [`moti-voice.md`](moti-voice.md#recording-moti).',
    '',
  ];
  for (const s of sets) {
    out.push(`## Set ${s.number}: ${s.game}, ${s.language}`, '');
    for (const l of s.lines) out.push(`${l.number}. ${l.text} _(${l.mood})_`);
    out.push('');
  }
  return out.join('\n');
}
