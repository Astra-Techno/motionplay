/**
 * Strokes as a small file, to be kept on the device. Places are rounded to 1/2048 unit (a sixteenth
 * of a pixel on a full HD screen) and written as steps from point to point, so a stroke takes about
 * a third of what it takes in memory. Every stroke has a checksum of its own: damage costs that
 * stroke and never the whole artwork. Pure.
 */
import { symmetryKinds } from '../core/symmetry';
import {
  POINT_FLOATS,
  type ArtworkStroke,
  type BackgroundId,
  type PaintMode,
  type StrokeStyle,
} from '../core/types';

export interface KeptArtwork {
  readonly mode: PaintMode;
  readonly background: BackgroundId;
  /** Half of what was seen while it was painted, in units. */
  readonly extent: { readonly x: number; readonly y: number };
  readonly strokes: readonly ArtworkStroke[];
  /** Something is missing: early strokes that were only in the picture, or damaged ones. */
  readonly truncated: boolean;
}

const MAGIC = 0x31415750; // "PWA1"
const VERSION = 1;
const PLACE = 2048;
const WIDTH = 256;
/** More than any device keeps: a larger number is damage. */
const MOST_STROKES = 200_000;
const MOST_IN_STROKE = 10_000;
const FARTHEST = 100;

const modes: readonly PaintMode[] = ['free', 'living', 'galaxy', 'symmetry', 'celebration'];
const backgrounds: readonly BackgroundId[] = [
  'black',
  'blue',
  'studio',
  'space',
  'nature',
  'water',
  'festival',
  'event',
];
const hands: readonly StrokeStyle['hand'][] = ['left', 'right', 'pointer'];

function checksum(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i]!, 0x01000193);
  return h >>> 0;
}

class Writer {
  private data = new Uint8Array(4096);
  private view = new DataView(this.data.buffer);
  at = 0;
  private room(n: number): void {
    if (this.at + n <= this.data.length) return;
    const next = new Uint8Array(Math.max(this.data.length * 2, this.at + n));
    next.set(this.data);
    this.data = next;
    this.view = new DataView(next.buffer);
  }
  byte(v: number): void {
    this.room(1);
    this.data[this.at++] = v;
  }
  long(v: number): void {
    this.room(4);
    this.view.setUint32(this.at, v, true);
    this.at += 4;
  }
  float(v: number): void {
    this.room(4);
    this.view.setFloat32(this.at, v, true);
    this.at += 4;
  }
  double(v: number): void {
    this.room(8);
    this.view.setFloat64(this.at, v, true);
    this.at += 8;
  }
  /** Whole numbers from 0; small ones take one byte. */
  whole(v: number): void {
    this.room(8);
    let n = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.round(v) || 0));
    while (n > 127) {
      this.data[this.at++] = (n % 128) | 128;
      n = Math.floor(n / 128);
    }
    this.data[this.at++] = n;
  }
  /** Whole numbers either side of 0. */
  step(v: number): void {
    this.whole(v < 0 ? -v * 2 - 1 : v * 2);
  }
  bytes(b: Uint8Array): void {
    this.room(b.length);
    this.data.set(b, this.at);
    this.at += b.length;
  }
  done(): Uint8Array<ArrayBuffer> {
    return this.data.slice(0, this.at);
  }
}

class Reader {
  private readonly view: DataView;
  at = 0;
  constructor(readonly data: Uint8Array) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }
  get left(): number {
    return this.data.length - this.at;
  }
  byte(): number {
    if (!this.left) throw new RangeError('end');
    return this.data[this.at++]!;
  }
  long(): number {
    const v = this.view.getUint32(this.at, true);
    this.at += 4;
    return v;
  }
  float(): number {
    const v = this.view.getFloat32(this.at, true);
    this.at += 4;
    return v;
  }
  double(): number {
    const v = this.view.getFloat64(this.at, true);
    this.at += 8;
    return v;
  }
  whole(): number {
    let v = 0;
    for (let k = 1; k < 2 ** 53; k *= 128) {
      const b = this.byte();
      v += (b & 127) * k;
      if (b < 128) return v;
    }
    throw new RangeError('number');
  }
  step(): number {
    const v = this.whole();
    return v % 2 ? -(v + 1) / 2 : v / 2;
  }
  part(n: number): Uint8Array {
    if (n > this.left) throw new RangeError('end');
    this.at += n;
    return this.data.subarray(this.at - n, this.at);
  }
}

interface Head {
  readonly mode: string;
  readonly background: string;
  readonly extent: readonly [number, number];
  readonly truncated: boolean;
  readonly count: number;
  /** Brushes and the like by name: the file outlives the order of our lists. */
  readonly words: readonly string[];
}

function writeStroke(s: ArtworkStroke, word: (text: string) => number): Uint8Array {
  const w = new Writer();
  w.whole(word(s.brush));
  w.whole(word(s.palette));
  w.whole(word(s.symmetry));
  w.byte(
    hands.indexOf(s.hand) |
      (s.effects ? 4 : 0) |
      (s.erase ? 8 : 0) |
      (s.seams[0] ? 16 : 0) |
      (s.seams[1] ? 32 : 0),
  );
  w.float(s.width);
  w.float(s.from);
  w.double(s.seed);
  w.whole(s.group);
  const n = Math.floor(s.points.length / POINT_FLOATS);
  w.whole(n);
  const scale = [PLACE, PLACE, PLACE, WIDTH, 1];
  const last = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < POINT_FLOATS; k++) {
      const v = Math.round((s.points[i * POINT_FLOATS + k] || 0) * scale[k]!);
      w.step(v - last[k]!);
      last[k] = v;
    }
  return w.done();
}

export function writeArtwork(art: KeptArtwork): Uint8Array<ArrayBuffer> {
  const words: string[] = [];
  const word = (text: string): number => {
    const at = words.indexOf(text);
    return at < 0 ? words.push(text) - 1 : at;
  };
  const strokes = art.strokes.map((s) => writeStroke(s, word));
  const head: Head = {
    mode: art.mode,
    background: art.background,
    extent: [art.extent.x, art.extent.y],
    truncated: art.truncated,
    count: strokes.length,
    words,
  };
  const text = new TextEncoder().encode(JSON.stringify(head));
  const out = new Writer();
  out.long(MAGIC);
  out.byte(VERSION);
  for (const part of [text, ...strokes]) {
    out.long(part.length);
    out.long(checksum(part));
    out.bytes(part);
  }
  return out.done();
}

/** The next part, or null when it is damaged; throws at the end of the file. */
function nextPart(file: Reader): Uint8Array | null {
  const length = file.long();
  const sum = file.long();
  const part = file.part(length);
  return checksum(part) === sum ? part : null;
}

function readStroke(part: Uint8Array, id: number, words: readonly string[]): ArtworkStroke | null {
  const r = new Reader(part);
  const [brush, palette, symmetry] = [words[r.whole()], words[r.whole()], words[r.whole()]];
  const flags = r.byte();
  const [width, from] = [r.float(), r.float()];
  const [seed, group, n] = [r.double(), r.whole(), r.whole()];
  if (n < 2 || n > MOST_IN_STROKE || !(width > 0 && width < 20) || !(from >= 0)) return null;
  if (!Number.isFinite(seed)) return null;
  const points = new Float32Array(n * POINT_FLOATS);
  const scale = [PLACE, PLACE, PLACE, WIDTH, 1];
  const last = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < POINT_FLOATS; k++) {
      last[k]! += r.step();
      points[i * POINT_FLOATS + k] = last[k]! / scale[k]!;
    }
    if (Math.abs(last[0]!) > FARTHEST * PLACE || Math.abs(last[1]!) > FARTHEST * PLACE) return null;
  }
  return {
    // Names of a later version are painted with the first brush and palette (see brushOf).
    brush: (brush ?? 'neon') as StrokeStyle['brush'],
    palette: (palette ?? 'auto') as StrokeStyle['palette'],
    symmetry: symmetryKinds.find((s) => s === symmetry) ?? 'none',
    hand: hands[flags & 3] ?? 'pointer',
    effects: (flags & 4) > 0,
    erase: (flags & 8) > 0,
    seams: [(flags & 16) > 0, (flags & 32) > 0],
    width,
    from,
    seed,
    group,
    id,
    points,
  };
}

/** Whatever is stored, only something that can be painted comes out; null when nothing is left. */
export function readArtwork(data: ArrayBuffer | Uint8Array): KeptArtwork | null {
  const file = new Reader(data instanceof Uint8Array ? data : new Uint8Array(data));
  let head: Head;
  try {
    if (file.long() !== MAGIC || file.byte() > VERSION) return null;
    const part = nextPart(file);
    if (!part) return null;
    head = JSON.parse(new TextDecoder().decode(part)) as Head;
    if (!Array.isArray(head.words) || !(head.count <= MOST_STROKES)) return null;
  } catch {
    return null;
  }
  const strokes: ArtworkStroke[] = [];
  let lost = 0;
  try {
    for (let i = 0; i < head.count; i++) {
      const part = nextPart(file);
      let stroke: ArtworkStroke | null = null;
      try {
        stroke = part && readStroke(part, i + 1, head.words);
      } catch {
        /* damaged inside */
      }
      if (stroke) strokes.push(stroke);
      else lost++;
    }
  } catch {
    lost++; // the file ends too early
  }
  const [x, y] = Array.isArray(head.extent) ? head.extent : [8, 4.5];
  const half = (v: number, other: number): number => (v > 0.5 && v < FARTHEST ? v : other);
  return {
    mode: modes.find((m) => m === head.mode) ?? 'free',
    background: backgrounds.find((b) => b === head.background) ?? 'black',
    extent: { x: half(x, 8), y: half(y, 4.5) },
    strokes,
    truncated: head.truncated === true || lost > 0,
  };
}
