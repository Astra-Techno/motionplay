import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Brain Jump',
  calledAlso: [
    'brain',
    'quiz',
    'brain game',
    'பிரைன் ஜம்ப்',
    'ப்ரைன் ஜம்ப்',
    'மூளை விளையாட்டு',
    'வினாடி வினா',
  ],
  category: 'learning',
  shelves: ['learning', 'family'],
  description:
    'Moti asks in Tamil or English. Step to the right answer and raise your hand: numbers, English and Tamil letters, first words, shapes and puzzles.',
  // No Tamil reader has checked it yet.
  descriptionTa:
    'மோத்தி தமிழிலோ ஆங்கிலத்திலோ கேட்கும். சரியான பதிலின் பக்கம் நகர்ந்து கையை உயர்த்துங்கள்: எண்கள், எழுத்துகள், சொற்கள், வடிவங்கள், புதிர்கள்.',
  // Moti copies the child, who may stand at a side board for as long as they like.
  dancing: true,
  autoResume: true,
  // Made for classrooms and halls: other children stand behind and wave.
  crowd: true,
  levels: ['adaptive', 'easy', 'normal', 'advanced'],
  // The class page: counts only, without names.
  players: {
    keys: ['brainjump.class.v1'],
    load: async () => (await import('./players')).default,
  },
  order: 4,
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
