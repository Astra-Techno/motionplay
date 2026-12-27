/**
 * Says the lines out loud: a recording where there is one, otherwise the device's own voice.
 * Without a voice for the chosen language it speaks English rather than nothing.
 */
import { createVoiceBox, type VoiceBoxOptions } from '@mp/game-kit';
import { lines, type LineKey } from './lines';
import type { VoiceChoice } from './settings';

export type { VoiceStatus } from '@mp/game-kit';
export type SpeakerOptions = Omit<
  VoiceBoxOptions<LineKey>,
  'lines' | 'without' | 'language' | 'oneVoice'
> & { readonly choice: () => VoiceChoice };

export function createSpeaker({ choice, ...o }: SpeakerOptions) {
  return createVoiceBox<LineKey>({
    ...o,
    lines,
    language: choice,
    without: 'english',
    oneVoice: true,
  });
}
