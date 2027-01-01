/** What a boxer can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';

// `first-robot`, `champion` and `all-robots` mean what they mean to the accounts
// (the kit's account/progress/achievements.ts); never change them here alone.
export default defineGoals({
  best: { stat: 'score', unit: { en: 'points', ta: 'புள்ளிகள்' } },
  ways: {
    tinker: { en: 'Tinker', ta: 'டிங்கர்' },
    volt: { en: 'Volt', ta: 'வோல்ட்' },
    anvil: { en: 'Anvil', ta: 'அன்வில்' },
    crown: { en: 'Crown', ta: 'கிரவுன்' },
  },
  achievements: [
    {
      id: 'first-robot',
      name: { en: 'First robot beaten', ta: 'முதல் ரோபோ வீழ்ந்தது' },
      text: { en: 'Beat a robot', ta: 'ஒரு ரோபோவை வெல்லுங்கள்' },
      need: { stat: 'won', n: 1 },
    },
    {
      id: 'light-feet',
      name: { en: 'Light feet', ta: 'லேசான கால்கள்' },
      text: { en: 'Get out of the way of 20 blows', ta: '20 அடிகளிலிருந்து விலகுங்கள்' },
      need: { stat: 'avoided', n: 20 },
    },
    {
      id: 'new-faces',
      name: { en: 'New faces', ta: 'புதிய முகங்கள்' },
      text: { en: 'Box against three different robots', ta: 'மூன்று வெவ்வேறு ரோபோக்களுடன் மோதுங்கள்' },
      need: { stat: 'ways', n: 3 },
    },
    {
      id: 'champion',
      name: { en: 'Crown, the champion, beaten', ta: 'சாம்பியன் Crown வீழ்ந்தது' },
      text: { en: 'Beat Crown', ta: 'கிரவுனை வெல்லுங்கள்' },
      need: { stat: 'won', n: 1, mode: 'crown' },
    },
    {
      id: 'all-robots',
      name: { en: 'All four robots beaten', ta: 'நான்கு ரோபோக்களும் வீழ்ந்தன' },
      text: { en: 'Beat all four robots', ta: 'நான்கு ரோபோக்களையும் வெல்லுங்கள்' },
      need: { stat: 'waysWon', n: 4 },
    },
  ],
  missions: [
    {
      id: 'm-avoid',
      text: { en: 'Avoid 5 blows in one fight', ta: 'ஒரே சண்டையில் 5 அடிகளைத் தவிருங்கள்' },
      need: { stat: 'avoided', n: 5, once: true },
    },
    {
      id: 'm-run',
      text: { en: 'Land 4 punches in a row', ta: 'தொடர்ந்து 4 குத்துகள் விடுங்கள்' },
      need: { stat: 'bestRun', n: 4, once: true },
    },
    {
      id: 'm-volt',
      text: { en: 'Meet Volt', ta: 'வோல்ட்டைச் சந்தியுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'volt' },
    },
  ],
  path: [
    {
      id: 's-meet',
      text: { en: 'Meet Tinker', ta: 'டிங்கரைச் சந்தியுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'tinker' },
    },
    {
      id: 's-tinker',
      text: { en: 'Beat Tinker', ta: 'டிங்கரை வெல்லுங்கள்' },
      need: { stat: 'won', n: 1, mode: 'tinker' },
      next: { en: 'Volt could suit you now', ta: 'இப்போது வோல்ட் உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-volt',
      text: { en: 'Beat Volt', ta: 'வோல்ட்டை வெல்லுங்கள்' },
      need: { stat: 'won', n: 1, mode: 'volt' },
      next: { en: 'Anvil could be fun for you now', ta: 'இப்போது அன்வில் உங்களுக்குப் பிடிக்கலாம்' },
    },
    {
      id: 's-anvil',
      text: { en: 'Beat Anvil', ta: 'அன்விலை வெல்லுங்கள்' },
      need: { stat: 'won', n: 1, mode: 'anvil' },
      next: {
        en: 'Crown is waiting, whenever you like',
        ta: 'நீங்கள் விரும்பும்போது கிரவுன் காத்திருக்கிறது',
      },
    },
  ],
  challenges: [
    {
      id: 'avoid',
      span: 'day',
      minutes: 3,
      text: { en: 'Avoid 8 blows today', ta: 'இன்று 8 அடிகளைத் தவிருங்கள்' },
      need: { stat: 'avoided', n: 8 },
    },
    {
      id: 'tinker',
      span: 'day',
      minutes: 3,
      text: { en: 'Box a round with Tinker', ta: 'டிங்கருடன் ஒரு முறை மோதுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'tinker' },
    },
    {
      id: 'week-avoid',
      span: 'week',
      minutes: 9,
      text: { en: 'Avoid 25 blows this week', ta: 'இந்த வாரம் 25 அடிகளைத் தவிருங்கள்' },
      need: { stat: 'avoided', n: 25 },
    },
  ],
});
