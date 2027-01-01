/** What the menu says, in English and Tamil. The Tamil has not been checked by a Tamil reader yet. */
import type { AnyShelf } from '../game/shelves';
import { inWords, language } from '../i18n';

type Pair = { readonly en: string; readonly ta: string };
const shelves: Readonly<Record<AnyShelf, Pair>> = {
  quick: { en: 'Quick Play', ta: 'உடனே விளையாடு' },
  recent: { en: 'Recently Played', ta: 'அண்மையில் ஆடியவை' },
  challenges: { en: 'Challenges', ta: 'சவால்கள்' },
  sports: { en: 'Sports', ta: 'விளையாட்டு' },
  adventure: { en: 'Adventure', ta: 'சாகசம்' },
  learning: { en: 'Learning', ta: 'கற்றல்' },
  dance: { en: 'Dance & Entertainment', ta: 'நடனம், பொழுதுபோக்கு' },
  creativity: { en: 'Creativity', ta: 'படைப்பாற்றல்' },
  relaxation: { en: 'Relaxation', ta: 'அமைதி' },
  family: { en: 'Family', ta: 'குடும்பம்' },
};
export const shelfName = (id: AnyShelf): string => inWords(shelves[id]);

const words = {
  again: { en: 'Play again', ta: 'மீண்டும் விளையாடு' },
  session: { en: 'The session goes on', ta: 'உங்கள் நேரம் தொடர்கிறது' },
  minutes: { en: '{n} min left', ta: 'இன்னும் {n} நிமிடம்' },
  exhibition: { en: 'Exhibition', ta: 'கண்காட்சி' },
  exhibitionOn: { en: 'Exhibition is on', ta: 'கண்காட்சி நடக்கிறது' },
  showIn: { en: 'The show goes on in {n} s', ta: 'காட்சி {n} நொடியில் தொடரும்' },
  games: { en: 'Games', ta: 'விளையாட்டுகள்' },
  kinds: { en: 'Kinds of games', ta: 'விளையாட்டு வகைகள்' },
  none: {
    en: 'No game is open here at the moment.',
    ta: 'இப்போது இங்கே எந்த விளையாட்டும் திறந்திருக்கவில்லை.',
  },
  privacy: {
    en: 'Camera pictures stay on your own devices',
    ta: 'கேமராப் படங்கள் உங்கள் சாதனங்களிலேயே இருக்கும்',
  },
} as const;
export const hw = (key: keyof typeof words, n: number | string = ''): string =>
  inWords(words[key]).replace('{n}', String(n));

/** What `describeCamera` says, for somebody who reads Tamil. */
const camera: Readonly<Record<string, string>> = {
  'Camera ready': 'கேமரா தயார்',
  'Phone camera connected': 'ஃபோன் கேமரா இணைந்தது',
  'Phone camera lost': 'ஃபோன் கேமரா துண்டிக்கப்பட்டது',
  'No home Wi-Fi': 'வீட்டு Wi-Fi இல்லை',
  'Connect a phone camera': 'ஃபோன் கேமராவை இணையுங்கள்',
  'Looking for a camera': 'கேமராவைத் தேடுகிறது',
  'No camera found': 'கேமரா இல்லை',
};
export const cameraWords = (text: string): string =>
  language.value === 'ta'
    ? (camera[text] ?? text.replace(/^Phone camera: /, 'ஃபோன் கேமரா: '))
    : text;
