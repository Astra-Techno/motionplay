/**
 * The twin's sculpted body (scripts/dance_twin.mjs): soft meshes that bend with one skeleton,
 * packed small. Pure parsing: no Babylon, no network.
 */
export type Vec = readonly [x: number, y: number, z: number];

/** One paint pot each, so an outfit changes colour without touching the meshes. */
export const MATERIALS = [
  'skin',
  'hair',
  'jumper',
  'trim',
  'joggers',
  'shoes',
  'phones',
  'face',
] as const;
export type MaterialName = (typeof MATERIALS)[number];

export interface ModelBone {
  readonly name: string;
  readonly parent: string | null;
  /** Its place in the rest pose (metres, origin at the soles). */
  readonly at: Vec;
}
export interface ModelPart {
  readonly name: string;
  readonly material: MaterialName;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Soft shading baked in: 1 is the material's own colour, up to 2. */
  readonly colors: Float32Array;
  readonly uvs: Float32Array | null;
  /** Four bones for every point, and how much each one moves it. */
  readonly bones: Float32Array;
  readonly weights: Float32Array;
  readonly indices: Uint16Array;
}
export interface TwinModel {
  readonly bones: readonly ModelBone[];
  readonly parts: readonly ModelPart[];
}

interface Header {
  version: number;
  scale: number;
  bones: ModelBone[];
  entries: { part: string; mat: string; verts: number; indices: number; uv: boolean }[];
}

const pad4 = (n: number) => (n + 3) & ~3;

export function parseTwin(buffer: ArrayBuffer): TwinModel {
  const headerLength = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
  ) as Header;
  if (header.version !== 1 || !(header.scale > 0)) throw new Error('unknown twin model');
  header.bones.forEach((b, i) => {
    if (b.parent !== null && !header.bones.slice(0, i).some((o) => o.name === b.parent))
      throw new Error('twin bone ' + b.name + ' comes before its parent');
  });
  let offset = 4 + headerLength;
  const take = (bytes: number) => {
    const from = offset;
    offset += bytes;
    if (offset > buffer.byteLength) throw new Error('twin model is cut short');
    return from;
  };
  const parts = header.entries.map((e): ModelPart => {
    if (!(MATERIALS as readonly string[]).includes(e.mat))
      throw new Error('unknown twin material ' + e.mat);
    const n = e.verts;
    const p16 = new Int16Array(buffer, take(n * 8), n * 4);
    const n8 = new Int8Array(buffer, take(n * 4), n * 4);
    const c8 = new Uint8Array(buffer, take(n * 4), n * 4);
    const b8 = new Uint8Array(buffer, take(n * 4), n * 4);
    const w8 = new Uint8Array(buffer, take(n * 4), n * 4);
    const uvs = e.uv ? new Float32Array(buffer.slice(offset, take(n * 8) + n * 8)) : null;
    const from = take(pad4(e.indices * 2));
    const indices = new Uint16Array(buffer.slice(from, from + e.indices * 2));
    const positions = new Float32Array(n * 3),
      normals = new Float32Array(n * 3),
      colors = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = p16[i * 4 + k]! / header.scale;
        normals[i * 3 + k] = n8[i * 4 + k]! / 127;
        colors[i * 4 + k] = c8[i * 4 + k]! / 127.5;
      }
      colors[i * 4 + 3] = 1;
    }
    for (const index of indices) if (index >= n) throw new Error('bad index in ' + e.part);
    for (const bone of b8)
      if (bone >= header.bones.length) throw new Error('unknown bone in ' + e.part);
    return {
      name: e.part,
      material: e.mat as MaterialName,
      positions,
      normals,
      colors,
      uvs,
      bones: Float32Array.from(b8),
      weights: Float32Array.from(w8, (v) => v / 255),
      indices,
    };
  });
  return { bones: header.bones, parts };
}
