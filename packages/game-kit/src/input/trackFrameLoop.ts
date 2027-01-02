/**
 * Reads decoded frames straight from a video track (MediaStreamTrackProcessor, Chromium).
 *
 * The <video> element path depends on the browser treating the element as visible: Chromium slows a
 * video it considers hidden to about one frame per 250 ms. Owner test 4 (2026-12-15) showed 16
 * decoded frames/s but only 4-5 reaching the tracker. Browsers without the API keep the element path.
 */
export interface DirectFrame {
  readonly image: VideoFrame;
  readonly width: number;
  readonly height: number;
}

interface TrackProcessor {
  readonly readable: ReadableStream<VideoFrame>;
}
type TrackProcessorCtor = new (init: {
  track: MediaStreamTrack;
  maxBufferSize?: number;
}) => TrackProcessor;

function processorCtor(): TrackProcessorCtor | null {
  const c = (globalThis as { MediaStreamTrackProcessor?: unknown }).MediaStreamTrackProcessor;
  return typeof c === 'function' ? (c as TrackProcessorCtor) : null;
}

/** After this long without a picture there is none on its way any more. */
const LAST_READ_MS = 1000;

export class TrackFrameLoop {
  private stopped = false;
  private reader: ReadableStreamDefaultReader<VideoFrame> | null = null;
  private lastRead: ReturnType<typeof setTimeout> | null = null;
  /** The same camera once more: whoever stops the other one does not tear the last picture off. */
  private own: MediaStreamTrack | null = null;

  /** `onFrame` borrows the frame for the duration of the call; it is closed right after. */
  constructor(
    private readonly track: MediaStreamTrack,
    private readonly onFrame: (frame: DirectFrame) => void,
  ) {}

  /** False when the browser cannot read tracks directly (use the video element instead). */
  start(): boolean {
    const Ctor = processorCtor();
    if (!Ctor) return false;
    try {
      this.own = this.track.clone();
      this.reader = new Ctor({ track: this.own, maxBufferSize: 1 }).readable.getReader();
    } catch {
      this.own?.stop();
      return false;
    }
    void this.pump(this.reader);
    return true;
  }

  private async pump(reader: ReadableStreamDefaultReader<VideoFrame>): Promise<void> {
    try {
      while (!this.stopped) {
        const { done, value } = await reader.read();
        if (done || !value) return;
        try {
          // A frame that still needs rotating is left to the element path, which applies it.
          const rotation = (value as { rotation?: number }).rotation ?? 0;
          if (!this.stopped && rotation === 0) {
            this.onFrame({ image: value, width: value.displayWidth, height: value.displayHeight });
          }
        } finally {
          value.close();
        }
      }
    } catch {
      // Track ended, or a listener failed: the element path takes over.
    } finally {
      // Nothing is being read now, so no picture gets lost in it.
      this.letGo(reader);
    }
  }

  private letGo(reader: ReadableStreamDefaultReader<VideoFrame>): void {
    if (this.lastRead !== null) clearTimeout(this.lastRead);
    this.lastRead = null;
    if (this.reader !== reader) return;
    this.reader = null;
    void reader.cancel().catch(() => undefined);
    this.own?.stop(); // the camera's light goes out with the last one that uses it
    this.own = null;
  }

  /**
   * No picture is handed on any more. The browser is still bringing one to the read that waits:
   * cancelling now would lose it unclosed, and the camera's memory with it ("A VideoFrame was
   * garbage collected without being closed"), and so does stopping the track on a busy computer.
   * So the loop takes that last one from a track of its own, closes it and lets the camera go.
   */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    const { reader } = this;
    if (reader) this.lastRead = setTimeout(() => this.letGo(reader), LAST_READ_MS);
  }
}
