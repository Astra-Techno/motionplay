/**
 * Everything Moti says and the screens show, in English and Tamil. Short spoken Tamil, the way one
 * talks to a child. A line's key is also the file name of its recording (see `voice.ts`).
 */
import { questions, type Question } from './content';

export type Language = 'en' | 'ta';
export const localeOf: Readonly<Record<Language, string>> = { en: 'en-IN', ta: 'ta-IN' };

export interface Words {
  readonly en: string;
  readonly ta: string;
  /** What is said, where it differs from what is shown. */
  readonly enSaid?: string;
  readonly taSaid?: string;
  /** English words that stay English in Tamil too ("A for apple"): said in English in both. */
  readonly only?: 'en';
}

/** Moti's lines that belong to no question. */
export const motiLines = {
  hello: {
    en: "Hi! I'm Moti. Raise one hand to start!",
    ta: 'வணக்கம்! நான் மோத்தி. ஆரம்பிக்க ஒரு கையை தூக்கு!',
  },
  practice: {
    en: 'Go to the star. Then raise your hand!',
    ta: 'நட்சத்திரத்துக்கு போ. அப்புறம் கையை தூக்கு!',
  },
  ready: { en: 'Super! Now the questions!', ta: 'சூப்பர்! இப்போ கேள்விகள்!' },
  hint_numbers: { en: "Almost! Let's count together!", ta: 'கிட்ட வந்துட்ட! சேர்ந்து எண்ணலாம்!' },
  hint_shapes: {
    en: 'Almost! Look, find this shape!',
    ta: 'கிட்ட வந்துட்ட! இதே வடிவத்தை கண்டுபிடி!',
  },
  hint_letters: {
    en: 'Almost! Look at the first letter!',
    ta: 'கிட்ட வந்துட்ட! முதல் எழுத்தை பாரு!',
  },
  hint_english: { en: 'Almost! Look, find this one!', ta: 'கிட்ட வந்துட்ட! இதையே கண்டுபிடி!' },
  yes: { en: 'Yes!', ta: 'ஆமா!' },
  find_number: { en: 'Now find that number!', ta: 'அந்த எண்ணை கண்டுபிடி!' },
  find_letter: { en: 'Now find that letter!', ta: 'அந்த எழுத்தை கண்டுபிடி!' },
  find_word: { en: 'Now find that word!', ta: 'அந்த சொல்லை கண்டுபிடி!' },
  show: { en: "It's this one! Come here!", ta: 'இது தான்! இங்க வா!' },
  nudge: {
    en: 'Take your time. Go to an answer and raise your hand!',
    ta: 'மெதுவா யோசி. பதில் கிட்ட போய் கையை தூக்கு!',
  },
  away: { en: 'Where are you? Come back!', ta: 'எங்க போயிட்ட? திரும்பி வா!' },
  done: { en: 'Well done! You answered all five!', ta: 'அருமை! அஞ்சுக்கும் பதில் சொல்லிட்ட!' },
  next: { en: 'Who wants to play next?', ta: 'அடுத்து யாரு விளையாட போறீங்க?' },
} as const satisfies Record<string, Words>;

export const lines: Readonly<Record<string, Words>> = {
  ...motiLines,
  ...Object.fromEntries(
    questions.flatMap((q): [string, Words][] =>
      'tell' in q.say
        ? [[`tell_${q.id}`, q.say.tell]]
        : [
            [`ask_${q.id}`, q.say.ask],
            [`yes_${q.id}`, q.say.yes],
          ],
    ),
  ),
};

/** The lines of a question by what they are for. `tell`: Moti shows the answer first. */
export function linesOf(q: Question): { tell?: string; ask: string; yes: string } {
  if ('tell' in q.say) return { tell: `tell_${q.id}`, ask: q.say.find, yes: `tell_${q.id}` };
  return { ask: `ask_${q.id}`, yes: `yes_${q.id}` };
}
/** The language a line is said in. */
export const spokenIn = (key: string, language: Language): Language => lines[key]?.only ?? language;

export const shown = (key: string, language: Language): string => lines[key]?.[language] ?? '';
export const said = (key: string, language: Language): string => {
  const l = spokenIn(key, language);
  return lines[key]?.[`${l}Said`] ?? shown(key, l);
};

/** Words on the screens that nobody says. */
export const screen = {
  lead: { en: 'Step to the answer and raise your hand!', ta: 'பதில் கிட்ட போய் கையை தூக்கு!' },
  play: { en: 'PLAY', ta: 'விளையாடு' },
  again: { en: 'AGAIN', ta: 'மறுபடியும்' },
  raise: { en: 'Raise a hand to start', ta: 'ஆரம்பிக்க கையை தூக்கு' },
  raiseAgain: { en: 'Raise a hand to play again', ta: 'மறுபடி விளையாட கையை தூக்கு' },
  no_body: { en: 'Step in front of the camera', ta: 'கேமரா முன்னாடி வா' },
  stand_still: { en: 'Stand still for a moment', ta: 'கொஞ்சம் அசையாம நில்லு' },
  step_back: { en: 'Step back a little', ta: 'கொஞ்சம் பின்னாடி போ' },
  come_closer: { en: 'Come a little closer', ta: 'கொஞ்சம் கிட்ட வா' },
  keys: { en: 'Left and Right move, Up answers', ta: 'இடது, வலது: நகர. மேலே: பதில்' },
  language: { en: 'Language', ta: 'மொழி' },
  topic: { en: 'Questions', ta: 'கேள்விகள்' },
  answer: { en: 'Answer with', ta: 'பதில் சொல்ல' },
  hand: { en: 'Raised hand', ta: 'கையை தூக்கி' },
  jump: { en: 'Hand or jump', ta: 'கை அல்லது குதித்து' },
  mixed: { en: 'A bit of all', ta: 'எல்லாம் கலந்து' },
  numbers: { en: 'Numbers', ta: 'எண்கள்' },
  shapes: { en: 'Shapes', ta: 'வடிவங்கள்' },
  letters: { en: 'Tamil letters', ta: 'தமிழ் எழுத்துகள்' },
  english: { en: 'English ABC', ta: 'ஆங்கிலம் ABC' },
  stepRaise: { en: 'Step to an answer', ta: 'பதில் கிட்ட போ' },
  handUp: { en: 'Raise your hand', ta: 'கையை தூக்கு' },
  back: { en: 'Come back!', ta: 'திரும்பி வா!' },
  go: { en: 'Here we go!', ta: 'தொடங்கலாம்!' },
  great: { en: 'WELL DONE!', ta: 'அருமை!' },
  first: { en: 'right on the first try', ta: 'முதல் முயற்சியிலேயே சரி' },
  practise: { en: 'Look at these again', ta: 'இதை மறுபடி பார்க்கலாம்' },
  noVoice: {
    en: 'This device has no Tamil voice, so Moti only shows the words for now.',
    ta: 'இந்த கருவியில் தமிழ் குரல் இல்லை. மோத்தி எழுத்தில் மட்டும் சொல்லும்.',
  },
} as const satisfies Record<string, Words>;
