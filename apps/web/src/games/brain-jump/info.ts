import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Brain Jump',
  category: 'learning',
  description:
    'Moti asks in Tamil or English. Step to the right answer and raise your hand: numbers, English and Tamil letters, first words, shapes and puzzles.',
  // Moti copies the child, who may stand at a side board for as long as they like.
  dancing: true,
  autoResume: true,
  // Made for classrooms and halls: other children stand behind and wave.
  crowd: true,
  levels: ['adaptive', 'easy', 'normal', 'advanced'],
  order: 4,
  cover,
  coverSmall,
});
