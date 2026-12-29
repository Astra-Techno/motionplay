/**
 * What a game needs to be a small studio: free dancing with no round running, somebody's own song,
 * the camera's picture behind the figures, and a clip of it all. The kit does the work and keeps the
 * promises: nothing is recorded before `record`, nothing leaves the device, and everything is thrown
 * away when the game closes.
 */
import type { Scene } from '@babylonjs/core/scene';
import { stopClips } from '../voice/clip';
import { createBackdrop, type Backdrop, type CameraPicture } from './backdrop';
import type { Beat } from './beat';
import { chooseFormat, chooseSize, type ClipFormat, type ClipSize } from './clip';
import { createClipRecorder, type Clip, type ClipRecorder, type PaintBrand } from './recorder';
import { saveClip, type Saved } from './save';
import { readSong, type OwnSong, type SongResult } from './song';

/** Where a clip should differ from the usual one. */
export interface RecordOptions {
  /** Instead of the size that suits this device right now. */
  readonly size?: ClipSize;
  /** Instead of the first format that this browser can write. */
  readonly format?: ClipFormat;
  /** Instead of the usual name in the corner. */
  readonly brand?: PaintBrand;
}

export interface Studio {
  /** This browser can write a video. */
  readonly canRecord: boolean;
  /** There is a camera picture to dance in (a TV gets only the movements from its phone). */
  readonly hasCamera: boolean;
  /** Between rounds only: the start gesture and Enter do nothing, and the music plays in full. */
  open(): void;
  /** Back to the game; a clip being recorded is thrown away. */
  close(): void;
  /** The camera's picture behind the figures. */
  showCamera(on: boolean): void;
  /** Reads a song from a file on this device: MP3 and the like, or the sound of an MP4 video. */
  useSong(file: File): Promise<SongResult>;
  dropSong(): void;
  readonly song: OwnSong | null;
  /** The own song from its beginning. */
  playSong(): void;
  stopSong(): void;
  /** Beats since the own song began; null while it doesn't play. */
  readonly songBeat: number | null;
  /** Starts a clip of what the screen shows and the game sounds like. Ask before you call it. */
  record(label: string, options?: RecordOptions): boolean;
  readonly recorded: number;
  /** Ends the clip. */
  finish(): Promise<Clip | null>;
  /** Throws the clip away. */
  cancel(): void;
  /** A clip or a picture, into the gallery of this device or its downloads. */
  save(clip: Clip): Promise<Saved>;
}

export interface StudioHost {
  readonly scene: Scene;
  readonly canvas: HTMLCanvasElement;
  readonly sounds: {
    decode(data: ArrayBuffer): Promise<AudioBuffer>;
    playSong(buffer: AudioBuffer | null): void;
    /** Seconds into the song; null while none plays. */
    readonly songTime: number | null;
    tap(): MediaStream | null;
    setFull(on: boolean): void;
  };
  /** A camera whose picture this page can have. */
  hasCamera(): boolean;
  /** Asks the camera for pictures, or lets it stop. */
  wantPictures(on: boolean): void;
  picture(): CameraPicture | null;
  speed(): { readonly fps: number; readonly trackingHz: number };
  /** The start gesture means nothing while this is on. */
  holdStart(on: boolean): void;
}

/** Beats since the song began, by its own beat where one was found. */
export const beatsAt = (seconds: number, beat: Beat | null): number =>
  beat ? Math.max(0, ((seconds - beat.offset) * beat.bpm) / 60) : (seconds * 110) / 60;

export function createStudio(host: StudioHost): Studio & { dispose(): void } {
  let song: OwnSong | null = null;
  let backdrop: Backdrop | null = null;
  let recorder: ClipRecorder | null = null;
  let opened = false;
  let disposed = false;
  const format = chooseFormat();

  const seen = host.scene.onBeforeRenderObservable.add(() => backdrop?.show(host.picture()));
  const drawn = host.scene.onAfterRenderObservable.add(() => recorder?.drawn());

  const studio: Studio & { dispose(): void } = {
    canRecord: format !== null && typeof HTMLCanvasElement.prototype.captureStream === 'function',
    get hasCamera() {
      return host.hasCamera();
    },
    open() {
      if (opened) return;
      opened = true;
      host.holdStart(true);
      host.sounds.setFull(true);
    },
    close() {
      if (!opened) return;
      opened = false;
      studio.cancel();
      studio.stopSong();
      studio.showCamera(false);
      host.sounds.setFull(false);
      host.holdStart(false);
    },
    showCamera(on) {
      if (on === (backdrop !== null)) return;
      host.wantPictures(on);
      backdrop?.dispose();
      backdrop = on ? createBackdrop(host.scene, host.canvas) : null;
    },
    async useSong(file) {
      const result = await readSong(file, (data) => host.sounds.decode(data));
      if (result.ok && !disposed) {
        studio.stopSong();
        song = result.song;
      }
      return result;
    },
    dropSong() {
      studio.stopSong();
      song = null;
    },
    get song() {
      return song;
    },
    playSong() {
      host.sounds.playSong(song?.buffer ?? null);
    },
    stopSong() {
      host.sounds.playSong(null);
    },
    get songBeat() {
      const at = host.sounds.songTime;
      return at === null || !song ? null : beatsAt(at, song.beat);
    },
    record(label, options = {}) {
      if (!studio.canRecord || !format || recorder || disposed) return false;
      // A voice from the page itself is not in the game's own sound; don't let half of one stand.
      stopClips();
      const { canvas } = host;
      try {
        recorder = createClipRecorder({
          picture: canvas,
          sound: host.sounds.tap(),
          format: options.format ?? format,
          size:
            options.size ??
            chooseSize({ width: canvas.width, height: canvas.height }, host.speed()),
          label,
          brand: options.brand,
        });
        recorder.start();
        return true;
      } catch (err) {
        console.warn('[studio] recording did not start', err);
        recorder?.cancel();
        recorder = null;
        return false;
      }
    },
    get recorded() {
      return recorder?.seconds ?? 0;
    },
    async finish() {
      const r = recorder;
      recorder = null;
      return (await r?.stop()) ?? null;
    },
    cancel() {
      recorder?.cancel();
      recorder = null;
    },
    save: saveClip,
    dispose() {
      studio.close();
      disposed = true;
      song = null;
      host.scene.onBeforeRenderObservable.remove(seen);
      host.scene.onAfterRenderObservable.remove(drawn);
    },
  };
  return studio;
}
