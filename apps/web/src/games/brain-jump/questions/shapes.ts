/** Shapes by their names, their corners and their sides. */
import type { Question } from '../content';
import { all, big, small, upper } from './ages';
import { asks, shapes } from './build';

export const shapeQuestions: readonly Question[] = [
  {
    id: 'circle',
    ages: small,
    topic: 'shapes',
    answers: shapes('triangle', 'circle', 'square'),
    right: 1,
    picture: { kind: 'shape', shape: 'circle' },
    say: {
      ask: { en: 'Find the circle!', ta: 'வட்டம் எங்க இருக்கு?' },
      yes: { en: 'Yes! A circle, round like a ball!', ta: 'ஆமா! வட்டம், பந்து மாதிரி!' },
    },
  },
  {
    id: 'triangle',
    ages: small,
    topic: 'shapes',
    answers: shapes('triangle', 'square', 'circle'),
    right: 0,
    picture: { kind: 'shape', shape: 'triangle' },
    say: {
      ask: { en: 'Find the triangle!', ta: 'முக்கோணம் எங்க இருக்கு?' },
      yes: { en: 'Yes! That is a triangle!', ta: 'ஆமா! அது தான் முக்கோணம்!' },
    },
  },
  {
    id: 'square',
    ages: small,
    topic: 'shapes',
    answers: shapes('star', 'square', 'circle'),
    right: 1,
    picture: { kind: 'shape', shape: 'square' },
    say: {
      ask: { en: 'Find the square!', ta: 'சதுரம் எங்க இருக்கு?' },
      yes: { en: 'Yes! Four equal sides, a square!', ta: 'ஆமா! நாலு பக்கமும் சமம், சதுரம்!' },
    },
  },
  {
    id: 'star',
    ages: small,
    topic: 'shapes',
    answers: shapes('circle', 'triangle', 'star'),
    right: 2,
    picture: { kind: 'shape', shape: 'star' },
    say: {
      ask: { en: 'Find the star!', ta: 'நட்சத்திரம் எங்க இருக்கு?' },
      yes: { en: 'Yes! A star, just like you!', ta: 'ஆமா! நட்சத்திரம், உன்னை மாதிரி!' },
    },
  },
  {
    // No square beside it: a square is a rectangle too.
    id: 'rectangle',
    ages: all,
    topic: 'shapes',
    answers: shapes('rectangle', 'circle', 'triangle'),
    right: 0,
    picture: { kind: 'shape', shape: 'rectangle' },
    say: {
      ask: { en: 'Find the rectangle!', ta: 'செவ்வகம் எங்க இருக்கு?' },
      yes: { en: 'Yes! A rectangle, like a door!', ta: 'ஆமா! செவ்வகம், கதவு மாதிரி!' },
    },
  },
  {
    id: 'corners',
    ages: upper,
    topic: 'shapes',
    answers: shapes('square', 'triangle', 'circle'),
    right: 1,
    picture: { kind: 'shape', shape: 'triangle' },
    say: {
      ask: { en: 'Which shape has three corners?', ta: 'மூணு மூலை இருக்குற வடிவம் எது?' },
      yes: { en: 'Yes! Three corners, a triangle!', ta: 'ஆமா! மூணு மூலை, முக்கோணம்!' },
    },
  },
  asks(
    'heart',
    'shapes',
    small,
    shapes('square', 'heart', 'triangle'),
    1,
    { kind: 'shape', shape: 'heart' },
    { en: 'Find the heart!', ta: 'இதயம் எங்க இருக்கு?' },
    { en: 'Yes! A heart, full of love!', ta: 'ஆமா! இதயம், அன்பு நிறைய!' },
  ),
  asks(
    // No circle beside it: the two look alike to a small child.
    'oval',
    'shapes',
    upper,
    shapes('oval', 'star', 'square'),
    0,
    { kind: 'shape', shape: 'oval' },
    { en: 'Find the oval!', ta: 'முட்டை வடிவம் எங்க இருக்கு?' },
    { en: 'Yes! An oval, like an egg!', ta: 'ஆமா! நீள்வட்டம், முட்டை மாதிரி!' },
  ),
  asks(
    'noside',
    'shapes',
    upper,
    shapes('star', 'rectangle', 'circle'),
    2,
    { kind: 'shape', shape: 'circle' },
    { en: 'Which shape has no corner at all?', ta: 'மூலையே இல்லாத வடிவம் எது?' },
    { en: 'Yes! A circle has no corner!', ta: 'ஆமா! வட்டத்துக்கு மூலையே இல்ல!' },
  ),
  asks(
    'foursides',
    'shapes',
    upper,
    shapes('triangle', 'square', 'heart'),
    1,
    { kind: 'shape', shape: 'square' },
    { en: 'Which shape has four sides?', ta: 'நாலு பக்கம் இருக்குற வடிவம் எது?' },
    { en: 'Yes! A square has four sides!', ta: 'ஆமா! சதுரத்துக்கு நாலு பக்கம்!' },
  ),
  asks(
    'hexagon',
    'shapes',
    big,
    shapes('hexagon', 'triangle', 'square'),
    0,
    { kind: 'shape', shape: 'hexagon' },
    { en: 'Which shape has six sides?', ta: 'ஆறு பக்கம் இருக்குற வடிவம் எது?' },
    {
      en: 'Yes! A hexagon, like a honeycomb!',
      ta: 'ஆமா! அறுங்கோணம், தேன்கூடு மாதிரி!',
    },
  ),
  asks(
    'longsides',
    'shapes',
    big,
    shapes('hexagon', 'heart', 'rectangle'),
    2,
    { kind: 'shape', shape: 'rectangle' },
    {
      en: 'Which has two long sides and two short sides?',
      ta: 'ரெண்டு நீளமான பக்கம், ரெண்டு சின்ன பக்கம். எது?',
    },
    { en: 'Yes! That is a rectangle!', ta: 'ஆமா! அது தான் செவ்வகம்!' },
  ),
];
