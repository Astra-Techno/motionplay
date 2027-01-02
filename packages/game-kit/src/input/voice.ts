/**
 * Speaking to the player and hearing one short answer, for example their name.
 * Inside the Android app it uses the phone's own text to speech and speech recognition
 * (on the device where it can); in a browser the Web Speech API where it exists. Nothing is
 * recorded or kept: only the recognised text comes back.
 */
import { exhibition } from '../exhibition/store';
import { voiceSettings } from '../voice/settings';
import { getNativeLink, type NativeLink, type NativeMessage } from './nativeApp';

export interface ListenOptions {
  /** BCP 47 language, default Indian English. */
  readonly lang?: string;
  /** Longest wait for an answer. */
  readonly ms?: number;
}

/**
 * `denied`: nobody allowed the microphone. `language`: the recogniser does not know it.
 * `offline`: it needs the internet and there is none. `failed`: anything else.
 */
export type VoiceTrouble = 'denied' | 'language' | 'offline' | 'failed';

export interface Voice {
  /** Speech recognition is there (the app may tell this a moment after the page loads). */
  canListen(): boolean;
  canSpeak(): boolean;
  /** The device has a voice for this language ("ta-IN", "en-IN"), so `say` will sound right. */
  canSpeakIn(lang: string): boolean;
  /** Resolves when the words have been spoken, or at once when it cannot speak. */
  say(text: string, lang?: string): Promise<void>;
  /** What was heard, best guess first; empty when nothing was understood or it failed. */
  listen(options?: ListenOptions): Promise<string[]>;
  /** Why the last listening heard nothing, when it was not silence. */
  trouble?(): VoiceTrouble | null;
  /** Stops speaking and listening; pending calls resolve (empty). */
  cancel(): void;
}

export const DEFAULT_LANG = 'en-IN';
const DEFAULT_LISTEN_MS = 5000;
/** The answer may come a little after the listening time (the recogniser finishes up). */
const GRACE_MS = 3000;

/** Android's SpeechRecognizer: 1 and 2 network, 9 permission, 12 and 13 language, 7 and 6 silence. */
export function troubleOf(code: string | undefined): VoiceTrouble {
  if (code === 'permission_denied' || code === 'code_9' || code === 'not-allowed') return 'denied';
  if (code === 'code_12' || code === 'code_13' || code === 'language-not-supported')
    return 'language';
  if (code === 'code_1' || code === 'code_2' || code === 'network') return 'offline';
  return 'failed';
}

const language = (tag: string): string => tag.toLowerCase().split(/[-_]/)[0]!;

type Pending = { resolve: (texts: string[]) => void; timer: ReturnType<typeof setTimeout> };

/** The app's voice (testable with a fake link). */
export function createNativeVoice(
  link: NativeLink,
  timers: {
    set: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
    clear: (t: ReturnType<typeof setTimeout>) => void;
  } = { set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t) },
): Voice {
  let speak = false,
    listen = false,
    langs: readonly string[] = ['en'],
    nextId = 1,
    trouble: VoiceTrouble | null = null;
  const pending = new Map<number, Pending>();
  const settle = (id: number, texts: string[]) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    timers.clear(p.timer);
    p.resolve(texts);
  };
  link.subscribe((m: NativeMessage) => {
    if (m.t !== 'voice') return;
    if (m.state === 'ready') {
      speak = m.speak;
      listen = m.listen;
      if (m.langs) langs = m.langs;
      return;
    }
    if (pending.has(m.id)) trouble = m.state === 'error' ? troubleOf(m.code) : null;
    settle(m.id, m.state === 'heard' ? [...m.texts] : []);
  });
  // The app tells what it can do in answer to hello; the link's own hello may have been
  // answered before this voice listened, so ask again.
  link.send({ t: 'hello', v: 1 });
  const request = (message: Record<string, unknown>, waitMs: number): Promise<string[]> =>
    new Promise((resolve) => {
      const id = nextId++;
      pending.set(id, { resolve, timer: timers.set(() => settle(id, []), waitMs) });
      link.send({ ...message, id });
    });
  return {
    canListen: () => listen,
    canSpeak: () => speak,
    canSpeakIn: (lang) => speak && langs.includes(language(lang)),
    async say(text, lang = DEFAULT_LANG) {
      if (!speak) return;
      await request(
        { t: 'say', text, lang, volume: voiceSettings.volume },
        4000 + text.length * 120,
      );
    },
    listen(options = {}) {
      if (!listen) return Promise.resolve([]);
      const ms = options.ms ?? DEFAULT_LISTEN_MS;
      trouble = null;
      return request({ t: 'listen', lang: options.lang ?? DEFAULT_LANG, ms }, ms + GRACE_MS);
    },
    trouble: () => trouble,
    cancel() {
      link.send({ t: 'hush' });
      for (const id of [...pending.keys()]) settle(id, []);
    },
  };
}

interface RecognitionResultLike {
  readonly length: number;
  [index: number]: { readonly length: number; [index: number]: { readonly transcript: string } };
}
interface RecognitionLike {
  lang: string;
  maxAlternatives: number;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: RecognitionResultLike }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e?: { readonly error?: string }) => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

/** The browser's Web Speech API, where it exists. */
export function createWebVoice(win: Window & typeof globalThis = window): Voice {
  const w = win as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  const synth = 'speechSynthesis' in win ? win.speechSynthesis : null;
  let active: RecognitionLike | null = null;
  let done: (() => void) | null = null;
  let trouble: VoiceTrouble | null = null;
  return {
    canListen: () => !!Recognition && win.isSecureContext !== false,
    canSpeak: () => !!synth,
    canSpeakIn(lang) {
      if (!synth) return false;
      const voices = synth.getVoices();
      // The list may still be loading; English is there wherever speech is.
      return language(lang) === 'en' || voices.some((v) => language(v.lang) === language(lang));
    },
    say(text, lang = DEFAULT_LANG) {
      if (!synth) return Promise.resolve();
      return new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.volume = voiceSettings.volume;
        const timer = setTimeout(resolve, 4000 + text.length * 120);
        u.onend = u.onerror = () => {
          clearTimeout(timer);
          resolve();
        };
        synth.cancel();
        synth.speak(u);
      });
    },
    listen(options = {}) {
      trouble = null;
      if (!Recognition) return Promise.resolve([]);
      return new Promise((resolve) => {
        let texts: string[] = [];
        let r: RecognitionLike;
        try {
          r = new Recognition();
        } catch {
          resolve([]);
          return;
        }
        active = r;
        r.lang = options.lang ?? DEFAULT_LANG;
        r.maxAlternatives = 5;
        r.interimResults = false;
        r.continuous = false;
        const timer = setTimeout(() => r.abort(), options.ms ?? DEFAULT_LISTEN_MS);
        const finish = () => {
          clearTimeout(timer);
          if (active === r) active = null;
          done = null;
          resolve(texts);
        };
        done = finish;
        r.onresult = (e) => {
          const first = e.results[0];
          if (!first) return;
          texts = Array.from({ length: first.length }, (_, i) => first[i]!.transcript);
        };
        // onend follows; silence and our own stop are no trouble.
        r.onerror = (e) => {
          const code = e?.error;
          if (code && code !== 'no-speech' && code !== 'aborted')
            trouble = code === 'service-not-allowed' ? 'denied' : troubleOf(code);
        };
        r.onend = finish;
        try {
          r.start();
        } catch {
          finish();
        }
      });
    },
    trouble: () => trouble,
    cancel() {
      synth?.cancel();
      active?.abort();
      done?.();
    },
  };
}

const silent: Voice = {
  canListen: () => false,
  canSpeak: () => false,
  canSpeakIn: () => false,
  say: () => Promise.resolve(),
  listen: () => Promise.resolve([]),
  trouble: () => null,
  cancel: () => undefined,
};

/**
 * In a hall or a studio nobody's voice is listened to: what is said goes to the speech service of the
 * device, which may send it to its maker, and a visitor was never asked. Names come from the desk.
 */
export const quietInHalls = (voice: Voice, hall: () => boolean): Voice => ({
  ...voice,
  canListen: () => !hall() && voice.canListen(),
  listen: (options) => (hall() ? Promise.resolve([]) : voice.listen(options)),
});

let shared: Voice | null = null;
/** The app's voice inside the Android app, otherwise the browser's, otherwise a silent one. */
export function getVoice(): Voice {
  if (shared) return shared;
  if (typeof window === 'undefined') return silent;
  const link = getNativeLink();
  const own = link ? createNativeVoice(link) : createWebVoice(window);
  shared = quietInHalls(own, () => exhibition.on);
  return shared;
}
