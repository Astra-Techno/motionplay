/** What a runner can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';
import { bestKeyOf } from './bests';

// The game's own small goals of a run (missions.ts) count coins, walls and metres already.
export default defineGoals({
  best: {
    stat: 'metres',
    unit: { en: 'm', ta: 'மீ' },
    apart: ['gentle', 'checkpoints'],
    older: {
      'b.full.normal': bestKeyOf({ level: 'normal', gentle: false }),
      'b.full.normal.gentle': bestKeyOf({ level: 'normal', gentle: true }),
      'b.easy.easy': bestKeyOf({ level: 'easy', gentle: false }),
      'b.easy.easy.gentle': bestKeyOf({ level: 'easy', gentle: true }),
      'b.easy.adaptive': bestKeyOf({ level: 'adaptive', gentle: false }),
      'b.easy.adaptive.gentle': bestKeyOf({ level: 'adaptive', gentle: true }),
      'b.advanced.advanced': bestKeyOf({ level: 'advanced', gentle: false }),
      'b.advanced.advanced.gentle': bestKeyOf({ level: 'advanced', gentle: true }),
    },
  },
  ways: {
    easy: { en: 'Easy run', ta: 'எளிய ஓட்டம்' },
    full: { en: 'Full run', ta: 'முழு ஓட்டம்' },
    advanced: { en: 'Advanced run', ta: 'கடின ஓட்டம்' },
    party: { en: 'Party', ta: 'பார்ட்டி' },
  },
  achievements: [
    {
      id: 'first-run',
      name: { en: 'On the bridge', ta: 'பாலத்தில் முதல் அடி' },
      text: { en: 'Finish a run', ta: 'ஒரு ஓட்டத்தை முடியுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'learner',
      name: { en: 'Wise runner', ta: 'அறிவான ஓட்டக்காரர்' },
      text: { en: 'Try a practice run', ta: 'பயிற்சி ஓட்டத்தை முயன்று பாருங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'smooth',
      name: { en: 'Smooth as silk', ta: 'பட்டு போல' },
      text: {
        en: 'Get past 8 obstacles without a stumble before them',
        ta: 'ஒரு முறைக்கு மேல் தடுமாறாமல் 8 தடைகளைக் கடந்து செல்லுங்கள்',
      },
      need: { stat: 'clears', n: 8, once: true, atMost: { stat: 'stumbles', n: 1 } },
    },
    {
      id: 'explorer',
      name: { en: 'Two roads', ta: 'இரண்டு பாதைகள்' },
      text: { en: 'Run in two different ways', ta: 'இரண்டு வெவ்வேறு வகைகளில் ஓடுங்கள்' },
      need: { stat: 'ways', n: 2 },
    },
    {
      id: 'collector',
      name: { en: 'Shiny pockets', ta: 'மின்னும் பை' },
      text: {
        en: 'Collect 150 coins, in as many runs as you like',
        ta: 'எத்தனை ஓட்டங்களிலும் 150 காசுகள் சேருங்கள்',
      },
      need: { stat: 'coins', n: 150 },
    },
  ],
  missions: [
    {
      id: 'm-rush',
      text: { en: 'Light up one rush', ta: 'ஒரு முறை மின்னல் வேகம் பெறுங்கள்' },
      need: { stat: 'rushes', n: 1, once: true },
    },
    {
      id: 'm-walls',
      text: { en: 'Step past 4 walls in one run', ta: 'ஒரே ஓட்டத்தில் 4 சுவர்களை விலகிச் செல்லுங்கள்' },
      need: { stat: 'walls', n: 4, once: true },
    },
    {
      id: 'm-coins',
      text: { en: 'Collect 25 coins in one run', ta: 'ஒரே ஓட்டத்தில் 25 காசுகள் எடுங்கள்' },
      need: { stat: 'coins', n: 25, once: true },
    },
  ],
  path: [
    {
      id: 's-practice',
      text: { en: 'Practice run', ta: 'பயிற்சி ஓட்டம்' },
      need: { stat: 'practice', n: 1 },
      next: { en: 'An Easy run could suit you now', ta: 'இப்போது எளிய ஓட்டம் உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-easy',
      text: { en: '150 m in Easy', ta: 'எளிதில் 150 மீ' },
      need: { stat: 'metres', n: 150, once: true, levels: ['easy', 'adaptive'] },
    },
    {
      id: 's-easy-far',
      text: { en: '400 m in Easy', ta: 'எளிதில் 400 மீ' },
      need: { stat: 'metres', n: 400, once: true, levels: ['easy', 'adaptive'] },
      next: { en: 'The Full run could suit you now', ta: 'இப்போது முழு ஓட்டம் உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-full',
      text: { en: '300 m in Full', ta: 'முழு ஓட்டத்தில் 300 மீ' },
      need: { stat: 'metres', n: 300, once: true, levels: ['normal', 'advanced'] },
    },
    {
      id: 's-full-far',
      text: { en: '700 m in Full', ta: 'முழு ஓட்டத்தில் 700 மீ' },
      need: { stat: 'metres', n: 700, once: true, levels: ['normal', 'advanced'] },
      next: {
        en: 'Advanced could be fun for you now',
        ta: 'கடின ஓட்டமும் இப்போது உங்களுக்குப் பிடிக்கலாம்',
      },
    },
  ],
  challenges: [
    {
      id: 'coins',
      span: 'day',
      minutes: 3,
      text: { en: 'Collect 30 coins today', ta: 'இன்று 30 காசுகள் சேருங்கள்' },
      need: { stat: 'coins', n: 30 },
    },
    {
      id: 'walls',
      span: 'day',
      minutes: 3,
      text: { en: 'Step past 3 walls in one run', ta: 'ஒரே ஓட்டத்தில் 3 சுவர்களை விலகிச் செல்லுங்கள்' },
      need: { stat: 'walls', n: 3, once: true },
    },
    {
      id: 'warm',
      span: 'day',
      minutes: 2,
      text: { en: 'Take a practice run', ta: 'ஒரு பயிற்சி ஓட்டம் ஓடுங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'week-coins',
      span: 'week',
      minutes: 8,
      text: { en: 'Collect 120 coins this week', ta: 'இந்த வாரம் 120 காசுகள் சேருங்கள்' },
      need: { stat: 'coins', n: 120 },
    },
  ],
  extras: [
    {
      id: 'pearl',
      name: { en: 'Pearl rush light', ta: 'முத்து ஒளி' },
      colour: '#ffe9f6',
      after: 'smooth',
    },
    {
      id: 'mango',
      name: { en: 'Mango rush light', ta: 'மாம்பழ ஒளி' },
      colour: '#ffc21f',
      after: 'collector',
    },
  ],
});
