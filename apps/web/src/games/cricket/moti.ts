/**
 * What Moti says in the cricket game: a shout after a ball, as written in the game's concept, and a
 * few words around the over. Spoken where there is a voice (see the kit's `voice/`). Pure.
 */
import type { Language, VoiceLine } from '@mp/game-kit';
import type { Why } from './explain';

export interface Line {
  /** The shout, in large letters. */
  readonly shout: string;
  readonly rest: string;
}
/** Shown large by the game itself, so they never go to the subtitles. */
export const shouts = {
  six: {
    en: { shout: 'Oh my!', rest: 'That one flew right out of town!' },
    ta: { shout: 'அடேங்கப்பா!', rest: 'பந்து ஊருக்கு வெளிய போயிடுச்சு!' },
  },
  four: {
    en: { shout: 'Super, my friend!', rest: 'What a shot!' },
    ta: { shout: 'சூப்பரு மச்சி!', rest: 'என்ன ஒரு ஷாட்டு!' },
  },
  miss: {
    en: { shout: 'Hey boss,', rest: 'are you swatting mosquitoes?' },
    ta: { shout: 'என்ன தலைவா,', rest: 'கொசு அடிக்கிறியா?' },
  },
} as const satisfies Record<string, Readonly<Record<Language, Line>>>;
export type Shout = keyof typeof shouts;

const spoken = ({ shout, rest }: Line): string => `${shout} ${rest}`;
const said = (key: Shout): VoiceLine => ({
  en: spoken(shouts[key].en),
  ta: spoken(shouts[key].ta),
  mood: key === 'miss' ? 'funny' : 'excited',
});

export const motiLines = {
  six: said('six'),
  four: said('four'),
  miss: said('miss'),
  start: {
    en: 'Six balls. Show me what you can do!',
    ta: 'ஆறு பந்து. உங்க திறமையை காட்டுங்க!',
    mood: 'excited',
  },
  lastBall: {
    en: 'Last ball! Give it everything!',
    ta: 'கடைசி பந்து! முழு பலத்தோட அடிங்க!',
    mood: 'excited',
  },
  practice: {
    en: 'Practice time! Swing as often as you like!',
    ta: 'பயிற்சி நேரம்! எத்தனை தடவை வேணும்னாலும் அடிங்க!',
    mood: 'warm',
  },
  chase: {
    en: 'The other team has batted. Now it is you!',
    ta: 'அந்த அணி ஆடி முடிச்சாச்சு. இப்போ நீங்க!',
    mood: 'excited',
  },
  won: { en: 'You won! What a finish!', ta: 'ஜெயிச்சுட்டீங்க! என்ன ஒரு முடிவு!', mood: 'excited' },
  lost: {
    en: 'So close! Next time they are yours!',
    ta: 'கொஞ்சத்துல போச்சு! அடுத்த தடவை ஜெயிப்பீங்க!',
    mood: 'encouraging',
  },
  cupWon: { en: 'The cup is yours!', ta: 'கோப்பை உங்களுக்கே!', mood: 'excited' },
  done: { en: 'Well played! Who is next?', ta: 'நல்லா ஆடினீங்க! அடுத்து யாரு?', mood: 'warm' },
} as const satisfies Record<string, VoiceLine>;
export type MotiLine = keyof typeof motiLines;

/** The player's own misses; when the camera lost them it is no time for jokes. */
const ownMiss: readonly Why[] = ['tooEarly', 'tooLate', 'tooSoft', 'noSwing', 'keyboard'];

export function motiSays(runs: number, why: Why): Shout | null {
  if (runs === 6) return 'six';
  if (runs === 4) return 'four';
  return runs === 0 && ownMiss.includes(why) ? 'miss' : null;
}
