/** What a child can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';

// Nothing here asks for no mistakes: a question that needed help counts like any other.
export default defineGoals({
  best: {
    stat: 'firstTry',
    unit: { en: 'right at once', ta: 'உடனே சரி' },
    // Five questions and ten are two kinds of rounds.
    apart: ['questions'],
  },
  ways: {
    mixed: { en: 'A bit of everything', ta: 'எல்லாம் கலந்து' },
    numbers: { en: 'Numbers', ta: 'எண்கள்' },
    english: { en: 'ABC', ta: 'ABC' },
    letters: { en: 'Tamil letters', ta: 'தமிழ் எழுத்துகள்' },
    shapes: { en: 'Shapes', ta: 'வடிவங்கள்' },
    colours: { en: 'Colours', ta: 'நிறங்கள்' },
    food: { en: 'Food', ta: 'உணவு' },
    animals: { en: 'Animals', ta: 'விலங்குகள்' },
    objects: { en: 'Things', ta: 'பொருட்கள்' },
    puzzles: { en: 'Puzzles', ta: 'புதிர்கள்' },
    memory: { en: 'Remember it', ta: 'நினைவில் வை' },
  },
  achievements: [
    {
      id: 'first-class',
      name: { en: 'First lesson', ta: 'முதல் பாடம்' },
      text: { en: 'Finish a round of questions', ta: 'ஒரு சுற்று கேள்விகளை முடியுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'try-again',
      name: { en: 'Never gives up', ta: 'விடாமுயற்சி' },
      text: { en: 'Find 3 answers on another try', ta: 'மறுபடி முயன்று 3 விடைகளைக் கண்டுபிடியுங்கள்' },
      need: { stat: 'helped', n: 3 },
    },
    {
      id: 'curious',
      name: { en: 'Curious mind', ta: 'ஆர்வமான மனம்' },
      text: { en: 'Try four different subjects', ta: 'நான்கு வெவ்வேறு பாடங்களை முயன்று பாருங்கள்' },
      need: { stat: 'ways', n: 4 },
    },
    {
      id: 'forty',
      name: { en: 'Question friend', ta: 'கேள்விகளின் நண்பர்' },
      text: {
        en: 'Answer 40 questions, in as many rounds as you like',
        ta: 'எத்தனை சுற்றுகளிலும் 40 கேள்விகளுக்கு விடை சொல்லுங்கள்',
      },
      need: { stat: 'answered', n: 40 },
    },
  ],
  missions: [
    {
      id: 'm-puzzles',
      text: { en: 'Play a round of puzzles', ta: 'ஒரு சுற்று புதிர்கள் விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'puzzles' },
    },
    {
      id: 'm-memory',
      text: { en: 'Play a round of Remember it', ta: '"நினைவில் வை" ஒரு சுற்று விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'memory' },
    },
    {
      id: 'm-letters',
      text: { en: 'Play a round of Tamil letters', ta: 'தமிழ் எழுத்துகள் ஒரு சுற்று விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'letters' },
    },
  ],
  path: [
    {
      id: 's-first',
      text: { en: 'One round', ta: 'ஒரு சுற்று' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 's-two',
      text: { en: '3 right at once in a round', ta: 'ஒரு சுற்றில் 3 உடனே சரி' },
      need: { stat: 'firstTry', n: 3, once: true },
      next: { en: 'Puzzles could be fun for you now', ta: 'இப்போது புதிர்கள் உங்களுக்குப் பிடிக்கலாம்' },
    },
    {
      id: 's-puzzles',
      text: { en: '3 puzzles right at once', ta: '3 புதிர்கள் உடனே சரி' },
      need: { stat: 'firstTry', n: 3, once: true, mode: 'puzzles' },
      next: {
        en: 'You could try a round of ten questions',
        ta: 'பத்து கேள்விகள் கொண்ட சுற்றை முயன்று பார்க்கலாம்',
      },
    },
    {
      id: 's-ten',
      text: { en: 'A round of ten questions', ta: 'பத்து கேள்விகள் கொண்ட சுற்று' },
      need: { stat: 'questions', n: 10, once: true },
    },
  ],
  challenges: [
    {
      id: 'round',
      span: 'day',
      minutes: 3,
      text: { en: 'Answer 5 questions today', ta: 'இன்று 5 கேள்விகளுக்கு விடை சொல்லுங்கள்' },
      need: { stat: 'answered', n: 5 },
    },
    {
      id: 'animals',
      span: 'day',
      minutes: 3,
      text: { en: 'Play a round about animals', ta: 'விலங்குகள் பற்றி ஒரு சுற்று விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'animals' },
    },
    {
      id: 'shapes',
      span: 'day',
      minutes: 3,
      text: { en: 'Play a round about shapes', ta: 'வடிவங்கள் பற்றி ஒரு சுற்று விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'shapes' },
    },
    {
      id: 'week-questions',
      span: 'week',
      minutes: 9,
      text: { en: 'Answer 20 questions this week', ta: 'இந்த வாரம் 20 கேள்விகளுக்கு விடை சொல்லுங்கள்' },
      need: { stat: 'answered', n: 20 },
    },
  ],
});
