/** English: A to Z, first words to read, and a missing letter. */
import type { Question, Thing } from '../content';
import { big, middle, small, upper } from './ages';
import { asks, texts, type Place } from './build';

const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** A for apple. The other two letters stand 7 and 15 places on: none of them looks or sounds alike. */
function english(thing: Thing, word: string = thing): Question {
  const at = abc.indexOf(word[0]!.toUpperCase());
  const first = abc[at]!;
  // The words are English in both languages, and one recording serves both.
  const words = `${first} for ${word}!`;
  return {
    id: first.toLowerCase(),
    topic: 'english',
    ages: small,
    answers: texts(first, abc[(at + 7) % 26]!, abc[(at + 15) % 26]!),
    right: 0,
    picture: { kind: 'abc', thing, word },
    say: { tell: { en: words, ta: words, only: 'en' }, find: 'find_letter' },
  };
}
/** A first word to read. */
function read(thing: Thing & string, others: readonly [string, string]): Question {
  const letters = [...thing.toUpperCase()];
  const words = `${letters.join(' ')}, ${thing}!`;
  return {
    id: thing,
    topic: 'english',
    ages: thing.length < 4 ? middle : upper,
    answers: texts(thing, ...others),
    right: 0,
    picture: { kind: 'abc', thing, word: thing },
    say: {
      tell: { en: words, ta: words, enSaid: `${letters.join(', ')}. ${thing}!`, only: 'en' },
      find: 'find_word',
    },
  };
}
/** A word with a letter missing; the picture says which word it is. */
function gap(thing: Thing & string, at: number, others: readonly [string, string], right: Place) {
  const word = thing.toUpperCase();
  const letter = word[at]!;
  const answers = [...others];
  answers.splice(right, 0, letter);
  const spelled = `${[...word].join(', ')}. ${thing}!`;
  return asks(
    `gap${thing}`,
    'english',
    big,
    texts(...(answers as [string, string, string])),
    right,
    { kind: 'word', thing, before: word.slice(0, at), rest: word.slice(at + 1), lang: 'en' },
    {
      en: 'Which letter is missing?',
      ta: 'எந்த எழுத்து இல்ல?',
      enSaid: `This is a ${thing}. Which letter is missing?`,
    },
    { en: `Yes! ${thing}!`, ta: `Yes! ${thing}!`, enSaid: `Yes! ${spelled}`, only: 'en' },
  );
}

export const englishQuestions: readonly Question[] = [
  english('apple'),
  english('ball'),
  english('cat'),
  english('dog'),
  english('egg'),
  english('fish'),
  english('grapes'),
  english('house'),
  english('icecream', 'ice cream'),
  english('jug'),
  english('kite'),
  english('leaf'),
  english('mango'),
  english('nest'),
  english('orange'),
  english('pencil'),
  english('queen'),
  english('ring'),
  english('sun'),
  english('tree'),
  english('umbrella'),
  english('van'),
  english('watch'),
  english('xray', 'x-ray'),
  english('yoyo', 'yo-yo'),
  english('zebra'),
  read('cat', ['sun', 'egg']),
  read('dog', ['fish', 'van']),
  read('sun', ['dog', 'tree']),
  read('egg', ['cat', 'sun']),
  read('fish', ['egg', 'dog']),
  read('van', ['tree', 'cat']),
  read('cow', ['egg', 'van']),
  read('hen', ['cup', 'dog']),
  read('cup', ['hen', 'sun']),
  read('key', ['cat', 'dog']),
  read('tree', ['fish', 'lion']),
  read('duck', ['ring', 'tree']),
  read('frog', ['book', 'lion']),
  read('lion', ['frog', 'cup']),
  read('book', ['duck', 'fish']),
  read('bell', ['king', 'frog']),
  read('apple', ['house', 'tiger']),
  read('house', ['mango', 'eight']),
  read('mango', ['apple', 'chair']),
  read('chair', ['house', 'lemon']),
  gap('cat', 1, ['O', 'U'], 0),
  gap('dog', 1, ['A', 'E'], 1),
  gap('sun', 1, ['I', 'O'], 2),
  gap('hen', 1, ['A', 'O'], 1),
  gap('ring', 1, ['A', 'U'], 0),
  gap('ball', 0, ['T', 'W'], 2),
];
