/** What comes next, which one does not belong, and what stood where. */
import type { Answer, Question, Thing } from '../content';
import { all, big, little, small, upper } from './ages';
import { colours, shapes, texts, things, type Place } from './build';

type Three = readonly [Answer, Answer, Answer];
/** `row` names the answers by their place: "aba" with a gap after it. The gap is always the last. */
const next = (id: string, ages: Question['ages'], answers: Three, row: string, right: Place) =>
  ({
    id: `next${id}`,
    topic: 'puzzles',
    ages,
    answers,
    right,
    picture: { kind: 'row', row: [...row].map((c) => answers['abc'.indexOf(c)]!) },
    say: { asks: 'next_one', then: 'yes_next' },
  }) satisfies Question;

type Reason = 'food' | 'animals' | 'home' | 'wings' | 'wheels' | 'ground' | 'legs';
/** The last thing does not belong; the other two share the reason. */
const odd = (ages: Question['ages'], reason: Reason, ...list: readonly [Thing, Thing, Thing]) =>
  ({
    id: `odd${list.join('')}`,
    topic: 'puzzles',
    ages,
    answers: things(...list),
    right: 2,
    picture: { kind: 'thing', thing: list[2], onlyHint: true },
    say: { asks: 'odd_one', then: `odd_${reason}` },
  }) satisfies Question;

export const puzzleQuestions: readonly Question[] = [
  next('fruit', small, things('apple', 'banana', 'cat'), 'ababa', 1),
  next('pets', small, things('cat', 'dog', 'sun'), 'ababa', 1),
  next('round', small, shapes('circle', 'star', 'square'), 'ababa', 1),
  next('paint', small, colours('yellow', 'blue', 'pink'), 'ababa', 1),
  next('balls', little, things('ball', 'flower', 'key'), 'abab', 0),
  next('twos', upper, things('mango', 'leaf', 'bell'), 'aabaaba', 0),
  next('pairs', upper, shapes('triangle', 'circle', 'heart'), 'abbab', 1),
  next('three', upper, things('hen', 'egg', 'duck'), 'abcab', 2),
  next('tones', upper, colours('orange', 'purple', 'white'), 'abcab', 2),
  next('double', big, shapes('square', 'star', 'circle'), 'aabbaa', 1),
  next('back', big, texts('1', '2', '3'), 'abacaba', 2),
  next('mirror', big, things('book', 'cup', 'spoon'), 'abbaab', 1),
  odd(small, 'food', 'apple', 'banana', 'dog'),
  odd(small, 'animals', 'cat', 'cow', 'chair'),
  odd(small, 'food', 'mango', 'orange', 'key'),
  odd(small, 'animals', 'lion', 'dog', 'carrot'),
  odd(small, 'home', 'cup', 'chair', 'elephant'),
  odd(upper, 'wings', 'crow', 'duck', 'elephant'),
  odd(upper, 'wheels', 'car', 'van', 'tree'),
  odd(big, 'ground', 'onion', 'carrot', 'banana'),
  odd(big, 'legs', 'cow', 'lion', 'crow'),
];

/** Three pictures are shown, then the slates are turned over: where was the first one? */
const seen = (ages: Question['ages'], answers: Three): Question => ({
  id: `where${answers
    .flatMap((a) => Object.values(a) as string[])
    .join('')
    .toLowerCase()}`,
  topic: 'memory',
  ages,
  answers,
  right: 0,
  picture: { kind: 'seen', what: answers[0] },
  say: { look: 'look', asks: 'where_was', then: 'yes_memory' },
});

export const memoryQuestions: readonly Question[] = [
  seen(small, things('cat', 'sun', 'apple')),
  seen(small, things('ball', 'fish', 'tree')),
  seen(small, things('banana', 'car', 'flower')),
  seen(small, things('elephant', 'cup', 'kite')),
  seen(little, things('duck', 'key', 'mango')),
  seen(little, shapes('star', 'circle', 'heart')),
  seen(all, things('umbrella', 'cow', 'boat')),
  seen(upper, shapes('triangle', 'square', 'circle')),
  seen(upper, things('spoon', 'bell', 'lamp')),
  seen(upper, things('hen', 'crow', 'duck')),
  seen(upper, colours('blue', 'yellow', 'purple')),
  seen(big, texts('3', '8', '5')),
  seen(big, texts('A', 'K', 'S')),
  seen(big, shapes('pentagon', 'hexagon', 'diamond')),
];
