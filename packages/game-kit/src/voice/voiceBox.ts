/**
 * One voice for every game: a recording where there is one, otherwise the device's own voice if it
 * speaks the language, otherwise the words are only shown. What a game does without a voice for the
 * chosen language is its own choice: silence (a child must not hear one language and read another)
 * or English. Works offline: recordings are part of the app, and nothing is asked of a server.
 */
import type { Voice } from '../input/voice';
import type { PlayingClip } from './clip';
import type { Said } from './announcer';
import { speaks, spoken } from './hush';
import {
  localeOf,
  saidText,
  shownText,
  spokenIn,
  type Clips,
  type Language,
  type VoiceLines,
} from './lines';
import type { SpeakingNow } from './speaking';

/** What players hear: the language they chose, English instead of it, or nothing. */
export type VoiceStatus = 'ok' | 'english' | 'none';

export interface VoiceBoxOptions<K extends string> {
  readonly lines: VoiceLines<K>;
  readonly clips: Clips<K>;
  readonly voice: Voice;
  readonly language: () => Language | 'off';
  readonly muted: () => boolean;
  /** Without a voice for the language: say nothing, or say it in English. */
  readonly without: 'silence' | 'english';
  /** Lines said in one breath come from one voice, never half recorded and half not. */
  readonly oneVoice?: boolean;
  readonly play: (url: string) => PlayingClip;
  /** Told what is being said, and null when it ends. */
  readonly speaking?: (now: SpeakingNow | null) => void;
  /** The loudness of a recording, for the mouth. */
  readonly envelope?: (url: string) => Promise<Float32Array | null>;
  /** The words of this line go to the subtitles (not where the game shows them itself). */
  readonly subtitles?: (key: K) => boolean;
  /** Shows a line that nobody can say, for as long as it takes to read. */
  readonly wait?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

interface Part<K extends string> {
  readonly keys: readonly K[];
  readonly language: Language;
  readonly text: string;
  readonly shown: string;
  readonly url: string | null;
}

const readingMs = (text: string): number => 900 + text.length * 55;

export function createVoiceBox<K extends string>(o: VoiceBoxOptions<K>) {
  let run = 0;
  let stopClip: (() => void) | null = null;
  let endWait: (() => void) | null = null;
  let talking = false;
  /** The device's own voice is speaking for this box. */
  let ownVoice = false;
  const now = o.now ?? (() => performance.now());
  const device = (language: Language): boolean => o.voice.canSpeakIn(localeOf[language]);
  const recorded = (language: Language): boolean => Object.keys(o.clips[language]).length > 0;
  const has = (language: Language): boolean => recorded(language) || device(language);

  function status(language = o.language()): VoiceStatus {
    if (language === 'off' || has(language)) return 'ok';
    return o.without === 'english' && has('en') ? 'english' : 'none';
  }

  /** What each line needs, with lines for the device's voice joined into one breath. */
  function plan(said: readonly Said<K>[], chosen: Language): Part<K>[] {
    const clipOf = (s: Said<K>, l: Language): string | null => {
      // A recording cannot say a name, so the device's voice says those lines if it can.
      if (s.name && device(l)) return null;
      return o.clips[l][s.key] ?? null;
    };
    const languageOf = (s: Said<K>): Language => spokenIn(o.lines[s.key], chosen);
    const all = said.every((s) => clipOf(s, languageOf(s)));
    const parts: Part<K>[] = [];
    for (const s of said) {
      const line = o.lines[s.key];
      if (!line) continue;
      const language = languageOf(s);
      const url = o.oneVoice && !all && device(language) ? null : clipOf(s, language);
      const text = saidText(line, language, s.name);
      const shown = shownText(line, language, s.name);
      const last = parts.at(-1);
      if (o.oneVoice && last && !last.url && !url && last.language === language)
        parts[parts.length - 1] = {
          ...last,
          keys: [...last.keys, s.key],
          text: `${last.text} ${text}`,
          shown: `${last.shown} ${shown}`,
        };
      else parts.push({ keys: [s.key], language, text, shown, url });
    }
    return parts;
  }

  /** Says these lines one after another; whatever was being said stops. */
  async function speak(said: readonly Said<K>[]): Promise<void> {
    halt(ownVoice);
    const chosen = o.language();
    if (chosen === 'off') return;
    const mine = run;
    talking = !o.muted();
    speaks(stop);
    const language = status(chosen) === 'english' ? 'en' : chosen;
    for (const part of plan(said, language)) {
      const quiet = o.muted(); // the sound may be switched off in the middle
      const shown = o.subtitles?.(part.keys[0]!) ? part.shown : '';
      const can = !quiet && (part.url !== null || device(part.language));
      if (!can && !(shown && o.wait)) continue;
      const base = { text: shown, language: part.language, heard: can, since: now() };
      o.speaking?.(base);
      if (!can) {
        await Promise.race([
          o.wait!(readingMs(shown)),
          new Promise<void>((resolve) => (endWait = resolve)),
        ]);
      } else if (part.url) {
        const clip = o.play(part.url);
        stopClip = clip.stop;
        void o.envelope?.(part.url).then((envelope) => {
          if (envelope && mine === run && stopClip === clip.stop)
            o.speaking?.({ ...base, envelope });
        });
        await clip.done;
      } else {
        ownVoice = true;
        await o.voice.say(part.text, localeOf[part.language]).catch(() => undefined);
        if (mine === run) ownVoice = false;
      }
      if (mine !== run) return;
      stopClip = null;
    }
    talking = false;
    spoken(stop);
    o.speaking?.(null);
  }

  function halt(device: boolean): void {
    run++;
    talking = false;
    spoken(stop);
    stopClip?.();
    stopClip = null;
    endWait?.();
    endWait = null;
    ownVoice = false;
    if (device) o.voice.cancel();
    o.speaking?.(null);
  }
  /** Stops, and stops listening for an answer too. */
  const stop = (): void => halt(true);

  return {
    speak,
    stop,
    status,
    /** Something will be heard in this language. */
    canSpeak: has,
    get talking() {
      return talking;
    },
  };
}
export type VoiceBox<K extends string = string> = ReturnType<typeof createVoiceBox<K>>;
