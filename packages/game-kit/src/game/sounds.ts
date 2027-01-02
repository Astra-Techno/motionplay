/**
 * Music and sound effects, mixed in the browser. Music is full while playing and muffled between
 * rounds. Silent until the browser allows audio (after the first click or key), and never a reason
 * for a game to fail: a missing file or audio device only means no sound.
 */
import { watch } from 'vue';
import type { SessionPhase } from '@mp/motion-core';
import { createBand, type Band } from './band';
import type { PlayOptions, SoundFile, SoundName } from './types';
import { readStored, writeStored } from '../store/storage';
import { studio } from '../venue/store';
import { speakingNow } from '../voice/speaking';
import { earsOpen } from '../voice/ears';
import { loudness } from './loudness';
import smashUrl from '../../assets/sounds/smash.ogg?url';
import winUrl from '../../assets/sounds/win.ogg?url';
import { SYNTH_NAMES, synthBuffer } from './synth';

/**
 * The two sampled built-ins. The other five (tick, go, good, warn, hit) are
 * synthesised in code (synth.ts): no files, ready before any fetch finishes.
 */
const BUILT_IN: Readonly<Partial<Record<SoundName, string>>> = {
  smash: smashUrl,
  win: winUrl,
};

const MUTE_KEY = 'motionplay.muted.v1';
/** Room for several sounds at the same moment. */
const MASTER_LEVEL = 0.8;
/** A studio sets how loud its games are at the desk. */
const level = (): number =>
  MASTER_LEVEL * (studio.on ? studio.musicVolume : loudness.value) * (earsOpen.value ? 0.12 : 1);
const SOUND_LEVEL = 0.9;
/** Below the effects, so the calls are always heard. */
const MUSIC_LEVEL = 0.42;
/** Music per phase: loudness and the highest tone that still comes through, in Hz. */
const MIX: Readonly<Record<SessionPhase, readonly [level: number, tone: number]>> = {
  ready: [0.55, 1200],
  countdown: [0.8, 6000],
  playing: [1, 20_000],
  paused: [0.3, 500],
  finished: [0.55, 1800],
};
/** Somebody's own song is mastered already: louder than our single instruments. */
const SONG_LEVEL = 0.62;
/** The music steps back this far while somebody speaks. */
const UNDER_VOICE = 0.34;
const MAX_AT_ONCE = 16;

export interface Sounds {
  /** Adds sounds (name to file URL, or to WAV bytes) to the built-in ones; the same name replaces. */
  load(files: Readonly<Record<string, SoundFile>>): Promise<void>;
  play(name: string, options?: PlayOptions): void;
  /** The game's own music slider, 0..1: all music, a chosen song too. */
  setMusicVolume(volume: number): void;
  /** Loops this file from now on. */
  setMusic(url: string): Promise<void>;
  /** Music played beat by beat from the loaded sounds; mixed like other music. */
  readonly band: Band;
  setPhase(phase: SessionPhase): void;
  readonly muted: boolean;
  setMuted(muted: boolean): void;
  /** Reads a sound file somebody chose. */
  decode(data: ArrayBuffer): Promise<AudioBuffer>;
  /** Plays a whole song from its beginning, again and again; null stops it. */
  playSong(buffer: AudioBuffer | null): void;
  /** Seconds into that song; null while none plays. */
  readonly songTime: number | null;
  /** Everything the game sounds like, for a recording on this device. */
  tap(): MediaStream | null;
  /** Music in full also between rounds. */
  setFull(on: boolean): void;
  /** Everything stands still, in the middle of a note, until it is released. */
  setHeld(held: boolean): void;
  dispose(): void;
}

export const readMuted = (): boolean => readStored(MUTE_KEY) === 1;
export const saveMuted = (muted: boolean): void => void writeStored(MUTE_KEY, muted ? 1 : 0);

export function createSounds(): Sounds {
  let muted = readMuted();
  let disposed = false;
  let phase: SessionPhase = 'ready';
  let playing = 0;
  let held = false;
  let music: AudioBufferSourceNode | null = null;
  const buffers = new Map<string, AudioBuffer>();

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
  } catch {
    // No audio device: the game goes on without sound.
  }
  let full = false;
  let musicVolume = 1;
  let song: { source: AudioBufferSourceNode; gain: GainNode; from: number; long: number } | null =
    null;
  let tapped: MediaStreamAudioDestinationNode | null = null;
  let last: AudioNode | null = null;
  const master = ctx?.createGain();
  const musicGain = ctx?.createGain();
  const musicTone = ctx?.createBiquadFilter();
  if (ctx && master && musicGain && musicTone) {
    // Keeps many sounds at once from crackling.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    master.gain.value = muted ? 0 : level();
    musicGain.gain.value = 0;
    musicTone.type = 'lowpass';
    musicTone.frequency.value = MIX.ready[1];
    musicTone.connect(musicGain).connect(master).connect(limiter).connect(ctx.destination);
    last = limiter;
  }

  const wake = (): void => {
    if (ctx?.state === 'suspended' && !document.hidden && !held)
      void ctx.resume().catch(() => undefined);
  };
  const onVisibility = (): void => {
    if (document.hidden) void ctx?.suspend().catch(() => undefined);
    else wake();
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', onVisibility);
  wake();

  async function read(file: SoundFile): Promise<AudioBuffer | null> {
    if (!ctx) return null;
    try {
      // Bytes are decoded straight away. A `blob:` address would need a fetch, which the server's
      // content security policy refuses. A copy, because decoding takes the buffer away.
      if (typeof file !== 'string') return await ctx.decodeAudioData(file.slice().buffer);
      const answer = await fetch(file);
      if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
      return await ctx.decodeAudioData(await answer.arrayBuffer());
    } catch (err) {
      if (!disposed)
        console.warn('[sounds] could not load', typeof file === 'string' ? file : 'bytes', err);
      return null;
    }
  }

  async function load(files: Readonly<Record<string, SoundFile>>): Promise<void> {
    await Promise.all(
      Object.entries(files).map(async ([name, file]) => {
        const buffer = await read(file);
        if (buffer) buffers.set(name, buffer);
      }),
    );
  }

  function mix(seconds: number): void {
    if (!ctx || !musicGain || !musicTone) return;
    const [level, tone] = MIX[full ? 'playing' : phase];
    song?.gain.gain.setTargetAtTime(
      SONG_LEVEL * musicVolume * (speakingNow.value?.heard ? UNDER_VOICE : 1),
      ctx.currentTime,
      seconds,
    );
    const under = speakingNow.value?.heard ? UNDER_VOICE : 1;
    musicGain.gain.setTargetAtTime(
      level * MUSIC_LEVEL * musicVolume * under,
      ctx.currentTime,
      seconds,
    );
    musicTone.frequency.setTargetAtTime(tone, ctx.currentTime, seconds);
  }

  const unlevel = watch([loudness, earsOpen], () => {
    if (ctx && master && !muted) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
  });
  // Down quickly when a voice begins, back up gently after it.
  const unduck = watch(
    () => speakingNow.value?.heard === true,
    (speaks) => mix(speaks ? 0.06 : 0.35),
  );

  // ---- The band: notes are started ahead of time on the audio clock.
  let bandGain: GainNode | null = null;
  const band = createBand({
    now: () => (ctx?.state === 'running' ? ctx.currentTime : null),
    start(note) {
      const buffer = buffers.get(note.sound);
      if (!ctx || !musicTone || !buffer) return;
      if (!bandGain) {
        bandGain = ctx.createGain();
        bandGain.connect(musicTone);
        mix(0.05);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = note.rate;
      const gain = ctx.createGain();
      gain.gain.value = note.volume;
      const side = ctx.createStereoPanner();
      side.pan.value = Math.max(-1, Math.min(1, note.pan));
      source.connect(gain).connect(side).connect(bandGain);
      source.onended = () => side.disconnect();
      source.start(note.at);
    },
    cut(fadeSeconds = 0.12) {
      if (!ctx || !bandGain) return;
      const old = bandGain;
      bandGain = null;
      // Always a short fade, no click.
      const calm = Math.max(0.04, fadeSeconds / 3);
      old.gain.setTargetAtTime(0, ctx.currentTime, calm);
      setTimeout(() => old.disconnect(), 160 + calm * 6000);
    },
  });

  if (ctx) for (const name of SYNTH_NAMES) buffers.set(name, synthBuffer(ctx, name));
  void load(BUILT_IN);

  return {
    load,
    band,
    play(name, { volume = 1, rate = 1, pan = 0, delay = 0 } = {}): void {
      wake();
      const buffer = buffers.get(name);
      // Never queue sounds for later.
      if (!ctx || !master || !buffer || ctx.state !== 'running' || playing >= MAX_AT_ONCE) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const gain = ctx.createGain();
      gain.gain.value = volume * SOUND_LEVEL;
      const side = ctx.createStereoPanner();
      side.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(gain).connect(side).connect(master);
      playing++;
      source.onended = () => {
        playing--;
        side.disconnect();
      };
      source.start(delay > 0 ? ctx.currentTime + Math.min(0.5, delay) : 0);
    },
    setMusicVolume(volume): void {
      const next = Math.max(0, Math.min(1, volume));
      if (next === musicVolume) return;
      musicVolume = next;
      mix(0.25);
    },
    async setMusic(url): Promise<void> {
      const buffer = await read(url);
      if (!ctx || !musicTone || !buffer || disposed) return;
      music?.stop();
      music = ctx.createBufferSource();
      music.buffer = buffer;
      music.loop = true;
      music.connect(musicTone);
      music.start();
      mix(0.8);
    },
    setPhase(next): void {
      if (next === phase) return;
      phase = next;
      mix(0.25);
    },
    decode(data) {
      return ctx ? ctx.decodeAudioData(data) : Promise.reject(new Error('no audio'));
    },
    playSong(buffer): void {
      if (song) {
        const old = song;
        song = null;
        if (ctx) old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        setTimeout(() => {
          old.source.stop();
          old.gain.disconnect();
        }, 250);
      }
      if (!buffer || !ctx || !master || disposed) return;
      wake();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = SONG_LEVEL * musicVolume;
      source.connect(gain).connect(master);
      source.start();
      song = { source, gain, from: ctx.currentTime, long: buffer.duration };
    },
    get songTime() {
      return song && ctx ? (ctx.currentTime - song.from) % song.long : null;
    },
    tap() {
      if (!ctx || !last) return null;
      if (!tapped) {
        tapped = ctx.createMediaStreamDestination();
        last.connect(tapped);
      }
      return tapped.stream;
    },
    setFull(on): void {
      full = on;
      mix(0.25);
    },
    get muted() {
      return muted;
    },
    setMuted(next): void {
      muted = next;
      if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : level(), ctx.currentTime, 0.03);
      saveMuted(muted);
    },
    setHeld(next): void {
      held = next;
      if (held) void ctx?.suspend().catch(() => undefined);
      else wake();
    },
    dispose(): void {
      disposed = true;
      unduck();
      unlevel();
      band.dispose();
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      document.removeEventListener('visibilitychange', onVisibility);
      void ctx?.close().catch(() => undefined);
    },
  };
}
