/**
 * What the screens about players say, in English and Tamil. The Tamil has not been checked by a
 * Tamil reader yet.
 */
import type { Avatar } from '../account/players';
import { inWords } from '../i18n';
import type { PlayLevel } from '../player/style';
import type { Age, Easier } from './core';

const words = {
  title: { en: 'Who is playing?', ta: 'யார் விளையாடுகிறார்?' },
  guest: { en: 'Guest', ta: 'விருந்தினர்' },
  add: { en: 'New player', ta: 'புதிய வீரர்' },
  edit: { en: 'Change players', ta: 'வீரர்களை மாற்று' },
  editDone: { en: 'Done', ta: 'முடிந்தது' },
  toGames: { en: 'To the games', ta: 'விளையாட்டுகளுக்கு' },
  playsNow: { en: 'Plays now', ta: 'இப்போது விளையாடுகிறார்' },
  note: {
    en: 'Players stay on this device. No sign-in, and nothing is sent.',
    ta: 'வீரர்கள் இந்தச் சாதனத்திலேயே இருப்பார்கள். உள்நுழைவு இல்லை, எதுவும் அனுப்பப்படாது.',
  },
  full: {
    en: 'There is room for eight players. Remove one to add another.',
    ta: 'எட்டு வீரர்களுக்கு இடம் உண்டு. இன்னொருவரைச் சேர்க்க ஒருவரை நீக்குங்கள்.',
  },
  nickname: { en: 'Nickname', ta: 'செல்லப்பெயர்' },
  nicknameNote: {
    en: 'A funny name, not the full name.',
    ta: 'ஒரு வேடிக்கையான பெயர், முழுப் பெயர் வேண்டாம்.',
  },
  another: { en: 'Another name', ta: 'வேறு பெயர்' },
  write: { en: 'Write one', ta: 'நானே எழுதுகிறேன்' },
  picture: { en: 'Picture', ta: 'படம்' },
  age: { en: 'Age', ta: 'வயது' },
  ageNote: {
    en: 'For a good start: how fast and how hard. You can change it at any time.',
    ta: 'நல்ல தொடக்கத்திற்கு: எவ்வளவு வேகம், எவ்வளவு கடினம். எப்போது வேண்டுமானாலும் மாற்றலாம்.',
  },
  notSaid: { en: 'Not said', ta: 'சொல்லவில்லை' },
  save: { en: 'Save', ta: 'சேமி' },
  back: { en: 'Back', ta: 'பின்செல்' },
  remove: { en: 'Remove', ta: 'நீக்கு' },
  removeSure: {
    en: 'Press again: this player goes for good',
    ta: 'மீண்டும் அழுத்தவும்: இந்த வீரர் நிரந்தரமாக நீக்கப்படுவார்',
  },
  howHard: { en: 'How hard?', ta: 'எவ்வளவு கடினம்?' },
  easier: { en: 'Make it easier', ta: 'எளிதாக்கு' },
  easierNote: {
    en: 'The next round starts like this. A game that has no use for a wish leaves it out.',
    ta: 'அடுத்த சுற்று இப்படித் தொடங்கும். ஒரு விளையாட்டுக்குத் தேவையில்லாதது விடப்படும்.',
  },
  seniorsNote: {
    en: 'Would you rather play without jumps or squats? Choose it below.',
    ta: 'குதிக்காமல், குனியாமல் விளையாட விருப்பமா? கீழே தேர்ந்தெடுங்கள்.',
  },
  hand: { en: 'Playing hand', ta: 'விளையாடும் கை' },
  left: { en: 'Left', ta: 'இடது' },
  right: { en: 'Right', ta: 'வலது' },
  either: { en: 'Either', ta: 'எதுவும்' },
  sound: { en: 'Sound', ta: 'ஒலி' },
  voice: { en: "Moti's voice", ta: 'மோத்தியின் குரல்' },
  on: { en: 'On', ta: 'உண்டு' },
  off: { en: 'Off', ta: 'இல்லை' },
  loud: { en: 'Loud', ta: 'சத்தமாக' },
  soft: { en: 'Soft', ta: 'மெதுவாக' },
  standard: { en: 'The game decides', ta: 'விளையாட்டே முடிவு செய்யும்' },
  done: { en: 'Done', ta: 'முடிந்தது' },
  reset: { en: 'As at the start', ta: 'தொடக்கத்தில் இருந்தபடி' },
  forWhom: { en: 'For {name}', ta: '{name} அவர்களுக்கு' },
} as const;
export type ProfileWord = keyof typeof words;
export const w = (key: ProfileWord, name = ''): string =>
  inWords(words[key]).replace('{name}', name);

type Pair = { readonly en: string; readonly ta: string };
const levels: Readonly<Record<PlayLevel, Pair>> = {
  easy: { en: 'Easy', ta: 'எளிது' },
  normal: { en: 'Normal', ta: 'நடுத்தரம்' },
  advanced: { en: 'Advanced', ta: 'கடினம்' },
  adaptive: { en: 'Follows you', ta: 'உங்களைப் பின்பற்றும்' },
};
export const levelName = (level: PlayLevel | null): string =>
  level ? inWords(levels[level]) : w('standard');
const levelNotes: Readonly<Record<PlayLevel, Pair>> = {
  easy: { en: 'Calm, with room for mistakes.', ta: 'அமைதியாக, தவறுகளுக்கும் இடம் உண்டு.' },
  normal: { en: 'As the game is meant.', ta: 'விளையாட்டு வடிவமைக்கப்பட்டபடி.' },
  advanced: { en: 'Faster, for those who know it.', ta: 'வேகமாக, பழகியவர்களுக்கு.' },
  adaptive: {
    en: 'Harder when it goes well, easier when not. These scores have a list of their own.',
    ta: 'நன்றாகப் போனால் கடினமாகும், இல்லையென்றால் எளிதாகும். இந்தப் புள்ளிகளுக்குத் தனிப் பட்டியல்.',
  },
};
export const levelNote = (level: PlayLevel | null): string =>
  level
    ? inWords(levelNotes[level])
    : inWords({
        en: 'Every game starts as it usually does.',
        ta: 'ஒவ்வொரு விளையாட்டும் வழக்கம்போல் தொடங்கும்.',
      });

const ages: Readonly<Record<Age, Pair>> = {
  preschool: { en: '3 to 5', ta: '3 முதல் 5' },
  kids: { en: '6 to 10', ta: '6 முதல் 10' },
  teens: { en: '11 to 17', ta: '11 முதல் 17' },
  adults: { en: 'Grown-up', ta: 'பெரியவர்' },
  seniors: { en: 'Older', ta: 'மூத்தவர்' },
};
export const ageName = (age: Age | null): string => (age ? inWords(ages[age]) : w('notSaid'));

const easier: Readonly<Record<Easier, Pair>> = {
  slower: { en: 'Slower', ta: 'மெதுவாக' },
  biggerTargets: { en: 'Bigger targets', ta: 'பெரிய இலக்குகள்' },
  longerWindows: { en: 'More time', ta: 'கூடுதல் நேரம்' },
  noJump: { en: 'No jumping', ta: 'குதிக்க வேண்டாம்' },
  noSquat: { en: 'No squats', ta: 'குனிய வேண்டாம்' },
  seated: { en: 'Sitting down', ta: 'உட்கார்ந்தபடி' },
  calmEffects: { en: 'Calm picture', ta: 'அமைதியான படம்' },
};
export const easierName = (e: Easier): string => inWords(easier[e]);

/** Ready-made names, so that nobody has to type with a remote. At most 16 letters each. */
export const FUNNY: Readonly<Record<Avatar, readonly Pair[]>> = {
  fox: [
    { en: 'Foxy Socks', ta: 'குறும்பு நரி' },
    { en: 'Sneaky Fox', ta: 'வேக நரி' },
  ],
  tiger: [
    { en: 'Tiny Tiger', ta: 'குட்டிப் புலி' },
    { en: 'Tickly Tiger', ta: 'துள்ளும் புலி' },
  ],
  elephant: [
    { en: 'Jumbo Jumper', ta: 'குட்டி யானை' },
    { en: 'Peanut Boss', ta: 'நடன யானை' },
  ],
  peacock: [
    { en: 'Disco Peacock', ta: 'நடன மயில்' },
    { en: 'Feather Star', ta: 'வண்ண மயில்' },
  ],
  robot: [
    { en: 'Robo Giggles', ta: 'சிரிப்பு ரோபோ' },
    { en: 'Beep Boop', ta: 'சூப்பர் ரோபோ' },
  ],
  rocket: [
    { en: 'Rocket Idli', ta: 'இட்லி ராக்கெட்' },
    { en: 'Zoom Zoom', ta: 'வேக ராக்கெட்' },
  ],
  star: [
    { en: 'Sparkle Star', ta: 'மின்னும் மீன்' },
    { en: 'Super Star', ta: 'சூப்பர் ஸ்டார்' },
  ],
  kite: [
    { en: 'Crazy Kite', ta: 'ஆடும் பட்டம்' },
    { en: 'Sky Dancer', ta: 'வானப் பட்டம்' },
  ],
  lotus: [
    { en: 'Lucky Lotus', ta: 'சிரிக்கும் மலர்' },
    { en: 'Flower Power', ta: 'மலர்ச் சக்தி' },
  ],
  owl: [
    { en: 'Sleepy Owl', ta: 'தூங்கும் ஆந்தை' },
    { en: 'Clever Hoot', ta: 'அறிவு ஆந்தை' },
  ],
  turtle: [
    { en: 'Turbo Turtle', ta: 'டர்போ ஆமை' },
    { en: 'Captain Slow', ta: 'வேக ஆமை' },
  ],
  dragon: [
    { en: 'Dosa Dragon', ta: 'தோசை டிராகன்' },
    { en: 'Hiccup Dragon', ta: 'குட்டி டிராகன்' },
  ],
};
/** One that nobody here has; with every press the next one. */
export function funnyName(avatar: Avatar, taken: readonly string[], now = ''): string {
  const all = FUNNY[avatar].map((n) => inWords(n));
  const at = all.indexOf(now);
  const turn = [...all.slice(at + 1), ...all.slice(0, at + 1)];
  return turn.find((n) => !taken.includes(n)) ?? turn[0]!;
}
const ready = new Set(Object.values(FUNNY).flatMap((l) => l.flatMap((n) => [n.en, n.ta])));
export const isFunny = (name: string): boolean => ready.has(name);
