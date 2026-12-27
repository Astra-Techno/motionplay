/** What is being said right now, by whichever game: for subtitles, quieter music and a moving mouth. */
import { shallowRef } from 'vue';
import type { Language } from './lines';
import { loudnessAt, syllables } from './mouth';

export interface SpeakingNow {
  /** What the subtitle shows; '' when the game shows the words itself. */
  readonly text: string;
  readonly language: Language;
  /** Something is heard (else the words are only shown). */
  readonly heard: boolean;
  /** When it began, on the page's clock. */
  readonly since: number;
  /** The loudness of its recording, once read. */
  readonly envelope?: Float32Array;
}

export const speakingNow = shallowRef<SpeakingNow | null>(null);

/** How far the mouth of whoever speaks is open, 0..1; null while nobody speaks. */
export function mouthOpen(nowMs = performance.now()): number | null {
  const s = speakingNow.value;
  if (!s?.heard) return null;
  const seconds = Math.max(0, (nowMs - s.since) / 1000);
  return s.envelope ? loudnessAt(s.envelope, seconds) : syllables(seconds);
}
