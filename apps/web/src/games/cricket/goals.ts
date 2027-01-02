/** What a batter can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';

export default defineGoals({
  best: { stat: 'runs', unit: { en: 'runs', ta: 'ஓட்டங்கள்' }, apart: ['assist'] },
  ways: {
    six: { en: 'Six balls', ta: 'ஆறு பந்துகள்' },
    chase: { en: 'Chase', ta: 'துரத்தல்' },
    cup: { en: 'Cup', ta: 'கோப்பை' },
  },
  achievements: [
    {
      id: 'first-over',
      name: { en: 'At the crease', ta: 'களத்தில் முதல் முறை' },
      text: { en: 'Bat one over', ta: 'ஒரு ஓவர் ஆடுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'nets',
      name: { en: 'Friend of the nets', ta: 'பயிற்சியின் நண்பர்' },
      text: { en: 'Practise once', ta: 'ஒரு முறை பயிற்சி செய்யுங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'timing',
      name: { en: 'Good eye', ta: 'கூர்மையான கண்' },
      text: { en: 'Time 10 balls perfectly', ta: '10 பந்துகளைச் சரியான நேரத்தில் அடியுங்கள்' },
      need: { stat: 'perfect', n: 10 },
    },
    {
      id: 'no-miss',
      name: { en: 'Nothing gets past', ta: 'ஒன்றும் தப்பாது' },
      text: { en: 'Score from every ball of an over', ta: 'ஓர் ஓவரின் எல்லாப் பந்துகளிலும் ஓட்டம் எடுங்கள்' },
      need: { stat: 'balls', n: 6, once: true, atMost: { stat: 'missed', n: 0 } },
    },
    {
      id: 'all-ways',
      name: { en: 'Match ready', ta: 'போட்டிக்குத் தயார்' },
      text: {
        en: 'Play six balls, a chase and the cup',
        ta: 'ஆறு பந்துகள், துரத்தல், கோப்பை மூன்றையும் விளையாடுங்கள்',
      },
      need: { stat: 'ways', n: 3 },
    },
  ],
  missions: [
    {
      id: 'm-four',
      text: { en: 'Hit a four', ta: 'ஒரு நான்கு அடியுங்கள்' },
      need: { stat: 'fours', n: 1, once: true },
    },
    {
      id: 'm-six',
      text: { en: 'Hit a six', ta: 'ஒரு சிக்ஸர் அடியுங்கள்' },
      need: { stat: 'sixes', n: 1, once: true },
    },
    {
      id: 'm-chase',
      text: { en: 'Win a chase', ta: 'ஒரு துரத்தலில் வெல்லுங்கள்' },
      need: { stat: 'won', n: 1, once: true, mode: 'chase' },
    },
  ],
  path: [
    {
      id: 's-practice',
      text: { en: 'Practice', ta: 'பயிற்சி' },
      need: { stat: 'practice', n: 1 },
      next: { en: 'An over in Easy could suit you now', ta: 'இப்போது எளிய ஓவர் உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-eight',
      text: { en: '8 runs in an over', ta: 'ஓர் ஓவரில் 8 ஓட்டங்கள்' },
      need: { stat: 'runs', n: 8, once: true },
    },
    {
      id: 's-twelve',
      text: { en: '14 runs in an over', ta: 'ஓர் ஓவரில் 14 ஓட்டங்கள்' },
      need: { stat: 'runs', n: 14, once: true },
      next: { en: 'Normal could suit you now', ta: 'இப்போது இயல்பு நிலை உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-normal',
      text: { en: '14 runs in Normal', ta: 'இயல்பு நிலையில் 14 ஓட்டங்கள்' },
      need: { stat: 'runs', n: 14, once: true, levels: ['normal', 'advanced'] },
      next: {
        en: 'The fast balls could be fun for you now',
        ta: 'வேகப் பந்துகளும் இப்போது உங்களுக்குப் பிடிக்கலாம்',
      },
    },
  ],
  challenges: [
    {
      id: 'runs',
      span: 'day',
      minutes: 4,
      text: { en: 'Make 15 runs today', ta: 'இன்று 15 ஓட்டங்கள் எடுங்கள்' },
      need: { stat: 'runs', n: 15 },
    },
    {
      id: 'timed',
      span: 'day',
      minutes: 3,
      text: { en: 'Time 2 balls perfectly', ta: '2 பந்துகளைச் சரியான நேரத்தில் அடியுங்கள்' },
      need: { stat: 'perfect', n: 2 },
    },
    {
      id: 'chase',
      span: 'day',
      minutes: 3,
      text: { en: 'Try a chase', ta: 'ஒரு துரத்தலை முயன்று பாருங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'chase' },
    },
    {
      id: 'week-runs',
      span: 'week',
      minutes: 9,
      text: { en: 'Make 50 runs this week', ta: 'இந்த வாரம் 50 ஓட்டங்கள் எடுங்கள்' },
      need: { stat: 'runs', n: 50 },
    },
  ],
});
