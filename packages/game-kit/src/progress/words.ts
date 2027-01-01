/** What the goals' own screens say. No Tamil reader has checked the Tamil yet. */
import { inWords } from '../i18n';
import type { PlayLevel } from '../player/style';
import type { Words } from './types';

const words = {
  title: { en: 'Goals', ta: 'இலக்குகள்' },
  tabToday: { en: 'Today', ta: 'இன்று' },
  tabGames: { en: 'Games', ta: 'விளையாட்டுகள்' },
  tabExtras: { en: 'Extras', ta: 'பரிசுகள்' },
  tabNumbers: { en: 'Numbers', ta: 'எண்கள்' },
  ready: { en: 'Done', ta: 'முடிந்தது' },
  today: { en: 'Today', ta: 'இன்று' },
  week: { en: 'This week', ta: 'இந்த வாரம்' },
  todayNote: {
    en: 'Only if you like. Tomorrow there are new ones, and nothing is lost.',
    ta: 'விருப்பம் இருந்தால் மட்டும். நாளை புதியவை வரும், எதுவும் இழப்பதில்லை.',
  },
  challengeDone: { en: 'Done. Well played!', ta: 'முடிந்தது. அருமை!' },
  play: { en: 'Play', ta: 'விளையாடு' },
  anyGame: { en: 'Any game', ta: 'எந்த விளையாட்டும்' },
  noneToday: {
    en: 'No challenge today. Just play what you like.',
    ta: 'இன்று சவால் இல்லை. பிடித்ததை விளையாடுங்கள்.',
  },
  path: { en: 'The path', ta: 'பாதை' },
  achievements: { en: 'Achievements', ta: 'சாதனைகள்' },
  missions: { en: 'Small goals', ta: 'சின்ன இலக்குகள்' },
  bests: { en: 'Personal bests', ta: 'சொந்தச் சாதனை' },
  noGoals: {
    en: 'This game has no goals of its own. Your best is kept all the same.',
    ta: 'இந்த விளையாட்டுக்குத் தனி இலக்குகள் இல்லை. உங்கள் சிறந்த முடிவு சேமிக்கப்படும்.',
  },
  count: { en: '{n} of {of}', ta: '{of} இல் {n}' },
  plain: { en: 'Plain', ta: 'சாதாரணம்' },
  menuColour: { en: 'Colour of the menu pages', ta: 'பட்டிப் பக்கங்களின் நிறம்' },
  frame: { en: 'Ring around your picture', ta: 'உங்கள் படத்தைச் சுற்றிய வளையம்' },
  inGames: { en: 'In the games', ta: 'விளையாட்டுகளில்' },
  inUse: { en: 'In use', ta: 'பயன்பாட்டில்' },
  from: { en: 'With {n} achievements', ta: '{n} சாதனைகளுடன்' },
  fromOne: { en: 'With your first achievement', ta: 'முதல் சாதனையுடன்' },
  chooseInGame: { en: 'Choose it in the game', ta: 'விளையாட்டில் தேர்ந்தெடுங்கள்' },
  extrasNote: {
    en: 'Extras are only for the eye. Everything to play is open from the start.',
    ta: 'இவை அழகுக்கு மட்டும். விளையாட எல்லாமே முதலிலிருந்தே திறந்திருக்கும்.',
  },
  rounds: { en: 'Rounds', ta: 'ஆட்டங்கள்' },
  practice: { en: 'Practice', ta: 'பயிற்சி' },
  minutes: { en: 'Minutes', ta: 'நிமிடங்கள்' },
  all: { en: 'All together', ta: 'மொத்தம்' },
  nothingYet: {
    en: 'Nothing yet. After a round its numbers stand here.',
    ta: 'இன்னும் எதுவும் இல்லை. ஓர் ஆட்டத்துக்குப் பின் எண்கள் இங்கே வரும்.',
  },
  numbersNote: {
    en: 'Kept on this device only. Camera pictures are never kept.',
    ta: 'இந்தச் சாதனத்தில் மட்டும் சேமிக்கப்படும். கேமரா படங்கள் சேமிக்கப்படுவதில்லை.',
  },
  forget: { en: 'Delete these goals', ta: 'இந்த இலக்குகளை அழி' },
  forgetSure: { en: 'Press again to delete', ta: 'அழிக்க மீண்டும் அழுத்துங்கள்' },
  forgotten: { en: 'Deleted', ta: 'அழிக்கப்பட்டது' },
  off: { en: 'Goals and challenges are off', ta: 'இலக்குகளும் சவால்களும் நிறுத்தப்பட்டுள்ளன' },
  offNote: {
    en: 'Nothing is counted. What you reached before is still there.',
    ta: 'எதுவும் எண்ணப்படவில்லை. முன்பு அடைந்தவை அப்படியே உள்ளன.',
  },
  turnOn: { en: 'Turn on', ta: 'இயக்கு' },
  level_easy: { en: 'Easy', ta: 'எளிது' },
  level_normal: { en: 'Normal', ta: 'இயல்பு' },
  level_advanced: { en: 'Advanced', ta: 'கடினம்' },
  level_adaptive: { en: 'Follows you', ta: 'உங்களைப் பின்பற்றும்' },
  helped: { en: 'with help', ta: 'உதவியுடன்' },
  // After a round.
  newBest: { en: 'New best: {n} {unit}', ta: 'புதிய சாதனை: {n} {unit}' },
  newAchievement: { en: 'Achievement: {name}', ta: 'சாதனை: {name}' },
  newChallenge: { en: 'Challenge done: {name}', ta: 'சவால் முடிந்தது: {name}' },
  newMission: { en: 'Goal reached: {name}', ta: 'இலக்கு அடைந்தீர்கள்: {name}' },
  challenges: { en: "Today's challenges", ta: 'இன்றைய சவால்கள்' },
  studioToday: { en: "Today's challenge", ta: 'இன்றைய சவால்' },
} as const satisfies Record<string, Words>;
export type GoalText = keyof typeof words;

/** Reactive, like the kit's `t`. */
export const g = (key: GoalText, put: Readonly<Record<string, string | number>> = {}): string =>
  inWords(words[key]).replace(/\{(\w+)\}/g, (whole, name: string) => String(put[name] ?? whole));
export const levelName = (level: string): string =>
  `level_${level}` in words ? g(`level_${level as PlayLevel}`) : level;
