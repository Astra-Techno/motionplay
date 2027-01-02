/** Moti, ready to use in a game: the shared voice, its queue, the subtitles and the mouth. */
import { getVoice } from '../input/voice';
import { Announcer } from './announcer';
import { clipEnvelope, playClip } from './clip';
import { earsOpen } from './ears';
import type { Clips, Language, VoiceLines } from './lines';
import { voiceSettings } from './settings';
import { speakingNow } from './speaking';
import { createVoiceBox } from './voiceBox';

/** What every game's voice shares; games with their own language choice pass it on top. */
export function sharedVoice() {
  return {
    voice: getVoice(),
    play: playClip,
    envelope: clipEnvelope,
    speaking: (now: typeof speakingNow.value) => {
      speakingNow.value = now;
    },
    wait: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  };
}

export function createMoti<K extends string>(options: {
  readonly lines: VoiceLines<K>;
  readonly clips: Clips<K>;
  readonly muted: () => boolean;
  readonly language?: () => Language | 'off';
  /** Lines whose words the game shows itself. */
  readonly ownWords?: (key: K) => boolean;
}) {
  const box = createVoiceBox<K>({
    ...sharedVoice(),
    lines: options.lines,
    clips: options.clips,
    muted: () => options.muted() || voiceSettings.volume === 0 || earsOpen.value,
    language: options.language ?? (() => voiceSettings.language),
    without: 'silence',
    oneVoice: true,
    subtitles: (key) => voiceSettings.subtitles && !options.ownWords?.(key),
  });
  const announcer = new Announcer<K>(box.speak, box.stop, () => performance.now());
  return {
    /** Says a line by its importance; true when it will be heard or shown. */
    say: announcer.say.bind(announcer),
    hush: () => announcer.hush(),
    status: box.status,
    dispose(): void {
      announcer.hush();
      box.stop();
    },
  };
}
export type Moti<K extends string = string> = ReturnType<typeof createMoti<K>>;
