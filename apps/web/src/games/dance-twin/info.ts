import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Dance Twin',
  calledAlso: ['dance', 'dancing', 'டான்ஸ் ட்வின்', 'டான்ஸ்', 'நடனம்'],
  category: 'entertainment',
  shelves: ['quick', 'dance', 'family'],
  description:
    'Your cartoon twin copies every move you make. Dance, and light up the three arches, or join in with one of three short dances.',
  // No Tamil reader has checked it yet.
  descriptionTa:
    'உங்கள் ஒவ்வோர் அசைவையும் ஒரு கார்ட்டூன் இரட்டையர் அப்படியே ஆடும். ஆடி மூன்று வளைவுகளையும் ஒளிரச் செய்யுங்கள்.',
  // Dancers turn round, come nearer and never stand still.
  dancing: true,
  levels: ['easy', 'normal', 'advanced'],
  // Crossed arms are a dance move like any other.
  pauseSign: false,
  autoResume: true,
  // Made for halls and parties: people stand behind the dancer and wave.
  crowd: true,
  order: 2.5,
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated'],
  cover,
  coverSmall,
});
