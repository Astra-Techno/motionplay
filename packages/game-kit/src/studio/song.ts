/** Somebody's own song: read from a file on this device, kept in memory only, never sent. */
import { findBeat, type Beat } from './beat';

/** A film's sound track is longer than anybody dances; larger files would fill a phone's memory. */
export const MOST_BYTES = 80 * 1024 * 1024;
export const MOST_SECONDS = 12 * 60;

export interface OwnSong {
  readonly name: string;
  readonly buffer: AudioBuffer;
  readonly beat: Beat | null;
}
export type SongProblem = 'too_big' | 'too_long' | 'no_sound';
export type SongResult =
  | { readonly ok: true; readonly song: OwnSong }
  | { readonly ok: false; readonly problem: SongProblem };

/** The file's name without its ending, short enough for a button. */
export function songName(file: string): string {
  const name = file
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[_]+/g, ' ')
    .trim();
  return name.length > 28 ? name.slice(0, 27).trimEnd() + '…' : name || 'My song';
}

/**
 * Reads an MP3 or another sound file, or the sound of a video (MP4), as far as this browser can.
 * `decode` is the browser's own `decodeAudioData`.
 */
export async function readSong(
  file: { readonly name: string; readonly size: number; arrayBuffer(): Promise<ArrayBuffer> },
  decode: (data: ArrayBuffer) => Promise<AudioBuffer>,
): Promise<SongResult> {
  if (file.size > MOST_BYTES) return { ok: false, problem: 'too_big' };
  let buffer: AudioBuffer;
  try {
    buffer = await decode(await file.arrayBuffer());
  } catch {
    return { ok: false, problem: 'no_sound' };
  }
  if (!(buffer.duration > 1)) return { ok: false, problem: 'no_sound' };
  if (buffer.duration > MOST_SECONDS) return { ok: false, problem: 'too_long' };
  const beat = findBeat(buffer.getChannelData(0), buffer.sampleRate);
  return { ok: true, song: { name: songName(file.name), buffer, beat } };
}
