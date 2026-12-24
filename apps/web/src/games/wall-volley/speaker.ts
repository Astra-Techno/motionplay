/**
 * Says the lines out loud: a recording where there is one, otherwise the device's own voice.
 * Without a voice for the chosen language it speaks English rather than nothing.
 */
import type { Voice } from '@mp/game-kit';
import { localeOf, textOf, type Language } from './lines';
import type { Said } from './announcer';
import type { VoiceChoice } from './settings';
import type { Clips } from './voiceClips';

/** What players hear: the language they chose, English instead of it, or nothing. */
export type VoiceStatus = 'ok' | 'english' | 'none';

export interface SpeakerOptions {
  readonly voice: Voice;
  readonly clips: Clips;
  readonly choice: () => VoiceChoice;
  readonly muted: () => boolean;
  /** Plays one recording to its end (or until `stop`). */
  readonly play: (url: string) => { readonly done: Promise<void>; stop(): void };
}

export function createSpeaker(o: SpeakerOptions) {
  let stopClip: (() => void) | null = null;
  let run = 0;

  const status = (choice: VoiceChoice = o.choice()): VoiceStatus => {
    if (choice === 'off') return 'ok';
    if (Object.keys(o.clips[choice]).length || o.voice.canSpeakIn(localeOf[choice])) return 'ok';
    return o.voice.canSpeakIn(localeOf.en) || Object.keys(o.clips.en).length ? 'english' : 'none';
  };

  async function speak(said: readonly Said[]): Promise<void> {
    const mine = ++run;
    stopClip?.();
    stopClip = null;
    const choice = o.choice();
    if (choice === 'off' || o.muted()) return;
    const language: Language = status(choice) === 'english' ? 'en' : choice;
    const clips = o.clips[language];
    const device = o.voice.canSpeakIn(localeOf[language]);
    // A recording cannot say a name, so the device's voice says those lines if it can.
    const recorded = said.every((s) => clips[s.key] && !(s.name && device));
    if (!recorded && device) {
      const text = said.map((s) => textOf(s.key, language, s.name)).join(' ');
      await o.voice.say(text, localeOf[language]);
      return;
    }
    for (const s of said) {
      const url = clips[s.key];
      if (!url) continue;
      const clip = o.play(url);
      stopClip = clip.stop;
      await clip.done;
      stopClip = null;
      if (mine !== run) return;
    }
  }

  function stop(): void {
    run++;
    stopClip?.();
    stopClip = null;
    o.voice.cancel();
  }
  return { speak, stop, status };
}

/** Plays a recording with the browser's audio player. */
export function playClip(url: string): { done: Promise<void>; stop(): void } {
  const audio = new Audio(url);
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
    audio.onended = audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
  return {
    done,
    stop() {
      audio.pause();
      finish();
    },
  };
}
