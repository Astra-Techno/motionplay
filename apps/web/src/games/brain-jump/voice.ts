/**
 * Moti's voice. A recording is used where there is one: `art/voice/<en|ta>/<line>.(mp3|ogg|wav|m4a)`,
 * for example `art/voice/ta/ask_mangoes.mp3`; adding the file is all it takes. Lines without one are
 * spoken by the device, if it has a voice for the language, and otherwise only shown. English is
 * never said in place of Tamil: a child would hear one thing and read another.
 */
import type { Voice } from '@mp/game-kit';
import { lines, localeOf, said, spokenIn, type Language } from './words';

export type Clips = Readonly<Record<Language, Readonly<Record<string, string>>>>;

const files = import.meta.glob<string>('./art/voice/{en,ta}/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** File paths to addresses, by language and line; anything that is not a line is ignored. */
export function readClips(found: Readonly<Record<string, string>>): Clips {
  const out: Record<Language, Record<string, string>> = { en: {}, ta: {} };
  for (const [path, url] of Object.entries(found)) {
    const m = /\/(en|ta)\/(\w+)\.\w+$/.exec(path);
    if (m && m[2]! in lines) out[m[1] as Language][m[2]!] = url;
  }
  return out;
}
export const voiceClips = readClips(files);

export interface SpeakerOptions {
  readonly voice: Voice;
  readonly clips: Clips;
  readonly language: () => Language;
  readonly muted: () => boolean;
  /** Plays one recording to its end (or until `stop`). */
  readonly play: (url: string) => { readonly done: Promise<void>; stop(): void };
}

export function createSpeaker(o: SpeakerOptions) {
  let run = 0;
  let talking = false;
  let stopClip: (() => void) | null = null;

  /** Something will be heard in this language. */
  const canSpeak = (language: Language): boolean =>
    Object.keys(o.clips[language]).length > 0 || o.voice.canSpeakIn(localeOf[language]);

  function stop(): void {
    run++;
    talking = false;
    stopClip?.();
    stopClip = null;
    o.voice.cancel();
  }

  /** Says these lines one after another; whatever was being said stops. */
  async function say(...keys: string[]): Promise<void> {
    stop();
    if (o.muted()) return;
    const mine = run;
    const picked = o.language();
    talking = true;
    for (const key of keys) {
      const language = spokenIn(key, picked);
      const url = o.clips[language][key];
      if (url) {
        const clip = o.play(url);
        stopClip = clip.stop;
        await clip.done;
      } else if (o.voice.canSpeakIn(localeOf[language]))
        await o.voice.say(said(key, language), localeOf[language]).catch(() => undefined);
      if (mine !== run) return;
      stopClip = null;
    }
    talking = false;
  }
  return {
    say,
    stop,
    canSpeak,
    get talking() {
      return talking;
    },
  };
}
export type Speaker = ReturnType<typeof createSpeaker>;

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
