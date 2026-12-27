/** Colours: their names, the colour of things, and two colours mixed. */
import type { Colour, Question, Thing } from '../content';
import { big, middle, small, upper } from './ages';
import { asks, colours, shows, type Place } from './build';

/** Moti shows a colour on a thing that has it. Red and green never stand side by side. */
const colour = (
  [right, ...others]: readonly [Colour, Colour, Colour],
  ages: Question['ages'],
  thing: Thing,
  en: string,
  ta: string,
): Question =>
  shows(
    `colour${right}`,
    'colours',
    ages,
    colours(right, ...(others as [Colour, Colour])),
    { kind: 'colour', colour: right, thing },
    { en, ta },
    'find_colour',
  );
const whatColour = (
  thing: Thing,
  answers: readonly [Colour, Colour, Colour],
  right: Place,
  ages: Question['ages'],
  en: readonly [string, string],
  ta: readonly [string, string],
): Question =>
  asks(
    `colourof${thing}`,
    'colours',
    ages,
    colours(...answers),
    right,
    { kind: 'thing', thing },
    { en: en[0], ta: ta[0] },
    { en: en[1], ta: ta[1] },
  );
const mix = (
  a: Colour,
  b: Colour,
  answers: readonly [Colour, Colour, Colour],
  right: Place,
  en: readonly [string, string],
  ta: readonly [string, string],
): Question =>
  asks(
    `mix${answers[right]}`,
    'colours',
    big,
    colours(...answers),
    right,
    { kind: 'mix', colours: [a, b] },
    { en: en[0], ta: ta[0] },
    { en: en[1], ta: ta[1] },
  );

export const colourQuestions: readonly Question[] = [
  colour(
    ['red', 'blue', 'yellow'],
    small,
    'tomato',
    'Red, like a tomato!',
    'சிவப்பு, தக்காளி மாதிரி!',
  ),
  colour(
    ['yellow', 'purple', 'blue'],
    small,
    'banana',
    'Yellow, like a banana!',
    'மஞ்சள், வாழைப்பழம் மாதிரி!',
  ),
  colour(['green', 'white', 'purple'], small, 'leaf', 'Green, like a leaf!', 'பச்சை, இலை மாதிரி!'),
  colour(['blue', 'orange', 'white'], small, 'jug', 'Blue, like the sky!', 'நீலம், வானம் மாதிரி!'),
  colour(
    ['orange', 'blue', 'black'],
    small,
    'carrot',
    'Orange, like a carrot!',
    'ஆரஞ்சு, கேரட் மாதிரி!',
  ),
  colour(
    ['black', 'yellow', 'pink'],
    small,
    'crow',
    'Black, like a crow!',
    'கருப்பு, காக்கா மாதிரி!',
  ),
  colour(
    ['white', 'red', 'black'],
    small,
    'tooth',
    'White, like your teeth!',
    'வெள்ளை, உன் பல் மாதிரி!',
  ),
  colour(
    ['pink', 'green', 'black'],
    middle,
    'flower',
    'Pink, like this flower!',
    'ரோஸ், இந்த பூ மாதிரி!',
  ),
  colour(
    ['purple', 'yellow', 'white'],
    middle,
    'brinjal',
    'Purple, like a brinjal!',
    'ஊதா, கத்திரிக்காய் மாதிரி!',
  ),
  colour(
    ['brown', 'blue', 'white'],
    middle,
    'coconut',
    'Brown, like a coconut!',
    'பழுப்பு, தேங்காய் மாதிரி!',
  ),
  whatColour(
    'lemon',
    ['blue', 'yellow', 'brown'],
    1,
    upper,
    ['What colour is the lemon?', 'Yes! A lemon is yellow!'],
    ['எலுமிச்சை என்ன நிறம்?', 'ஆமா! எலுமிச்சை மஞ்சள்!'],
  ),
  whatColour(
    'elephant',
    ['grey', 'pink', 'yellow'],
    0,
    upper,
    ['What colour is the elephant?', 'Yes! An elephant is grey!'],
    ['யானை என்ன நிறம்?', 'ஆமா! யானை சாம்பல் நிறம்!'],
  ),
  whatColour(
    'frog',
    ['black', 'pink', 'green'],
    2,
    upper,
    ['What colour is this frog?', 'Yes! The frog is green!'],
    ['இந்த தவளை என்ன நிறம்?', 'ஆமா! தவளை பச்சை!'],
  ),
  mix(
    'blue',
    'yellow',
    ['pink', 'green', 'black'],
    1,
    ['Mix blue and yellow. What do you get?', 'Yes! Blue and yellow make green!'],
    ['நீலமும் மஞ்சளும் கலந்தா என்ன வரும்?', 'ஆமா! நீலமும் மஞ்சளும் பச்சை!'],
  ),
  mix(
    'red',
    'yellow',
    ['orange', 'blue', 'white'],
    0,
    ['Mix red and yellow. What do you get?', 'Yes! Red and yellow make orange!'],
    ['சிவப்பும் மஞ்சளும் கலந்தா என்ன வரும்?', 'ஆமா! சிவப்பும் மஞ்சளும் ஆரஞ்சு!'],
  ),
  mix(
    'red',
    'white',
    ['yellow', 'black', 'pink'],
    2,
    ['Mix red and white. What do you get?', 'Yes! Red and white make pink!'],
    ['சிவப்பும் வெள்ளையும் கலந்தா என்ன வரும்?', 'ஆமா! சிவப்பும் வெள்ளையும் ரோஸ்!'],
  ),
  mix(
    'red',
    'blue',
    ['green', 'purple', 'yellow'],
    1,
    ['Mix red and blue. What do you get?', 'Yes! Red and blue make purple!'],
    ['சிவப்பும் நீலமும் கலந்தா என்ன வரும்?', 'ஆமா! சிவப்பும் நீலமும் ஊதா!'],
  ),
];
