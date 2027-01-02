/**
 * Reads art/land.bin, which scripts/skybound/land.py writes: the banks, trees and water in eight
 * pieces of 16 m, once in full and once with fewer faces for the distance. Pure: numbers in,
 * numbers out.
 */
/** Metres to where the fog hides everything. Nothing may vanish before it, on any device. */
export const fogEnd = 108;

export type LandKind = 'land' | 'wood' | 'leaves' | 'water' | 'falls';
export interface LandPart {
  readonly level: 'near' | 'far';
  readonly piece: number;
  readonly kind: LandKind;
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  readonly colors: Float32Array;
  readonly indices: Uint16Array;
}
export interface Land {
  /** Length of a piece in metres, and how many there are before it all repeats. */
  readonly span: number;
  readonly pieces: number;
  /** Height of the pools' surface. */
  readonly pool: number;
  readonly sides: { readonly left: readonly string[]; readonly right: readonly string[] };
  readonly parts: readonly LandPart[];
}

interface Head {
  span: number;
  pieces: number;
  pool: number;
  sides: { left: string[]; right: string[] };
  parts: {
    level: 'near' | 'far';
    piece: number;
    kind: LandKind;
    at: number;
    vertices: number;
    triangles: number;
  }[];
}

const padded = (bytes: number) => (bytes + 3) & ~3;

export function readLand(file: ArrayBuffer): Land {
  const size = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Head;
  const start = 4 + size;
  const parts = head.parts.map((p) => {
    const n = p.vertices;
    let at = start + p.at;
    const place = new Int16Array(file, at, n * 3);
    at += padded(n * 6);
    const map = new Int16Array(file, at, n * 2);
    at += padded(n * 4);
    const paint = new Uint8Array(file, at, n * 4);
    at += padded(n * 4);
    const indices = new Uint16Array(file, at, p.triangles * 3);
    const uvUnit = p.kind === 'leaves' ? 16384 : 1024;
    return {
      level: p.level,
      piece: p.piece,
      kind: p.kind,
      positions: Float32Array.from(place, (v) => v / 512),
      uvs: Float32Array.from(map, (v) => v / uvUnit),
      colors: Float32Array.from(paint, (v) => v / 255),
      indices,
    };
  });
  return { span: head.span, pieces: head.pieces, pool: head.pool, sides: head.sides, parts };
}
