/** Plays one recording to its end (or until `stop`), as loud as the voice setting says. */
import { envelopeOf } from './mouth';
import { voiceSettings } from './settings';

export interface PlayingClip {
  readonly done: Promise<void>;
  stop(): void;
}

const playing = new Set<() => void>();
/** Stops every recording: the sound was switched off, or the page left the screen. */
export function stopClips(): void {
  for (const stop of [...playing]) stop();
}

export function playClip(url: string): PlayingClip {
  const audio = new Audio(url);
  audio.volume = voiceSettings.volume;
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
    audio.onended = audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
  const stop = (): void => {
    audio.pause();
    finish();
  };
  playing.add(stop);
  void done.then(() => playing.delete(stop));
  return { done, stop };
}

const read = new Map<string, Promise<Float32Array | null>>();
/** The loudness of a recording, for the mouth; null where the browser can't read it. */
export function clipEnvelope(url: string): Promise<Float32Array | null> {
  let e = read.get(url);
  if (!e) {
    e = (async () => {
      try {
        const data = await (await fetch(url)).arrayBuffer();
        const buffer = await new OfflineAudioContext(1, 1, 22_050).decodeAudioData(data);
        return envelopeOf(buffer.getChannelData(0), buffer.sampleRate);
      } catch {
        return null;
      }
    })();
    read.set(url, e);
  }
  return e;
}
