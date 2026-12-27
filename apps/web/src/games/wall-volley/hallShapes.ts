/**
 * Reads art/hall/hall.bin, which scripts/wall_volley/hall_pack.py writes: the shapes of the hall with
 * their place in the picture and their light in the corner colours. Pure: numbers in, numbers out.
 */
export interface HallPart {
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  readonly colors: Float32Array;
  readonly indices: Uint16Array;
}
export type HallShapes = Readonly<Record<string, HallPart | undefined>>;

interface Head {
  unit: number;
  parts: { name: string; at: number; vertices: number; indices: number }[];
}
const padded = (bytes: number) => (bytes + 3) & ~3;

export function readHall(file: ArrayBuffer): HallShapes {
  const size = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Head;
  const out: Record<string, HallPart> = {};
  for (const p of head.parts) {
    const n = p.vertices;
    let at = 4 + size + p.at;
    const place = new Int16Array(file, at, n * 3);
    at += padded(n * 6);
    const map = new Uint16Array(file, at, n * 2);
    at += padded(n * 4);
    const paint = new Uint8Array(file, at, n * 4);
    at += n * 4;
    out[p.name] = {
      positions: Float32Array.from(place, (v) => v / head.unit),
      uvs: Float32Array.from(map, (v) => v / 65535),
      colors: Float32Array.from(paint, (v) => v / 255),
      indices: new Uint16Array(file.slice(at, at + p.indices * 2)),
    };
  }
  return out;
}
