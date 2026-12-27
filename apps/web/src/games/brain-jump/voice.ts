/**
 * Moti's voice in this game, on the shared voice of the kit. A recording is used where there is one:
 * `art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`, for example `art/voice/ta/ask_mangoes.mp3`; adding the
 * file is all it takes. Lines without one are spoken by the device, if it has a voice for the
 * language, and otherwise only shown. English is never said in place of Tamil: a child would hear
 * one thing and read another.
 */
import {
  createVoiceBox,
  readClips as clipsOf,
  type Clips,
  type VoiceBoxOptions,
} from '@mp/game-kit';
import { lines, type Language } from './words';

const files = import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** File paths to addresses, by language and line; anything that is not a line is ignored. */
export const readClips = (found: Readonly<Record<string, string>>): Clips => clipsOf(found, lines);
export const voiceClips = readClips(files);

export type SpeakerOptions = Omit<VoiceBoxOptions<string>, 'lines' | 'without' | 'language'> & {
  readonly language: () => Language;
};

export function createSpeaker(o: SpeakerOptions) {
  const box = createVoiceBox({ ...o, lines, without: 'silence' });
  return {
    /** Says these lines one after another; whatever was being said stops. */
    say: (...keys: string[]): Promise<void> => box.speak(keys.map((key) => ({ key, name: '' }))),
    stop: box.stop,
    /** Something will be heard in this language. */
    canSpeak: box.canSpeak,
    get talking() {
      return box.talking;
    },
  };
}
export type Speaker = ReturnType<typeof createSpeaker>;
