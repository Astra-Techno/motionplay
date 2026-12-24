/**
 * The sculpted player (scripts/wall_volley_player.mjs): rigid parts, one per joint of the rig,
 * packed small (16-bit positions, 8-bit normals and colours). Pure parsing: no Babylon, no network.
 */
export const PARTS = [
  'pelvis',
  'torso',
  'head',
  'upper_r',
  'upper_l',
  'fore_r',
  'fore_l',
  'thigh_r',
  'thigh_l',
  'shin_r',
  'shin_l',
  'foot_r',
  'foot_l',
] as const;
export type PartName = (typeof PARTS)[number];

export interface ModelPiece {
  readonly part: PartName;
  /** `body`, `gloss` (the eyes) or `number` (the back's 7: colours are picture coordinates). */
  readonly mat: string;
  /** Metres from the part's joint, in the game's axes (x right, y up, z towards the wall). */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Red, green, blue, 1 for every point. */
  readonly colors: Float32Array;
  readonly indices: Uint16Array;
}

export interface PlayerModel {
  /** Joint positions in the rest pose (metres, origin at the soles). */
  readonly rig: Readonly<Record<PartName, readonly [number, number, number]>>;
  readonly pieces: readonly ModelPiece[];
  readonly triangles: number;
}

interface Header {
  version: number;
  scale: number;
  rig: Record<string, [number, number, number]>;
  entries: { part: string; mat: string; verts: number; indices: number }[];
}

const pad4 = (n: number) => (n + 3) & ~3;

export function parseModel(buffer: ArrayBuffer): PlayerModel {
  const view = new DataView(buffer);
  const headerLength = view.getUint32(0, true);
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
  ) as Header;
  if (header.version !== 3 || !(header.scale > 0)) throw new Error('unknown player model');
  for (const p of PARTS) if (!header.rig[p]) throw new Error('player model has no ' + p);
  let offset = 4 + headerLength;
  let triangles = 0;
  const pieces = header.entries.map((e) => {
    if (!(PARTS as readonly string[]).includes(e.part)) throw new Error('unknown part ' + e.part);
    const p16 = new Int16Array(buffer, offset, e.verts * 3);
    offset += pad4(e.verts * 6);
    const n8 = new Int8Array(buffer, offset, e.verts * 4);
    offset += e.verts * 4;
    const c8 = new Uint8Array(buffer, offset, e.verts * 4);
    offset += e.verts * 4;
    const indices = new Uint16Array(buffer.slice(offset, offset + e.indices * 2));
    offset += pad4(e.indices * 2);
    if (offset > buffer.byteLength) throw new Error('player model is cut short');
    const positions = new Float32Array(e.verts * 3);
    const normals = new Float32Array(e.verts * 3);
    for (let i = 0; i < e.verts; i++) {
      for (let k = 0; k < 3; k++) {
        positions[i * 3 + k] = p16[i * 3 + k]! / header.scale;
        normals[i * 3 + k] = n8[i * 4 + k]! / 127;
      }
    }
    const colors = Float32Array.from(c8, (v) => v / 255);
    for (const index of indices) if (index >= e.verts) throw new Error('bad index in ' + e.part);
    triangles += e.indices / 3;
    return { part: e.part as PartName, mat: e.mat, positions, normals, colors, indices };
  });
  return { rig: header.rig as unknown as PlayerModel['rig'], pieces, triangles };
}
