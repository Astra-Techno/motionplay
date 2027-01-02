/** What the two people read during the test. The Tamil has been read by no Tamil reader yet. */
import type { BodySide, PairRoundView, SeatView } from '@mp/motion-core';

export const labWords = {
  title: { en: 'Test for two players', ta: 'இரண்டு பேருக்கான சோதனை' },
  note: {
    en: 'This measures the camera. It is not a game yet.',
    ta: 'இது கேமராவைச் சோதிக்கிறது. இது இன்னும் விளையாட்டு அல்ல.',
  },
  starting: { en: 'The camera starts…', ta: 'கேமரா தொடங்குகிறது…' },
  sides: {
    en: 'One stands on the left, one on the right, an arm apart',
    ta: 'ஒருவர் இடதுபுறம், ஒருவர் வலதுபுறம், ஒரு கை தூரத்தில் நில்லுங்கள்',
  },
  still: { en: 'Stand still for a moment', ta: 'சிறிது நேரம் அசையாமல் நில்லுங்கள்' },
  hands: {
    en: 'Both raise a hand to start',
    ta: 'தொடங்க இருவரும் கையை உயர்த்துங்கள்',
  },
  who: {
    en: 'Who is who? Each to your own side, and raise a hand',
    ta: 'யார் யார்? உங்கள் பக்கத்திற்குச் சென்று கையை உயர்த்துங்கள்',
  },
  check: { en: 'One moment: who is who?', ta: 'ஒரு நிமிடம்: யார் யார்?' },
  waitLeft: { en: 'We wait for number 1', ta: 'எண் 1 வரக் காத்திருக்கிறோம்' },
  waitRight: { en: 'We wait for number 2', ta: 'எண் 2 வரக் காத்திருக்கிறோம்' },
  waitBoth: { en: 'We wait for both of you', ta: 'இருவருக்கும் காத்திருக்கிறோம்' },
  handToReturn: {
    en: 'Back on your side, raise a hand',
    ta: 'உங்கள் பக்கத்தில் கையை உயர்த்துங்கள்',
  },
  jump: { en: 'Jump', ta: 'குதி' },
  reached: { en: 'You did it together', ta: 'இருவரும் சேர்ந்து முடித்தீர்கள்' },
  over: { en: 'Time is up', ta: 'நேரம் முடிந்தது' },
  ahead: { en: 'has more', ta: 'முன்னிலை' },
  draw: { en: 'The same for both', ta: 'இருவருக்கும் சமம்' },
} as const;
export type LabLine = (typeof labWords)[keyof typeof labWords];

export const NUMBER: Readonly<Record<BodySide, number>> = { left: 1, right: 2 };

/** The one thing both should read now, or null while they play. */
export function labLine(
  round: PairRoundView,
  seats: Readonly<Record<BodySide, SeatView>>,
): LabLine | null {
  const both = [seats.left, seats.right];
  if (round.phase === 'countdown' || round.phase === 'finished') return null;
  if (round.phase === 'ready') {
    if (both.some((s) => s.certainty !== 'sure' || s.state.hint === 'no_body'))
      return labWords.sides;
    return both.some((s) => s.state.hint !== 'ok') ? labWords.still : labWords.hands;
  }
  if (round.waitFor === null) return round.phase === 'paused' ? labWords.still : null;
  const asked = both.some((s) => s.raiseHand && s.certainty !== 'lost');
  if (round.waitFor === 'who') return asked ? labWords.who : labWords.check;
  if (round.phase === 'playing') return null; // a short gap: only that side stands still
  return round.waitFor === 'both'
    ? labWords.waitBoth
    : round.waitFor === 'left'
      ? labWords.waitLeft
      : labWords.waitRight;
}
