/** Counting, the order of the numbers, adding and taking away. */
import type { Question, Thing } from '../content';
import { big, little, middle, small, upper } from './ages';
import { asks, numbers, type Place } from './build';

const english =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  );
const word = (n: number) => english[n]!;
const upper1 = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** One to ten: Moti shows the number with as many things, then the child finds it. */
const number = (
  value: number,
  thing: Thing,
  others: readonly [number, number],
  en: string,
  ta: string,
): Question => ({
  id: `n${value}`,
  topic: 'numbers',
  ages: value <= 5 ? little : small,
  answers: numbers(value, ...others),
  right: 0,
  picture: { kind: 'count', thing, groups: [value] },
  say: { tell: { en: `This is ${en}!`, ta: `இது ${ta}!` }, find: 'find_number' },
});

/**
 * A sum with things to count, or for big children with the way through ten, shown as a hint.
 * `ta`: the question and the answer as they are said.
 */
function sum(
  a: number,
  sign: '+' | '−',
  b: number,
  answers: readonly [number, number, number],
  right: Place,
  help: Thing | readonly string[],
  ages: Question['ages'],
  ta: readonly [ask: string, yes: string],
): Question {
  const plus = sign === '+';
  const picture: Question['picture'] =
    typeof help !== 'string'
      ? { kind: 'steps', steps: help }
      : plus
        ? { kind: 'count', thing: help, groups: [a, b] }
        : { kind: 'take', thing: help, from: a, away: b };
  const shown = `${a} ${sign} ${b} = ?`;
  const done = word(plus ? a + b : a - b);
  return asks(
    `${plus ? 'add' : 'take'}${a}${b}`,
    'numbers',
    ages,
    numbers(...answers),
    right,
    picture,
    {
      en: shown,
      ta: shown,
      enSaid: `How much is ${word(a)} ${plus ? 'plus' : 'take away'} ${word(b)}?`,
      taSaid: ta[0],
    },
    {
      en: plus
        ? `Yes! ${upper1(word(a))} and ${word(b)} make ${done}!`
        : `Yes! ${upper1(word(a))} take away ${word(b)} is ${done}!`,
      ta: ta[1],
    },
  );
}
/** Numbers in a row, with one missing. */
const row = (
  id: string,
  ages: Question['ages'],
  answers: readonly [number, number, number],
  right: Place,
  numbersInRow: readonly (number | null)[],
  ask: Question['say'] extends infer S ? (S extends { ask: infer W } ? W : never) : never,
  yes: { en: string; ta: string },
): Question =>
  asks(
    id,
    'numbers',
    ages,
    numbers(...answers),
    right,
    { kind: 'line', row: numbersInRow },
    ask,
    yes,
  );

export const numberQuestions: readonly Question[] = [
  number(1, 'sun', [4, 8], 'one', 'ஒண்ணு'),
  number(2, 'kite', [5, 10], 'two', 'ரெண்டு'),
  number(3, 'fish', [7, 10], 'three', 'மூணு'),
  number(4, 'apple', [8, 2], 'four', 'நாலு'),
  number(5, 'ball', [9, 1], 'five', 'அஞ்சு'),
  number(6, 'egg', [3, 10], 'six', 'ஆறு'),
  number(7, 'flower', [4, 9], 'seven', 'ஏழு'),
  number(8, 'orange', [5, 2], 'eight', 'எட்டு'),
  number(9, 'leaf', [3, 7], 'nine', 'ஒன்பது'),
  number(10, 'mango', [6, 4], 'ten', 'பத்து'),
  {
    id: 'mangoes',
    ages: small,
    topic: 'numbers',
    answers: numbers(2, 3, 5),
    right: 1,
    picture: { kind: 'count', thing: 'mango', groups: [3] },
    say: {
      ask: { en: 'How many mangoes?', ta: 'எத்தனை மாம்பழம்?' },
      yes: { en: 'Yes! Three mangoes!', ta: 'ஆமா! மூணு மாம்பழம்!' },
    },
  },
  {
    id: 'flowers',
    ages: small,
    topic: 'numbers',
    answers: numbers(4, 5, 7),
    right: 1,
    picture: { kind: 'count', thing: 'flower', groups: [5] },
    say: {
      ask: { en: 'How many flowers?', ta: 'எத்தனை பூ?' },
      yes: { en: 'Yes! Five flowers!', ta: 'ஆமா! அஞ்சு பூ!' },
    },
  },
  {
    id: 'after5',
    ages: middle,
    topic: 'numbers',
    answers: numbers(4, 6, 2),
    right: 1,
    picture: { kind: 'line', row: [1, 2, 3, 4, 5, null] },
    say: {
      ask: {
        en: 'What comes after 5?',
        ta: '5-க்கு அப்புறம் என்ன?',
        enSaid: 'What comes after five?',
        taSaid: 'அஞ்சுக்கு அப்புறம் என்ன?',
      },
      yes: { en: 'Yes! Six!', ta: 'ஆமா! ஆறு!' },
    },
  },
  {
    id: 'after8',
    ages: middle,
    topic: 'numbers',
    answers: numbers(9, 4, 2),
    right: 0,
    picture: { kind: 'line', row: [5, 6, 7, 8, null] },
    say: {
      ask: {
        en: 'What comes after 8?',
        ta: '8-க்கு அப்புறம் என்ன?',
        enSaid: 'What comes after eight?',
        taSaid: 'எட்டுக்கு அப்புறம் என்ன?',
      },
      yes: { en: 'Yes! Nine!', ta: 'ஆமா! ஒன்பது!' },
    },
  },
  {
    id: 'before3',
    ages: middle,
    topic: 'numbers',
    answers: numbers(6, 2, 9),
    right: 1,
    picture: { kind: 'line', row: [null, 3, 4, 5] },
    say: {
      ask: {
        en: 'What comes just before 3?',
        ta: '3-க்கு முன்னாடி என்ன?',
        enSaid: 'What comes just before three?',
        taSaid: 'மூணுக்கு முன்னாடி என்ன?',
      },
      yes: { en: 'Yes! Two!', ta: 'ஆமா! ரெண்டு!' },
    },
  },
  {
    id: 'between',
    ages: upper,
    topic: 'numbers',
    answers: numbers(2, 7, 4),
    right: 2,
    picture: { kind: 'line', row: [3, null, 5] },
    say: {
      ask: {
        en: 'What comes between 3 and 5?',
        ta: '3-க்கும் 5-க்கும் நடுவுல என்ன?',
        enSaid: 'What comes between three and five?',
        taSaid: 'மூணுக்கும் அஞ்சுக்கும் நடுவுல என்ன?',
      },
      yes: { en: 'Yes! Three, four, five!', ta: 'ஆமா! மூணு, நாலு, அஞ்சு!' },
    },
  },
  {
    id: 'add32',
    ages: middle,
    topic: 'numbers',
    answers: numbers(5, 3, 8),
    right: 0,
    picture: { kind: 'count', thing: 'apple', groups: [3, 2] },
    say: {
      ask: {
        en: '3 + 2 = ?',
        ta: '3 + 2 = ?',
        enSaid: 'How much is three plus two?',
        taSaid: 'மூணும் ரெண்டும் எவ்வளவு?',
      },
      yes: { en: 'Yes! Three and two make five!', ta: 'ஆமா! மூணும் ரெண்டும் அஞ்சு!' },
    },
  },
  {
    id: 'add22',
    ages: middle,
    topic: 'numbers',
    answers: numbers(3, 4, 5),
    right: 1,
    picture: { kind: 'count', thing: 'mango', groups: [2, 2] },
    say: {
      ask: {
        en: '2 + 2 = ?',
        ta: '2 + 2 = ?',
        enSaid: 'How much is two plus two?',
        taSaid: 'ரெண்டும் ரெண்டும் எவ்வளவு?',
      },
      yes: { en: 'Yes! Two and two make four!', ta: 'ஆமா! ரெண்டும் ரெண்டும் நாலு!' },
    },
  },
  {
    id: 'add43',
    ages: upper,
    topic: 'numbers',
    answers: numbers(5, 7, 9),
    right: 1,
    picture: { kind: 'count', thing: 'ball', groups: [4, 3] },
    say: {
      ask: {
        en: '4 + 3 = ?',
        ta: '4 + 3 = ?',
        enSaid: 'How much is four plus three?',
        taSaid: 'நாலும் மூணும் எவ்வளவு?',
      },
      yes: { en: 'Yes! Four and three make seven!', ta: 'ஆமா! நாலும் மூணும் ஏழு!' },
    },
  },
  sum(1, '+', 1, [2, 5, 4], 0, 'sun', middle, ['ஒண்ணும் ஒண்ணும் எவ்வளவு?', 'ஆமா! ஒண்ணும் ஒண்ணும் ரெண்டு!']),
  sum(2, '+', 1, [5, 3, 8], 1, 'kite', middle, ['ரெண்டும் ஒண்ணும் எவ்வளவு?', 'ஆமா! ரெண்டும் ஒண்ணும் மூணு!']),
  sum(5, '+', 3, [6, 10, 8], 2, 'egg', upper, ['அஞ்சும் மூணும் எவ்வளவு?', 'ஆமா! அஞ்சும் மூணும் எட்டு!']),
  sum(4, '+', 4, [8, 5, 10], 0, 'fish', upper, ['நாலும் நாலும் எவ்வளவு?', 'ஆமா! நாலும் நாலும் எட்டு!']),
  sum(5, '+', 5, [8, 10, 7], 1, 'orange', upper, ['அஞ்சும் அஞ்சும் எவ்வளவு?', 'ஆமா! அஞ்சும் அஞ்சும் பத்து!']),
  sum(3, '−', 1, [4, 2, 5], 1, 'apple', middle, [
    'மூணுல ஒண்ணு போனா மீதி எவ்வளவு?',
    'ஆமா! மூணுல ஒண்ணு போனா ரெண்டு!',
  ]),
  sum(5, '−', 2, [3, 6, 1], 0, 'mango', upper, [
    'அஞ்சுல ரெண்டு போனா மீதி எவ்வளவு?',
    'ஆமா! அஞ்சுல ரெண்டு போனா மூணு!',
  ]),
  sum(6, '−', 3, [5, 1, 3], 2, 'ball', upper, [
    'ஆறுல மூணு போனா மீதி எவ்வளவு?',
    'ஆமா! ஆறுல மூணு போனா மூணு!',
  ]),
  sum(8, '−', 3, [5, 3, 8], 0, 'flower', big, [
    'எட்டுல மூணு போனா மீதி எவ்வளவு?',
    'ஆமா! எட்டுல மூணு போனா அஞ்சு!',
  ]),
  sum(10, '−', 4, [4, 6, 8], 1, 'egg', big, [
    'பத்துல நாலு போனா மீதி எவ்வளவு?',
    'ஆமா! பத்துல நாலு போனா ஆறு!',
  ]),
  sum(7, '+', 5, [12, 10, 14], 0, ['7 + 3 = 10', '10 + 2 = ?'], big, [
    'ஏழும் அஞ்சும் எவ்வளவு?',
    'ஆமா! ஏழும் அஞ்சும் பன்னிரண்டு!',
  ]),
  sum(8, '+', 7, [13, 18, 15], 2, ['8 + 2 = 10', '10 + 5 = ?'], big, [
    'எட்டும் ஏழும் எவ்வளவு?',
    'ஆமா! எட்டும் ஏழும் பதினஞ்சு!',
  ]),
  sum(9, '+', 9, [16, 18, 20], 1, ['9 + 1 = 10', '10 + 8 = ?'], big, [
    'ஒன்பதும் ஒன்பதும் எவ்வளவு?',
    'ஆமா! ஒன்பதும் ஒன்பதும் பதினெட்டு!',
  ]),
  sum(14, '−', 4, [10, 8, 12], 0, ['14 = 10 + 4', '10 + 4 − 4 = ?'], big, [
    'பதினாலுல நாலு போனா மீதி எவ்வளவு?',
    'ஆமா! பதினாலுல நாலு போனா பத்து!',
  ]),
  sum(15, '−', 7, [10, 5, 8], 2, ['15 − 5 = 10', '10 − 2 = ?'], big, [
    'பதினஞ்சுல ஏழு போனா மீதி எவ்வளவு?',
    'ஆமா! பதினஞ்சுல ஏழு போனா எட்டு!',
  ]),
  row(
    'after12',
    big,
    [13, 11, 15],
    0,
    [9, 10, 11, 12, null],
    {
      en: 'What comes after 12?',
      ta: '12-க்கு அப்புறம் என்ன?',
      enSaid: 'What comes after twelve?',
      taSaid: 'பன்னிரண்டுக்கு அப்புறம் என்ன?',
    },
    { en: 'Yes! Thirteen!', ta: 'ஆமா! பதிமூணு!' },
  ),
  row(
    'before20',
    big,
    [18, 19, 16],
    1,
    [17, 18, null, 20],
    {
      en: 'What comes just before 20?',
      ta: '20-க்கு முன்னாடி என்ன?',
      enSaid: 'What comes just before twenty?',
      taSaid: 'இருபதுக்கு முன்னாடி என்ன?',
    },
    { en: 'Yes! Nineteen!', ta: 'ஆமா! பத்தொன்பது!' },
  ),
  row(
    'twos',
    big,
    [9, 5, 8],
    2,
    [2, 4, 6, null, 10],
    { en: 'Count in twos! What is missing?', ta: 'ரெண்டு ரெண்டா எண்ணு! நடுவுல எது இல்ல?' },
    { en: 'Yes! Two, four, six, eight, ten!', ta: 'ஆமா! ரெண்டு, நாலு, ஆறு, எட்டு, பத்து!' },
  ),
  row(
    'tens',
    big,
    [40, 35, 60],
    0,
    [10, 20, 30, null, 50],
    { en: 'Count in tens! What is missing?', ta: 'பத்து பத்தா எண்ணு! நடுவுல எது இல்ல?' },
    {
      en: 'Yes! Ten, twenty, thirty, forty, fifty!',
      ta: 'ஆமா! பத்து, இருபது, முப்பது, நாப்பது, அம்பது!',
    },
  ),
];
