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

export class TrackFrameLoop {
  private stopped = false;
  private reader: ReadableStreamDefaultReader<VideoFrame> | null = null;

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
      this.reader = new Ctor({ track: this.track, maxBufferSize: 1 }).readable.getReader();
    } catch {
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
      // Track ended or reader cancelled: the element path takes over.
    }
  }

  stop(): void {
    this.stopped = true;
    void this.reader?.cancel().catch(() => undefined);
    this.reader = null;
  }
}
