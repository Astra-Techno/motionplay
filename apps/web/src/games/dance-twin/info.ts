import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Dance Twin',
  category: 'entertainment',
  description:
    'Your cartoon twin copies every move you make. Dance, and light up the three arches.',
  // Dancers turn round, come nearer and never stand still.
  dancing: true,
  autoResume: true,
  // Made for halls and parties: people stand behind the dancer and wave.
  crowd: true,
  order: 2.5,
  cover,
  coverSmall,
});
