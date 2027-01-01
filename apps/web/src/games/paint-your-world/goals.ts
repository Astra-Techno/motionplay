/** What a painter can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';

// No best score and no numbers of strokes: a picture is not better because there is more on it.
export default defineGoals({
  ways: {
    free: { en: 'Free Paint', ta: 'இஷ்டம் போல் வரைதல்' },
    living: { en: 'Living Art', ta: 'உயிருள்ள ஓவியம்' },
    galaxy: { en: 'Galaxy Creator', ta: 'விண்மீன் படைப்பு' },
    symmetry: { en: 'Magic Symmetry', ta: 'மாயக் கோலம்' },
    celebration: { en: 'Celebration Art', ta: 'கொண்டாட்ட ஓவியம்' },
  },
  achievements: [
    {
      id: 'first-picture',
      name: { en: 'First picture', ta: 'முதல் ஓவியம்' },
      text: { en: 'Paint a picture', ta: 'ஓர் ஓவியம் வரையுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'many-brushes',
      name: { en: 'Full brush box', ta: 'நிறைந்த தூரிகைப் பெட்டி' },
      text: {
        en: 'Use 4 different brushes in one picture',
        ta: 'ஒரே ஓவியத்தில் 4 வெவ்வேறு தூரிகைகளைப் பயன்படுத்துங்கள்',
      },
      need: { stat: 'brushes', n: 4, once: true },
    },
    {
      id: 'circles',
      name: { en: 'Round and round', ta: 'சுற்றிச் சுற்றி' },
      text: { en: 'Draw 5 circles that bloom', ta: 'மலரும் 5 வட்டங்களை வரையுங்கள்' },
      need: { stat: 'circles', n: 5 },
    },
    {
      id: 'two-worlds',
      name: { en: 'Two worlds', ta: 'இரண்டு உலகங்கள்' },
      text: { en: 'Paint in two different worlds', ta: 'இரண்டு வெவ்வேறு உலகங்களில் வரையுங்கள்' },
      need: { stat: 'ways', n: 2 },
    },
    {
      id: 'all-worlds',
      name: { en: 'Five worlds', ta: 'ஐந்து உலகங்கள்' },
      text: { en: 'Paint in all five worlds', ta: 'ஐந்து உலகங்களிலும் வரையுங்கள்' },
      need: { stat: 'ways', n: 5 },
    },
  ],
  missions: [
    {
      id: 'm-kolam',
      text: { en: 'Make a kolam with Magic Symmetry', ta: 'மாயக் கோலத்தில் ஒரு கோலம் போடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'symmetry' },
    },
    {
      id: 'm-galaxy',
      text: { en: 'Fill a sky in Galaxy Creator', ta: 'விண்மீன் படைப்பில் ஒரு வானத்தை நிரப்புங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'galaxy' },
    },
    {
      id: 'm-living',
      text: {
        en: 'Bring a picture to life in Living Art',
        ta: 'உயிருள்ள ஓவியத்தில் ஒரு படத்துக்கு உயிர் கொடுங்கள்',
      },
      need: { stat: 'rounds', n: 1, mode: 'living' },
    },
  ],
  path: [
    {
      id: 's-free',
      text: { en: 'A free picture', ta: 'இஷ்டம் போல் ஓர் ஓவியம்' },
      need: { stat: 'rounds', n: 1, mode: 'free' },
      next: {
        en: 'Magic Symmetry could be fun for you now',
        ta: 'இப்போது மாயக் கோலம் உங்களுக்குப் பிடிக்கலாம்',
      },
    },
    {
      id: 's-brushes',
      text: { en: '2 brushes in one picture', ta: 'ஒரே ஓவியத்தில் 2 தூரிகைகள்' },
      need: { stat: 'brushes', n: 2, once: true },
    },
    {
      id: 's-circle',
      text: { en: 'A circle that blooms', ta: 'மலரும் ஒரு வட்டம்' },
      need: { stat: 'circles', n: 1, once: true },
    },
  ],
  challenges: [
    {
      id: 'picture',
      span: 'day',
      minutes: 3,
      text: { en: 'Paint a picture today', ta: 'இன்று ஓர் ஓவியம் வரையுங்கள்' },
      need: { stat: 'rounds', n: 1 },
    },
    {
      id: 'brushes',
      span: 'day',
      minutes: 3,
      text: { en: 'Use 3 brushes in one picture', ta: 'ஒரே ஓவியத்தில் 3 தூரிகைகளைப் பயன்படுத்துங்கள்' },
      need: { stat: 'brushes', n: 3, once: true },
    },
    {
      id: 'kolam',
      span: 'day',
      minutes: 3,
      text: { en: 'Make a kolam', ta: 'ஒரு கோலம் போடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'symmetry' },
    },
    {
      id: 'week-pictures',
      span: 'week',
      minutes: 9,
      text: { en: 'Paint 3 pictures this week', ta: 'இந்த வாரம் 3 ஓவியங்கள் வரையுங்கள்' },
      need: { stat: 'rounds', n: 3 },
    },
  ],
});
