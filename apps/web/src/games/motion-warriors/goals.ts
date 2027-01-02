/** What a fighter can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';

// `first-win`, `ten-dodges` and `warrior-rank` mean what they mean to the accounts
// (the kit's account/progress/achievements.ts); never change them here alone.
export default defineGoals({
  best: { stat: 'bestCombo', unit: { en: 'hits in a combo', ta: 'தொடர் அடிகள்' } },
  ways: {
    quick: { en: 'Quick fight', ta: 'விரைவுச் சண்டை' },
    career: { en: 'Career', ta: 'பயணம்' },
  },
  achievements: [
    {
      id: 'student',
      name: { en: 'Good student', ta: 'நல்ல மாணவர்' },
      text: { en: 'Train once', ta: 'ஒரு முறை பயிற்சி செய்யுங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'first-win',
      name: { en: 'First fight won', ta: 'முதல் வெற்றி' },
      text: { en: 'Win a fight', ta: 'ஒரு சண்டையில் வெல்லுங்கள்' },
      need: { stat: 'won', n: 1 },
    },
    {
      id: 'ten-dodges',
      name: { en: 'Ten perfect dodges', ta: 'பத்து சரியான விலகல்கள்' },
      text: {
        en: 'Dodge 10 blows at the perfect moment',
        ta: '10 அடிகளைச் சரியான நேரத்தில் விலகுங்கள்',
      },
      need: { stat: 'perfectDodges', n: 10 },
    },
    {
      id: 'calm-guard',
      name: { en: 'Calm guard', ta: 'அமைதியான காவல்' },
      text: { en: 'Block 25 blows', ta: '25 அடிகளைத் தடுங்கள்' },
      need: { stat: 'blocked', n: 25 },
    },
    {
      id: 'warrior-rank',
      name: { en: 'Rank: Warrior', ta: 'வீரர் நிலை' },
      text: { en: 'Earn 300 experience points', ta: '300 அனுபவப் புள்ளிகள் பெறுங்கள்' },
      need: { stat: 'xp', n: 300 },
    },
  ],
  missions: [
    {
      id: 'm-block',
      text: { en: 'Block 3 blows in one fight', ta: 'ஒரே சண்டையில் 3 அடிகளைத் தடுங்கள்' },
      need: { stat: 'blocked', n: 3, once: true },
    },
    {
      id: 'm-combo',
      text: { en: 'Land 4 punches in a row', ta: 'தொடர்ந்து 4 குத்துகள் விடுங்கள்' },
      need: { stat: 'bestCombo', n: 4, once: true },
    },
    {
      id: 'm-career',
      text: { en: 'Fight once in the career', ta: 'பயணத்தில் ஒரு முறை சண்டையிடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'career' },
    },
  ],
  path: [
    {
      id: 's-train',
      text: { en: 'Training', ta: 'பயிற்சி' },
      need: { stat: 'practice', n: 1 },
      next: { en: 'An easy fight could suit you now', ta: 'இப்போது எளிய சண்டை உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-fight',
      text: { en: 'A whole fight', ta: 'ஒரு முழுச் சண்டை' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 's-two-wins',
      text: { en: '2 wins', ta: '2 வெற்றிகள்' },
      need: { stat: 'won', n: 2 },
      next: { en: 'Normal could suit you now', ta: 'இப்போது இயல்பு நிலை உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-normal',
      text: { en: 'A win in Normal', ta: 'இயல்பு நிலையில் ஒரு வெற்றி' },
      need: { stat: 'won', n: 1, once: true, levels: ['normal', 'advanced'] },
      next: {
        en: 'A harder rival could be fun for you now',
        ta: 'கடினமான எதிராளியும் இப்போது உங்களுக்குப் பிடிக்கலாம்',
      },
    },
  ],
  challenges: [
    {
      id: 'block',
      span: 'day',
      minutes: 4,
      text: { en: 'Block 5 blows today', ta: 'இன்று 5 அடிகளைத் தடுங்கள்' },
      need: { stat: 'blocked', n: 5 },
    },
    {
      id: 'dodge',
      span: 'day',
      minutes: 4,
      text: { en: 'Make 2 perfect dodges', ta: '2 முறை சரியாக விலகுங்கள்' },
      need: { stat: 'perfectDodges', n: 2 },
      not: ['seated'],
    },
    {
      id: 'train',
      span: 'day',
      minutes: 2,
      text: { en: 'Train once', ta: 'ஒரு முறை பயிற்சி செய்யுங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'week-block',
      span: 'week',
      minutes: 9,
      text: { en: 'Block 15 blows this week', ta: 'இந்த வாரம் 15 அடிகளைத் தடுங்கள்' },
      need: { stat: 'blocked', n: 15 },
    },
  ],
});
