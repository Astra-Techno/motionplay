/** Unpacks the robots and gloves made by scripts/ring_rivals/robots.py. Pure. */
export interface Part {
  readonly name: string;
  /** Lamps: they shine by themselves. */
  readonly lit: boolean;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint16Array;
}
export interface Model {
  readonly s: number;
  readonly w: number;
  readonly legs: number;
  readonly neck: number;
  readonly glow: string;
  readonly parts: readonly Part[];
}

export function parseModel(buffer: ArrayBuffer): Model {
  const size = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Omit<
    Model,
    'parts'
  > & {
    version: number;
    scale: number;
    parts: { name: string; lit: boolean; verts: number; indices: number }[];
  };
  if (head.version !== 1) throw new Error('unknown robot file');
  let offset = 4 + size;
  const take = (bytes: number) => {
    const at = offset;
    offset += (bytes + 3) & ~3;
    if (offset > buffer.byteLength) throw new Error('robot file is cut short');
    return at;
  };
  const parts = head.parts.map((e): Part => {
    const p = new Int16Array(buffer, take(e.verts * 8), e.verts * 4);
    const n = new Int8Array(buffer, take(e.verts * 4), e.verts * 4);
    const uv = new Uint16Array(buffer, take(e.verts * 4), e.verts * 2);
    const at = take(e.indices * 2);
    const positions = new Float32Array(e.verts * 3),
      normals = new Float32Array(e.verts * 3);
    for (let i = 0; i < e.verts; i++)
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = p[i * 4 + k]! / head.scale;
        normals[i * 3 + k] = n[i * 4 + k]! / 127;
      }
    return {
      name: e.name,
      lit: e.lit,
      positions,
      normals,
      uvs: Float32Array.from(uv, (v) => v / 65535),
      indices: new Uint16Array(buffer.slice(at, at + e.indices * 2)),
    };
  });
  return { ...head, parts };
}

export async function loadModel(url: string): Promise<Model> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return parseModel(await response.arrayBuffer());
}
