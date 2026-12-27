/**
 * Tamil letters: the first letter of a word, all twelve vowels, the eighteen consonants, and words
 * to read. The consonants are taught as schools do, each inside a word with its picture.
 */
import type { Question, Thing } from '../content';
import { big, little, middle, small, upper } from './ages';
import { asks, shows, texts, type Place } from './build';

/** A Tamil word and its first letter. `sounds`: how an English voice reads the word. */
function letter(
  id: string,
  thing: Thing,
  answers: Question['answers'],
  right: Place,
  rest: string,
  sounds: string,
  means: string,
): Question {
  const first = (answers[right] as { text: string }).text;
  const word = first + rest;
  return {
    id,
    topic: 'letters',
    ages: middle,
    answers,
    right,
    picture: { kind: 'word', thing, rest },
    say: {
      ask: {
        en: 'Which letter comes first?',
        ta: 'முதல் எழுத்து எது?',
        // The word itself is only said: written down, it would show the answer.
        enSaid: `This is ${sounds}, ${means}. Which letter comes first?`,
        taSaid: `இது ${word}. முதல் எழுத்து எது?`,
      },
      yes: {
        en: `Yes! ${first}, ${word}!`,
        ta: `ஆமா! ${first}, ${word}!`,
        enSaid: `Yes! ${sounds}!`,
      },
    },
  };
}

/** A vowel and a word that begins with it. `sounds` and `means` are for an English voice. */
const vowel = (
  id: string,
  [letter, ...others]: readonly [string, string, string],
  thing: Thing,
  rest: string,
  sounds: string,
  word: string,
  means: string,
  ages: Question['ages'] = small,
): Question =>
  shows(
    `vowel${id}`,
    'letters',
    ages,
    texts(letter, ...(others as [string, string])),
    { kind: 'word', thing, rest },
    {
      en: `${letter}, ${letter}${rest}!`,
      ta: `${letter}, ${letter}${rest}!`,
      enSaid: `This is ${sounds}. ${word}, ${means}!`,
    },
    'find_letter',
  );
/** A consonant inside a word. It is called by its name: "im", as in maram, a tree. */
const consonant = (
  id: string,
  [letter, ...others]: readonly [string, string, string],
  name: string,
  thing: Thing,
  [before, rest]: readonly [string, string],
  word: string,
  means: string,
): Question =>
  shows(
    `cons${id}`,
    'letters',
    upper,
    texts(letter, ...(others as [string, string])),
    { kind: 'word', thing, before, rest },
    {
      en: `${letter}, ${before}${letter}${rest}!`,
      ta: `${letter}, ${before}${letter}${rest}!`,
      enSaid: `This is ${id}. ${word}, ${means}!`,
      taSaid: `${name}. ${before}${letter}${rest}!`,
    },
    'find_letter',
  );
/** A picture, and the word for it among two others. */
const readWord = (
  id: string,
  thing: Thing,
  answers: readonly [string, string, string],
  right: Place,
  sounds: string,
): Question =>
  asks(
    `read${id}`,
    'letters',
    big,
    texts(...answers),
    right,
    { kind: 'thing', thing },
    { en: 'Which word is this?', ta: 'இந்த படத்துக்கு எந்த சொல்?' },
    {
      en: `Yes! ${answers[right]}!`,
      ta: `ஆமா! ${answers[right]}!`,
      enSaid: `Yes! ${sounds}!`,
    },
  );

export const tamilQuestions: readonly Question[] = [
  letter('amma', 'mother', texts('ஆ', 'அ', 'இ'), 1, 'ம்மா', 'amma', 'mother'),
  letter('aamai', 'turtle', texts('ஆ', 'ஊ', 'இ'), 0, 'மை', 'aamai', 'a turtle'),
  letter('ilai', 'leaf', texts('அ', 'ஏ', 'இ'), 2, 'லை', 'ilai', 'a leaf'),
  letter('oonjal', 'swing', texts('ஊ', 'ஆ', 'ஏ'), 0, 'ஞ்சல்', 'oonjal', 'a swing'),
  letter('eni', 'ladder', texts('ஓ', 'ஏ', 'அ'), 1, 'ணி', 'aeni', 'a ladder'),
  letter('odam', 'boat', texts('இ', 'ஊ', 'ஓ'), 2, 'டம்', 'odam', 'a boat'),
  vowel('a', ['அ', 'உ', 'ஏ'], 'mother', 'ம்மா', 'a', 'amma', 'mother', little),
  vowel('aa', ['ஆ', 'ஈ', 'ஊ'], 'turtle', 'மை', 'aa', 'aamai', 'a turtle', little),
  vowel('i', ['இ', 'அ', 'ஊ'], 'leaf', 'லை', 'i', 'ilai', 'a leaf', little),
  vowel('ii', ['ஈ', 'ஆ', 'ஒ'], 'fly', '', 'ee', 'ee', 'a fly'),
  vowel('u', ['உ', 'ஆ', 'இ'], 'globe', 'லகம்', 'u', 'ulagam', 'the world'),
  vowel('uu', ['ஊ', 'எ', 'அ'], 'swing', 'ஞ்சல்', 'oo', 'oonjal', 'a swing'),
  vowel('e', ['எ', 'உ', 'ஆ'], 'mouse', 'லி', 'e', 'eli', 'a mouse'),
  vowel('ee', ['ஏ', 'அ', 'ஒ'], 'ladder', 'ணி', 'ay', 'aeni', 'a ladder'),
  vowel('ai', ['ஐ', 'அ', 'ஊ'], 'five', 'ந்து', 'ai', 'ainthu', 'five', upper),
  vowel('o', ['ஒ', 'எ', 'இ'], 'camel', 'ட்டகம்', 'o', 'ottagam', 'a camel', upper),
  vowel('oo', ['ஓ', 'உ', 'அ'], 'boat', 'டம்', 'oh', 'odam', 'a boat', upper),
  vowel('au', ['ஔ', 'இ', 'எ'], 'oldlady', 'வையார்', 'au', 'Avvaiyar', 'the poet', upper),
  consonant('ik', ['க்', 'ம்', 'ட்'], 'இக்', 'tomato', ['த', 'காளி'], 'thakkaali', 'a tomato'),
  consonant('ing', ['ங்', 'ப்', 'ய்'], 'இங்', 'conch', ['ச', 'கு'], 'sangu', 'a conch'),
  consonant('ich', ['ச்', 'ல்', 'ம்'], 'இச்', 'lemon', ['எலுமி', 'சை'], 'elumichai', 'a lemon'),
  consonant('inj', ['ஞ்', 'ட்', 'ர்'], 'இஞ்', 'swing', ['ஊ', 'சல்'], 'oonjal', 'a swing'),
  consonant('it', ['ட்', 'ண்', 'வ்'], 'இட்', 'kite', ['ப', 'டம்'], 'pattam', 'a kite'),
  consonant('inn', ['ண்', 'க்', 'ப்'], 'இண்', 'eye', ['க', ''], 'kann', 'an eye'),
  consonant('ith', ['த்', 'ய்', 'ல்'], 'இத்', 'duck', ['வா', 'து'], 'vaathu', 'a duck'),
  consonant('inth', ['ந்', 'ச்', 'ம்'], 'இந்', 'ball', ['ப', 'து'], 'panthu', 'a ball'),
  consonant('ip', ['ப்', 'ஞ்', 'க்'], 'இப்', 'apple', ['ஆ', 'பிள்'], 'aappil', 'an apple'),
  consonant('im', ['ம்', 'த்', 'ள்'], 'இம்', 'tree', ['மர', ''], 'maram', 'a tree'),
  consonant('iy', ['ய்', 'ங்', 'ன்'], 'இய்', 'dog', ['நா', ''], 'naai', 'a dog'),
  consonant('ir', ['ர்', 'ம்', 'க்'], 'இர்', 'car', ['கா', ''], 'kaar', 'a car'),
  consonant('il', ['ல்', 'ச்', 'த்'], 'இல்', 'tooth', ['ப', ''], 'pal', 'a tooth'),
  consonant('iv', ['வ்', 'ட்', 'ல்'], 'இவ்', 'rectangle', ['செ', 'வகம்'], 'sevvagam', 'a rectangle'),
  consonant('izh', ['ழ்', 'க்', 'ட்'], 'இழ்', 'smile', ['மகி', 'ச்சி'], 'magizhchi', 'joy'),
  consonant('ill', ['ள்', 'ம்', 'ச்'], 'இள்', 'radish', ['மு', 'ளங்கி'], 'mullangi', 'a radish'),
  consonant('itr', ['ற்', 'ப்', 'ய்'], 'இற்', 'chair', ['நா', 'காலி'], 'naarkaali', 'a chair'),
  consonant('in', ['ன்', 'ட்', 'ய்'], 'இன்', 'fish', ['மீ', ''], 'meen', 'a fish'),
  readWord('maram', 'tree', ['மரம்', 'பந்து', 'நாய்'], 0, 'maram, a tree'),
  readWord('meen', 'fish', ['கண்', 'மீன்', 'இலை'], 1, 'meen, a fish'),
  readWord('naai', 'dog', ['ஆமை', 'பட்டம்', 'நாய்'], 2, 'naai, a dog'),
  readWord('pandhu', 'ball', ['பந்து', 'வீடு', 'எலி'], 0, 'panthu, a ball'),
  readWord('veedu', 'house', ['மரம்', 'வீடு', 'கண்'], 1, 'veedu, a house'),
  readWord('pattam', 'kite', ['யானை', 'பூ', 'பட்டம்'], 2, 'pattam, a kite'),
  readWord('yaanai', 'elephant', ['யானை', 'மீன்', 'பல்'], 0, 'yaanai, an elephant'),
];
