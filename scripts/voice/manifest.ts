/**
 * The list of everything Moti says, for whoever records it. Built from the games' own lines, so it
 * can never say something else than the app does. `tests/unit/voiceManifest.test.ts` writes it to
 * `docs/` (`npm run voice:manifest`) and fails when the files there are out of date. Pure.
 */
import {
  saidText,
  spokenIn,
  type Clips,
  type Language,
  type Mood,
  type VoiceLine,
} from '@mp/game-kit';

export interface GameVoice {
  readonly id: string;
  readonly title: string;
  readonly folder: string;
  readonly lines: Readonly<Record<string, VoiceLine>>;
  readonly clips: Clips;
  /** The style of a line that has none of its own. */
  readonly mood: (key: string) => Mood;
  /** Who has to look at the words before they are recorded. */
  readonly check: (key: string) => 'native speaker' | 'native speaker and teacher';
}
export interface Row {
  readonly game: string;
  readonly key: string;
  readonly language: 'English' | 'Tamil';
  readonly text: string;
  readonly file: string;
  readonly mood: Mood;
  readonly check: string;
  readonly recorded: boolean;
}

export const wallVolleyMood = (key: string): Mood => {
  if (/^(perfect|smash|ring|gold|combo|best|faster|realGame|firework|dance$)/.test(key))
    return 'excited';
  if (/^(miss|again|good|lastLife|danceNice|check|practice|tenSeconds)/.test(key))
    return 'encouraging';
  if (/^(coconut|balloon)/.test(key)) return 'funny';
  if (/^(askName)/.test(key)) return 'curious';
  if (/^(teach|call|go[LR]|stepIn|holdStill|stepBack|comeCloser|raiseHand|paused)/.test(key))
    return 'calm';
  return 'warm';
};
export const brainJumpMood = (key: string): Mood => {
  if (/^(ask_|find_)/.test(key)) return 'curious';
  if (/^(yes|ready|done)/.test(key)) return 'excited';
  if (/^(hint_|nudge|show)/.test(key)) return 'encouraging';
  if (/^(tell_|practice)/.test(key)) return 'calm';
  return 'warm';
};

/** Lines about a player: a recording cannot know the name, so it says it another way. */
const withoutName: Readonly<Record<string, Readonly<Record<Language, string>>>> = {
  hello: { en: 'Hi!', ta: 'வணக்கம்!' },
  yourTurn: { en: 'Your turn!', ta: 'உங்க முறை!' },
  teamWins: { en: 'We have a winner!', ta: 'ஜெயிச்சுட்டாங்க!' },
  topRally: { en: 'First place!', ta: 'முதல் இடம்!' },
};
const recordedText = (key: string, line: VoiceLine, l: Language): string =>
  line[l].includes('{name}') ? (withoutName[key]?.[l] ?? '{name}') : saidText(line, l);

export function rowsOf(g: GameVoice): Row[] {
  return Object.entries(g.lines).flatMap(([key, line]) =>
    (['en', 'ta'] as const)
      // "A for apple!" is English in both languages: one recording, in `en`.
      .filter((l) => spokenIn(line, l) === l)
      .map((l) => ({
        game: g.title,
        key,
        language: l === 'en' ? ('English' as const) : ('Tamil' as const),
        text: recordedText(key, line, l),
        file: `${g.folder}/${l}/${key}.mp3`,
        mood: line.mood ?? g.mood(key),
        check: l === 'ta' ? g.check(key) : 'no',
        recorded: g.clips[l][key] !== undefined,
      })),
  );
}

const cell = (s: string): string => `"${s.replaceAll('"', '""')}"`;
/** Opens in Excel and Google Sheets with the Tamil intact. */
export const asCsv = (rows: readonly Row[]): string =>
  '\uFEFF' +
  [
    ['Game', 'Key', 'Language', 'Spoken text', 'File', 'Style', 'Needs a check by', 'Recorded'],
    ...rows.map((r) => [
      r.game,
      r.key,
      r.language,
      r.text,
      r.file,
      r.mood,
      r.check,
      r.recorded ? 'yes' : 'no',
    ]),
  ]
    .map((row) => row.map(cell).join(','))
    .join('\r\n') +
  '\r\n';

const styles: Readonly<Record<Mood, string>> = {
  warm: 'friendly, smiling, as to a guest at home',
  excited: 'loud and happy, as at a match; short',
  encouraging: 'kind and light; never disappointed',
  calm: 'slow and very clear, every sound of the word',
  funny: 'teasing, with a wink; never mocking the player',
  curious: 'a real question, the voice going up; clear',
};

export function asDocument(games: readonly GameVoice[]): string {
  const all = games.map((g) => ({ g, rows: rowsOf(g) }));
  const count = (rows: readonly Row[], l: Row['language']) =>
    rows.filter((r) => r.language === l).length;
  const out = [
    '# What Moti says: the recording list',
    '',
    "Made by `npm run voice:manifest` from the games' own lines. Do not edit it by hand: a test compares it with the games. The same list for Excel or Google Sheets: [`moti-voice-manifest.csv`](moti-voice-manifest.csv).",
    '',
    "**No line is recorded yet unless its row says so.** Until then the device's own voice speaks (Android's text to speech), and without a voice for the language the words are only shown.",
    '',
    '| Game | English | Tamil | Recorded |',
    '| --- | --- | --- | --- |',
    ...all.map(
      ({ g, rows }) =>
        `| ${g.title} | ${count(rows, 'English')} | ${count(rows, 'Tamil')} | ${rows.filter((r) => r.recorded).length} |`,
    ),
    `| **Together** | ${all.reduce((n, a) => n + count(a.rows, 'English'), 0)} | ${all.reduce((n, a) => n + count(a.rows, 'Tamil'), 0)} | ${all.reduce((n, a) => n + a.rows.filter((r) => r.recorded).length, 0)} |`,
    '',
    '## How to record',
    '',
    '- Easiest: one phone recording per set of lines, and `npm run voice:import` makes the files. See [Recording Moti](moti-voice.md#recording-moti) and the numbered [sets](moti-voice-sets.md). By hand, the rules below hold.',
    '- One file per line, with exactly the name in the list. MP3 is best; OGG, WAV and M4A work too.',
    '- The same person for all lines of a language, close to the microphone, in a quiet room. No music under it.',
    '- Cut the silence at both ends to about a tenth of a second. Keep all files about equally loud.',
    "- No names: where the screen shows a player's name, the list has the words to record without it.",
    "- Put the files into the folders of the list and build. Nothing else has to change, and a few files at a time are fine: missing lines go on with the device's voice.",
    '- **Needs a check** says who should read the Tamil before it is recorded. Nobody has checked it yet. Lines that teach (letters, words, numbers) also need a teacher.',
    '',
    '| Style | How it should sound |',
    '| --- | --- |',
    ...Object.entries(styles).map(([k, v]) => `| ${k} | ${v} |`),
    '',
  ];
  for (const { g, rows } of all) {
    out.push(
      `## ${g.title}`,
      '',
      `Folder: \`${g.folder}/<en or ta>/\``,
      '',
      '| Key | Language | Spoken text | File | Style | Needs a check | Recorded |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...rows.map(
        (r) =>
          `| \`${r.key}\` | ${r.language} | ${r.text.replaceAll('|', '\\|')} | \`${r.file.slice(g.folder.length + 1)}\` | ${r.mood} | ${r.check} | ${r.recorded ? 'yes' : 'no'} |`,
      ),
      '',
    );
  }
  return out.join('\n');
}
