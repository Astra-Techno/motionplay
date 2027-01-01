/**
 * Everything Moti says and the screens show, in English and Tamil. Short spoken Tamil, the way one
 * talks to a child. A line's key is also the file name of its recording (see `voice.ts`).
 */
import { spokenIn as languageOf, type Language, type VoiceLine } from '@mp/game-kit';
import { questions, type Question } from './content';

export { localeOf, type Language } from '@mp/game-kit';
export type Words = VoiceLine;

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
  practice_sit: {
    en: 'Where is the star? Raise the hand on that side!',
    ta: 'நட்சத்திரம் எங்க? அந்த பக்க கையை தூக்கு!',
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
  hint_colours: { en: 'Almost! Look, find this colour!', ta: 'கிட்ட வந்துட்ட! இதே நிறத்தை கண்டுபிடி!' },
  hint_food: { en: 'Almost! Look, find this one!', ta: 'கிட்ட வந்துட்ட! இதையே கண்டுபிடி!' },
  hint_animals: { en: 'Almost! Look, find this one!', ta: 'கிட்ட வந்துட்ட! இதையே கண்டுபிடி!' },
  hint_objects: { en: 'Almost! Look, find this one!', ta: 'கிட்ட வந்துட்ட! இதையே கண்டுபிடி!' },
  hint_puzzles: { en: 'Almost! Look once more!', ta: 'கிட்ட வந்துட்ட! இன்னொரு தடவை பாரு!' },
  hint_memory: { en: 'Almost! Look, here they are!', ta: 'கிட்ட வந்துட்ட! இதோ பாரு!' },
  next_one: { en: 'What comes next?', ta: 'அடுத்து என்ன வரும்?' },
  yes_next: { en: 'Yes! That one comes next!', ta: 'ஆமா! அடுத்து அது தான் வரும்!' },
  odd_one: { en: 'Which one does not belong?', ta: 'கூட்டத்தில் சேராதது எது?' },
  odd_food: { en: 'Yes! The other two are food!', ta: 'ஆமா! மத்த ரெண்டும் சாப்பிடுறது!' },
  odd_animals: { en: 'Yes! The other two are animals!', ta: 'ஆமா! மத்த ரெண்டும் விலங்குகள்!' },
  odd_home: {
    en: 'Yes! The other two are things at home!',
    ta: 'ஆமா! மத்த ரெண்டும் வீட்டு பொருள்கள்!',
  },
  odd_wings: {
    en: 'Yes! The other two have wings!',
    ta: 'ஆமா! மத்த ரெண்டுக்கும் இறக்கை இருக்கு!',
  },
  odd_wheels: {
    en: 'Yes! The other two have wheels!',
    ta: 'ஆமா! மத்த ரெண்டுக்கும் சக்கரம் இருக்கு!',
  },
  odd_ground: {
    en: 'Yes! The other two grow under the ground!',
    ta: 'ஆமா! மத்த ரெண்டும் மண்ணுக்கு அடியில விளையும்!',
  },
  odd_legs: {
    en: 'Yes! The other two have four legs!',
    ta: 'ஆமா! மத்த ரெண்டுக்கும் நாலு கால்!',
  },
  look: { en: 'Look well, and remember!', ta: 'நல்லா பாரு, ஞாபகம் வெச்சுக்கோ!' },
  where_was: { en: 'Where was this one?', ta: 'இது எங்க இருந்துச்சு?' },
  yes_memory: { en: 'Yes! You remembered!', ta: 'ஆமா! உனக்கு ஞாபகம் இருக்கு!' },
  yes: { en: 'Yes!', ta: 'ஆமா!' },
  find_number: { en: 'Now find that number!', ta: 'அந்த எண்ணை கண்டுபிடி!' },
  find_letter: { en: 'Now find that letter!', ta: 'அந்த எழுத்தை கண்டுபிடி!' },
  find_word: { en: 'Now find that word!', ta: 'அந்த சொல்லை கண்டுபிடி!' },
  find_colour: { en: 'Now find that colour!', ta: 'அந்த நிறத்தை கண்டுபிடி!' },
  find_it: { en: 'Now find it!', ta: 'இப்போ அதை கண்டுபிடி!' },
  show: { en: "It's this one! Come here!", ta: 'இது தான்! இங்க வா!' },
  nudge: {
    en: 'Take your time. Go to an answer and raise your hand!',
    ta: 'மெதுவா யோசி. பதில் கிட்ட போய் கையை தூக்கு!',
  },
  nudge_sit: {
    en: 'Take your time. Raise the hand on that side, or both for the middle!',
    ta: 'மெதுவா யோசி. அந்த பக்க கையை தூக்கு, நடுவுக்கு ரெண்டு கையும்!',
  },
  show_sit: { en: "It's this one! Raise your hand!", ta: 'இது தான்! கையை தூக்கு!' },
  away: { en: 'Where are you? Come back!', ta: 'எங்க போயிட்ட? திரும்பி வா!' },
  done: { en: 'Well done! You answered all five!', ta: 'அருமை! அஞ்சுக்கும் பதில் சொல்லிட்ட!' },
  done_ten: { en: 'Well done! You answered all ten!', ta: 'அருமை! பத்துக்கும் பதில் சொல்லிட்ட!' },
  next: { en: 'Who wants to play next?', ta: 'அடுத்து யாரு விளையாட போறீங்க?' },
} as const satisfies Record<string, Words>;

/** A line that no question owns. */
export type SharedLine = keyof typeof motiLines;

export const lines: Readonly<Record<string, Words>> = {
  ...motiLines,
  ...Object.fromEntries(
    questions.flatMap((q): [string, Words][] =>
      'tell' in q.say
        ? [[`tell_${q.id}`, q.say.tell]]
        : typeof q.say.ask === 'string' || typeof q.say.yes === 'string'
          ? []
          : [
              [`ask_${q.id}`, q.say.ask],
              [`yes_${q.id}`, q.say.yes],
            ],
    ),
  ),
};

/** The lines of a question by what they are for. `tell`: Moti shows something first. */
export function linesOf(q: Question): { tell?: string; ask: string; yes: string } {
  if (!('tell' in q.say) && typeof q.say.ask === 'string') {
    const { look, ask, yes } = q.say as Extract<Question['say'], { ask: SharedLine }>;
    return { ...(look ? { tell: look } : {}), ask, yes };
  }
  if ('tell' in q.say) return { tell: `tell_${q.id}`, ask: q.say.find, yes: `tell_${q.id}` };
  return { ask: `ask_${q.id}`, yes: `yes_${q.id}` };
}
/** The language a line is said in. */
export const spokenIn = (key: string, language: Language): Language =>
  languageOf(lines[key], language);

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
  lead_sit: {
    en: 'Raise your left or right hand, or both for the middle!',
    ta: 'இடது கை, வலது கை, நடுவுக்கு ரெண்டு கையும் தூக்கு!',
  },
  age: { en: 'Age', ta: 'வயது' },
  all: { en: 'All ages', ta: 'எல்லா வயதும்' },
  little: { en: '3 to 5', ta: '3 முதல் 5' },
  middle: { en: '5 to 7', ta: '5 முதல் 7' },
  big: { en: '7 to 10', ta: '7 முதல் 10' },
  grownups: { en: 'For grown-ups', ta: 'பெரியவங்களுக்கு' },
  open: { en: 'Set up…', ta: 'அமைப்பு…' },
  done: { en: 'Done', ta: 'முடிஞ்சது' },
  how: { en: 'Playing', ta: 'விளையாடுற விதம்' },
  stand: { en: 'Standing', ta: 'நின்னு' },
  sit: { en: 'Sitting', ta: 'உட்கார்ந்து' },
  reach: { en: 'Step to a board', ta: 'பலகைக்கு அடி' },
  small: { en: 'Small', ta: 'சின்னது' },
  normal: { en: 'Normal', ta: 'சாதாரணம்' },
  wide: { en: 'Big', ta: 'பெருசு' },
  hold: { en: 'Hold the hand up', ta: 'கை தூக்கி நிக்க' },
  short: { en: 'Shortly', ta: 'கொஞ்ச நேரம்' },
  long: { en: 'Longer', ta: 'அதிக நேரம்' },
  mixes: { en: 'In a bit of all', ta: 'கலந்து வர்றது' },
  help: {
    en: 'While playing: OK says it again, Right goes to the next question. Nothing is timed.',
    ta: 'விளையாடும்போது: OK மறுபடி சொல்லும், வலது அடுத்த கேள்வி. நேர கணக்கு இல்ல.',
  },
  sitRaise: { en: 'Left hand, right hand, or both', ta: 'இடது கை, வலது கை, இல்ல ரெண்டும்' },
  hand: { en: 'Raised hand', ta: 'கையை தூக்கி' },
  jump: { en: 'Hand or jump', ta: 'கை அல்லது குதித்து' },
  mixed: { en: 'A bit of all', ta: 'எல்லாம் கலந்து' },
  numbers: { en: 'Numbers', ta: 'எண்கள்' },
  shapes: { en: 'Shapes', ta: 'வடிவங்கள்' },
  letters: { en: 'Tamil letters', ta: 'தமிழ் எழுத்துகள்' },
  english: { en: 'English ABC', ta: 'ஆங்கிலம் ABC' },
  colours: { en: 'Colours', ta: 'நிறங்கள்' },
  food: { en: 'Fruits and vegetables', ta: 'பழம், காய்' },
  animals: { en: 'Animals', ta: 'விலங்குகள்' },
  objects: { en: 'Things at home', ta: 'வீட்டு பொருள்கள்' },
  puzzles: { en: 'Puzzles', ta: 'புதிர்கள்' },
  memory: { en: 'Remember it', ta: 'ஞாபகம்' },
  length: { en: 'Questions a round', ta: 'ஒரு சுற்றில் கேள்விகள்' },
  level: { en: 'How hard', ta: 'எவ்வளவு கஷ்டம்' },
  adaptive: { en: 'Follows the child', ta: 'குழந்தையை பொறுத்து' },
  easy: { en: 'Easier', ta: 'சுலபம்' },
  any: { en: 'Any', ta: 'எதுவும்' },
  advanced: { en: 'Harder', ta: 'கஷ்டம்' },
  class: { en: 'Class page', ta: 'வகுப்பு பக்கம்' },
  classLead: {
    en: 'How the whole class answered on this device. No names, no faces; nothing leaves this device.',
    ta: 'இந்த கருவியில் வகுப்பு முழுவதும் சொன்ன பதில்கள். பெயர் இல்லை, முகம் இல்லை; எதுவும் வெளியே போகாது.',
  },
  classOn: { en: 'Counting', ta: 'கணக்கு' },
  on: { en: 'On', ta: 'ஆன்' },
  off: { en: 'Off', ta: 'ஆஃப்' },
  clear: { en: 'Clear the page', ta: 'பக்கத்தை அழி' },
  classEmpty: { en: 'Nothing counted yet.', ta: 'இன்னும் எதுவும் கணக்கில் இல்லை.' },
  classRounds: { en: 'rounds', ta: 'சுற்றுகள்' },
  classFirst: { en: 'right on the first try', ta: 'முதல் முயற்சியிலேயே சரி' },
  classHelp: { en: 'Often needed help', ta: 'அடிக்கடி உதவி தேவைப்பட்டது' },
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
