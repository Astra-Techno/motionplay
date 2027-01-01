/**
 * Mesh quantization for the game's .glb models, own code, no new packages.
 *
 *   node scripts/quantize-glb.mjs <file.glb> [more.glb ...]
 *
 * Rewrites each file in place (git keeps the original recoverable):
 * - NORMAL / TANGENT float32 -> normalized int8 (KHR_mesh_quantization)
 * - TEXCOORD float32 -> normalized uint16
 * - COLOR float32 -> normalized uint8
 * - WEIGHTS float32 -> normalized uint8, renormalised so weights still sum to 1
 * - JOINTS uint16 -> uint8 when every joint index fits
 * POSITION stays float32: quantizing it needs a dequantizing node transform,
 * which would fight the skeleton on skinned characters for little gain once
 * the attributes above are packed. Accessors already quantized are left alone,
 * so running it twice changes nothing the second time.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const TYPE_COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPE_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

function readAccessor(json, bin, index) {
  const accessor = json.accessors[index];
  const view = json.bufferViews[accessor.bufferView];
  const count = TYPE_COUNT[accessor.type];
  const bytes = TYPE_BYTES[accessor.componentType];
  const stride = view.byteStride ?? count * bytes;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const out = new Float64Array(accessor.count * count);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let i = 0; i < accessor.count; i++) {
    for (let c = 0; c < count; c++) {
      const at = start + i * stride + c * bytes;
      let v;
      switch (accessor.componentType) {
        case 5120:
          v = dv.getInt8(at);
          break;
        case 5121:
          v = dv.getUint8(at);
          break;
        case 5122:
          v = dv.getInt16(at, true);
          break;
        case 5123:
          v = dv.getUint16(at, true);
          break;
        case 5125:
          v = dv.getUint32(at, true);
          break;
        default:
          v = dv.getFloat32(at, true);
      }
      if (accessor.normalized) {
        v =
          accessor.componentType === 5120
            ? Math.max(v / 127, -1)
            : accessor.componentType === 5121
              ? v / 255
              : accessor.componentType === 5122
                ? Math.max(v / 32767, -1)
                : accessor.componentType === 5123
                  ? v / 65535
                  : v;
      }
      out[i * count + c] = v;
    }
  }
  return out;
}

function pack(values, componentType, normalized) {
  const bytes = TYPE_BYTES[componentType];
  const buf = Buffer.alloc(values.length * bytes);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  values.forEach((v, i) => {
    const at = i * bytes;
    if (!normalized) {
      if (componentType === 5121) dv.setUint8(at, v);
      else if (componentType === 5123) dv.setUint16(at, v, true);
      else dv.setFloat32(at, v, true);
      return;
    }
    const clamped = Math.max(componentType === 5120 ? -1 : 0, Math.min(1, v));
    if (componentType === 5120) dv.setInt8(at, Math.round(clamped * 127));
    else if (componentType === 5121) dv.setUint8(at, Math.round(clamped * 255));
    else if (componentType === 5123) dv.setUint16(at, Math.round(clamped * 65535), true);
  });
  return buf;
}

const RULES = [
  { match: /^(NORMAL|TANGENT)/, from: 5126, to: 5120, normalized: true },
  { match: /^TEXCOORD/, from: 5126, to: 5123, normalized: true },
  { match: /^COLOR/, from: 5126, to: 5121, normalized: true },
  { match: /^WEIGHTS/, from: 5126, to: 5121, normalized: true, renormalise: true },
  { match: /^JOINTS/, from: 5123, to: 5121, normalized: false, fits: 255 },
];

/** Quantize one GLB buffer. Returns { data, changed } — pure, unit-tested. */
export function quantizeGlb(input) {
  const buf = Buffer.from(input);
  if (buf.toString('ascii', 0, 4) !== 'glTF') throw new Error('not a GLB file');
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLength));
  let bin = Buffer.alloc(0);
  let at = 20 + jsonLength;
  while (at + 8 <= buf.length) {
    const length = buf.readUInt32LE(at);
    const type = buf.toString('ascii', at + 4, at + 8);
    if (type === 'BIN\0') bin = buf.subarray(at + 8, at + 8 + length);
    at += 8 + length;
  }

  // Which attribute name each accessor serves (an accessor may serve several).
  const names = new Map();
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives) {
      for (const [name, index] of Object.entries(prim.attributes)) {
        if (!names.has(index)) names.set(index, []);
        names.get(index).push(name);
      }
    }
  }

  let changed = 0;
  const replaced = new Map(); // accessor index -> { bytes, componentType, normalized }
  for (const [index, served] of names) {
    const accessor = json.accessors[index];
    const rule = RULES.find(
      (r) => served.every((n) => r.match.test(n)) && accessor.componentType === r.from,
    );
    if (!rule) continue;
    const values = readAccessor(json, bin, index);
    if (rule.fits !== undefined && values.some((v) => v > rule.fits)) continue;
    if (rule.renormalise) {
      const count = TYPE_COUNT[accessor.type];
      for (let i = 0; i < accessor.count; i++) {
        let sum = 0;
        for (let c = 0; c < count; c++) sum += values[i * count + c];
        if (sum > 0) for (let c = 0; c < count; c++) values[i * count + c] /= sum;
      }
    }
    replaced.set(index, {
      bytes: pack(values, rule.to, rule.normalized),
      componentType: rule.to,
      normalized: rule.normalized,
    });
    changed++;
  }
  if (changed === 0) return { data: buf, changed: 0 };

  // Rebuild the binary chunk: untouched buffer views copied verbatim (their
  // bytes may be images or animation), replaced accessors get fresh views.
  // Views shared between a replaced and an untouched accessor are kept whole
  // and the replaced accessor simply stops pointing into them.
  const replacedViews = new Set([...replaced.keys()].map((i) => json.accessors[i].bufferView));
  const viewStillUsed = new Set();
  json.accessors.forEach((accessor, i) => {
    if (!replaced.has(i) && accessor.bufferView !== undefined)
      viewStillUsed.add(accessor.bufferView);
  });
  for (const image of json.images ?? []) {
    if (image.bufferView !== undefined) viewStillUsed.add(image.bufferView);
  }

  const chunks = [];
  const offsets = new Map();
  let cursor = 0;
  const push = (bytes) => {
    const pad = (4 - (cursor % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      cursor += pad;
    }
    const offset = cursor;
    chunks.push(bytes);
    cursor += bytes.length;
    return offset;
  };
  json.bufferViews.forEach((view, i) => {
    if (replacedViews.has(i) && !viewStillUsed.has(i)) return;
    const start = view.byteOffset ?? 0;
    offsets.set(i, push(bin.subarray(start, start + view.byteLength)));
  });
  const newViews = [];
  json.bufferViews.forEach((view, i) => {
    if (!offsets.has(i)) {
      newViews.push(null);
      return;
    }
    newViews.push({ ...view, byteOffset: offsets.get(i) });
  });
  for (const [index, replacement] of replaced) {
    const accessor = json.accessors[index];
    const offset = push(replacement.bytes);
    newViews.push({ buffer: 0, byteOffset: offset, byteLength: replacement.bytes.length });
    accessor.bufferView = newViews.length - 1;
    accessor.byteOffset = 0;
    accessor.componentType = replacement.componentType;
    if (replacement.normalized) accessor.normalized = true;
    else delete accessor.normalized;
    // Min/max were in float terms; drop them rather than lie.
    delete accessor.min;
    delete accessor.max;
    delete accessor.sparse;
  }
  // Compact away dropped views and renumber references.
  const renumber = new Map();
  const keptViews = [];
  newViews.forEach((view, i) => {
    if (view) {
      renumber.set(i, keptViews.length);
      keptViews.push(view);
    }
  });
  for (const accessor of json.accessors) {
    if (accessor.bufferView !== undefined) accessor.bufferView = renumber.get(accessor.bufferView);
  }
  for (const image of json.images ?? []) {
    if (image.bufferView !== undefined) image.bufferView = renumber.get(image.bufferView);
  }
  json.bufferViews = keptViews;
  const newBin = Buffer.concat(chunks);
  json.buffers[0].byteLength = newBin.length;
  json.extensionsUsed = [...new Set([...(json.extensionsUsed ?? []), 'KHR_mesh_quantization'])];

  const jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const binPad = (4 - (newBin.length % 4)) % 4;
  const total = 12 + 8 + jsonBytes.length + jsonPad + 8 + newBin.length + binPad;
  const out = Buffer.alloc(total);
  out.write('glTF', 0, 'ascii');
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBytes.length + jsonPad, 12);
  out.write('JSON', 16, 'ascii');
  jsonBytes.copy(out, 20);
  out.fill(0x20, 20 + jsonBytes.length, 20 + jsonBytes.length + jsonPad);
  const binAt = 20 + jsonBytes.length + jsonPad;
  out.writeUInt32LE(newBin.length + binPad, binAt);
  out.write('BIN\0', binAt + 4, 'ascii');
  newBin.copy(out, binAt + 8);
  return { data: out, changed };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const path of process.argv.slice(2)) {
    const before = await readFile(path);
    const { data, changed } = quantizeGlb(before);
    if (changed > 0) await writeFile(path, data);
    console.log(
      `${path}: ${before.length} -> ${data.length} bytes (${changed} accessors quantized)`,
    );
  }
}
