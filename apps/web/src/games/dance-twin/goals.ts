/** What a dancer can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';
import { dances } from './routines';

const name = ({ en, ta }: { en: string; ta: string }) => ({ en, ta });
// No best score: a dance is not better because it is wilder.
export default defineGoals({
  ways: {
    free: { en: 'Free dance', ta: 'இஷ்ட நடனம்' },
    sunshine: name(dances.sunshine),
    corner: name(dances.corner),
    knees: name(dances.knees),
  },
  achievements: [
    {
      id: 'first-dance',
      name: { en: 'First dance', ta: 'முதல் நடனம்' },
      text: { en: 'Dance with Moti once', ta: 'மோதியுடன் ஒரு முறை ஆடுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'join-in',
      name: { en: 'In step', ta: 'சேர்ந்து ஆடுபவர்' },
      text: {
        en: 'Join in with 10 moves of the dances',
        ta: 'நடனங்களில் 10 அசைவுகளில் சேர்ந்து ஆடுங்கள்',
      },
      need: { stat: 'joined', n: 10 },
    },
    {
      id: 'two-dances',
      name: { en: 'New steps', ta: 'புதிய அசைவுகள்' },
      text: { en: 'Dance in two different ways', ta: 'இரண்டு வெவ்வேறு வகைகளில் ஆடுங்கள்' },
      need: { stat: 'ways', n: 2 },
    },
    {
      id: 'every-dance',
      name: { en: 'The whole party', ta: 'முழு பார்ட்டி' },
      text: { en: 'Dance free and all three dances', ta: 'இஷ்ட நடனத்தையும் மூன்று நடனங்களையும் ஆடுங்கள்' },
      need: { stat: 'ways', n: 4 },
    },
  ],
  missions: [
    {
      id: 'm-arch',
      text: { en: 'Light up one arch', ta: 'ஒரு வளைவை ஒளிர வையுங்கள்' },
      need: { stat: 'stars', n: 1, once: true },
    },
    {
      id: 'm-sunshine',
      text: { en: 'Dance the Sunshine Roll', ta: 'சன்ஷைன் ரோல் ஆடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'sunshine' },
    },
    {
      id: 'm-corner',
      text: { en: 'Dance the Disco Corner', ta: 'டிஸ்கோ கார்னர் ஆடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'corner' },
    },
  ],
  path: [
    {
      id: 's-free',
      text: { en: 'A free dance', ta: 'ஓர் இஷ்ட நடனம்' },
      need: { stat: 'rounds', n: 1, mode: 'free' },
      next: {
        en: 'The Sunshine Roll could be fun for you now',
        ta: 'இப்போது சன்ஷைன் ரோல் உங்களுக்குப் பிடிக்கலாம்',
      },
    },
    {
      id: 's-follow',
      text: { en: 'Join in with 3 moves of a dance', ta: 'ஒரு நடனத்தின் 3 அசைவுகளில் சேருங்கள்' },
      need: { stat: 'joined', n: 3, once: true },
    },
    {
      id: 's-more',
      text: { en: 'Join in with 6 moves of a dance', ta: 'ஒரு நடனத்தின் 6 அசைவுகளில் சேருங்கள்' },
      need: { stat: 'joined', n: 6, once: true },
      next: {
        en: 'The same dance in Normal could suit you now',
        ta: 'அதே நடனம் இயல்பு நிலையில் இப்போது பொருந்தலாம்',
      },
    },
    {
      id: 's-normal',
      text: { en: '6 moves in Normal', ta: 'இயல்பு நிலையில் 6 அசைவுகள்' },
      need: { stat: 'joined', n: 6, once: true, levels: ['normal', 'advanced'] },
    },
  ],
  challenges: [
    {
      id: 'dance',
      span: 'day',
      minutes: 2,
      text: { en: 'Dance with Moti today', ta: 'இன்று மோதியுடன் ஆடுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'follow',
      span: 'day',
      minutes: 3,
      text: { en: 'Join in with 5 moves of the dances', ta: 'நடனங்களின் 5 அசைவுகளில் சேருங்கள்' },
      need: { stat: 'joined', n: 5 },
    },
    {
      id: 'week-joined',
      span: 'week',
      minutes: 8,
      text: { en: 'Join in with 20 moves this week', ta: 'இந்த வாரம் 20 அசைவுகளில் சேருங்கள்' },
      need: { stat: 'joined', n: 20 },
    },
  ],
  extras: [
    {
      id: 'mint',
      name: { en: 'Mint outfit', ta: 'புதினா உடை' },
      colour: '#8fe3c6',
      after: 'join-in',
    },
    {
      id: 'lotus',
      name: { en: 'Lotus outfit', ta: 'தாமரை உடை' },
      colour: '#f48fb8',
      after: 'every-dance',
    },
  ],
});
