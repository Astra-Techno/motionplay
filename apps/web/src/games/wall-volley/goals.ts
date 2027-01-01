/** What a player can reach here (the kit's docs: GAME_IMPROVEMENTS.md, "Goals and challenges"). */
import { defineGoals } from '@mp/game-kit';
import { bestKeyOf } from './play';

export default defineGoals({
  best: {
    stat: 'bestRally',
    unit: { en: 'hits in a row', ta: 'தொடர் அடிகள்' },
    older: Object.fromEntries(
      (['rally', 'quick30', 'quick60'] as const).flatMap((way) =>
        (['easy', 'normal', 'advanced', 'adaptive'] as const).flatMap((level) =>
          [false, true].map((easier) => [
            `b.${way}.${level}${easier ? '.gentle' : ''}`,
            bestKeyOf(way, level, easier),
          ]),
        ),
      ),
    ),
  },
  ways: {
    rally: { en: 'Long rally', ta: 'நீண்ட ஆட்டம்' },
    quick30: { en: '30 seconds', ta: '30 வினாடிகள்' },
    quick60: { en: '60 seconds', ta: '60 வினாடிகள்' },
    teams: { en: 'Teams', ta: 'அணிகள்' },
  },
  achievements: [
    {
      id: 'first-rally',
      name: { en: 'Hello, ball', ta: 'பந்தே வணக்கம்' },
      text: { en: 'Keep the ball up 3 times in a row', ta: 'பந்தைத் தொடர்ந்து 3 முறை அடியுங்கள்' },
      need: { stat: 'bestRally', n: 3, once: true },
    },
    {
      id: 'free-player',
      name: { en: 'Just for joy', ta: 'மகிழ்ச்சிக்காக' },
      text: { en: 'Play free practice once', ta: 'ஒரு முறை இலவசப் பயிற்சி விளையாடுங்கள்' },
      need: { stat: 'practice', n: 1 },
    },
    {
      id: 'good-timing',
      name: { en: 'Right on time', ta: 'சரியான நேரம்' },
      text: { en: 'Hit 20 balls at the perfect moment', ta: '20 பந்துகளைச் சரியான நேரத்தில் அடியுங்கள்' },
      need: { stat: 'perfects', n: 20 },
    },
    {
      id: 'ring-finder',
      name: { en: 'Ring finder', ta: 'வளைய வேட்டை' },
      text: { en: 'Hit 10 glowing rings', ta: 'ஒளிரும் 10 வளையங்களை அடியுங்கள்' },
      need: { stat: 'targets', n: 10 },
    },
    {
      id: 'many-ways',
      name: { en: 'All-rounder', ta: 'எல்லாம் தெரிந்தவர்' },
      text: { en: 'Play it in three different ways', ta: 'மூன்று வெவ்வேறு வகைகளில் விளையாடுங்கள்' },
      need: { stat: 'ways', n: 3 },
    },
  ],
  missions: [
    {
      id: 'm-dance',
      text: {
        en: 'Be a star in the dance after a round',
        ta: 'ஆட்டத்துக்குப் பின் வரும் நடனத்தில் நட்சத்திரம் ஆகுங்கள்',
      },
      need: { stat: 'danceStar', n: 1, once: true },
    },
    {
      id: 'm-party',
      text: { en: 'Hit 3 party balls', ta: '3 பார்ட்டி பந்துகளை அடியுங்கள்' },
      need: { stat: 'partyHits', n: 3 },
    },
    {
      id: 'm-rings',
      text: { en: 'Hit 3 rings in one round', ta: 'ஒரே ஆட்டத்தில் 3 வளையங்களை அடியுங்கள்' },
      need: { stat: 'targets', n: 3, once: true },
    },
  ],
  path: [
    {
      id: 's-free',
      text: { en: 'Free practice', ta: 'இலவசப் பயிற்சி' },
      need: { stat: 'practice', n: 1 },
      next: {
        en: 'A rally in Easy could suit you now',
        ta: 'இப்போது எளிய ஆட்டம் உங்களுக்குப் பொருந்தலாம்',
      },
    },
    {
      id: 's-five',
      text: { en: '5 hits in a row', ta: 'தொடர்ந்து 5 அடிகள்' },
      need: { stat: 'bestRally', n: 5, once: true },
    },
    {
      id: 's-ten',
      text: { en: '10 hits in a row', ta: 'தொடர்ந்து 10 அடிகள்' },
      need: { stat: 'bestRally', n: 10, once: true },
      next: { en: 'Normal could suit you now', ta: 'இப்போது இயல்பு நிலை உங்களுக்குப் பொருந்தலாம்' },
    },
    {
      id: 's-normal',
      text: { en: '10 in a row in Normal', ta: 'இயல்பு நிலையில் தொடர்ந்து 10' },
      need: { stat: 'bestRally', n: 10, once: true, levels: ['normal', 'advanced'] },
      next: {
        en: 'Advanced could be fun for you now',
        ta: 'கடின நிலையும் இப்போது உங்களுக்குப் பிடிக்கலாம்',
      },
    },
  ],
  challenges: [
    {
      id: 'rings',
      span: 'day',
      minutes: 3,
      text: { en: 'Hit 4 glowing rings today', ta: 'இன்று ஒளிரும் 4 வளையங்களை அடியுங்கள்' },
      need: { stat: 'targets', n: 4 },
    },
    {
      id: 'perfect',
      span: 'day',
      minutes: 3,
      text: { en: 'Hit 5 balls at the perfect moment', ta: '5 பந்துகளைச் சரியான நேரத்தில் அடியுங்கள்' },
      need: { stat: 'perfects', n: 5 },
    },
    {
      id: 'short',
      span: 'day',
      minutes: 2,
      text: { en: 'Play the 30 seconds once', ta: '30 வினாடி ஆட்டத்தை ஒரு முறை விளையாடுங்கள்' },
      need: { stat: 'rounds', n: 1, mode: 'quick30' },
    },
    {
      id: 'week-rings',
      span: 'week',
      minutes: 8,
      text: { en: 'Hit 15 glowing rings this week', ta: 'இந்த வாரம் ஒளிரும் 15 வளையங்களை அடியுங்கள்' },
      need: { stat: 'targets', n: 15 },
    },
  ],
});
