import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  Pool,
  dequantizeUnit,
  lodTierScale,
  quantizePositions,
  quantizeUnit,
  scatter,
  trimRect,
} from '../../packages/game-kit/src/stage/optimise';
import { SYNTH_NAMES, synthSamples, synthSeconds } from '../../packages/game-kit/src/game/synth';
// @ts-expect-error plain .mjs script, no types (same pattern as assets.mjs)
import { quantizeGlb } from '../../scripts/quantize-glb.mjs';

describe('Pool', () => {
  it('reuses released items before creating new ones', () => {
    let made = 0;
    const pool = new Pool(() => ({ id: ++made }));
    const a = pool.acquire();
    const b = pool.acquire();
    pool.release(a);
    expect(pool.acquire()).toBe(a);
    expect(pool.created).toBe(2);
    expect(b.id).toBe(2);
  });

  it('resets on release and caps how many it keeps', () => {
    const pool = new Pool(
      () => ({ dirty: true }),
      (item) => {
        item.dirty = false;
      },
      1,
    );
    const a = pool.acquire();
    const b = pool.acquire();
    pool.release(a);
    pool.release(b);
    expect(a.dirty).toBe(false);
    expect(pool.freeCount).toBe(1);
  });
});

describe('trimRect', () => {
  it('maps cells with v flipped for Babylon UVs and an inset', () => {
    const topLeft = trimRect(0, 0, 4, 2, 0);
    expect(topLeft).toEqual({ u0: 0, v0: 0.5, u1: 0.25, v1: 1 });
    const bottomRight = trimRect(3, 1, 4, 2, 0);
    expect(bottomRight).toEqual({ u0: 0.75, v0: 0, u1: 1, v1: 0.5 });
    const inset = trimRect(1, 1, 4, 4);
    expect(inset.u1 - inset.u0).toBeLessThan(0.25);
  });
});

describe('quantization helpers', () => {
  it('round-trips unit values within half a 16-bit step', () => {
    const values = [-1, -0.5, 0, 0.25, 1];
    const back = dequantizeUnit(quantizeUnit(values));
    values.forEach((v, i) => expect(Math.abs((back[i] ?? 0) - v)).toBeLessThan(0.0001));
  });

  it('round-trips positions within half a step', () => {
    const values = new Float32Array([-3.5, 0, 2.25, 10]);
    const { data, scale, offset } = quantizePositions(values);
    values.forEach((v, i) => {
      const back = (data[i] ?? 0) * scale + offset;
      expect(Math.abs(back - v)).toBeLessThanOrEqual(scale / 2 + 1e-9);
    });
  });
});

describe('scatter and LOD tiers', () => {
  it('is deterministic for a seed and different for another', () => {
    expect(scatter(7, 5, 10, 4)).toEqual(scatter(7, 5, 10, 4));
    expect(scatter(7, 5, 10, 4)).not.toEqual(scatter(8, 5, 10, 4));
    for (const p of scatter(7, 50, 10, 4)) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(5);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(2);
    }
  });

  it('switches detail nearer on weaker tiers', () => {
    expect(lodTierScale('high')).toBe(1);
    expect(lodTierScale('lite')).toBeLessThan(lodTierScale('low'));
    expect(lodTierScale('low')).toBeLessThan(lodTierScale('medium'));
  });
});

describe('synthesised sounds', () => {
  it('every recipe is audible, bounded and deterministic', () => {
    for (const name of SYNTH_NAMES) {
      const a = synthSamples(name, 22050);
      const b = synthSamples(name, 22050);
      expect(a).toEqual(b);
      expect(a.length).toBe(Math.ceil(synthSeconds(name) * 22050));
      const peak = Math.max(...[...a].map(Math.abs));
      expect(peak).toBeGreaterThan(0.2);
      expect(peak).toBeLessThanOrEqual(0.95);
    }
  });

  it('tick is shorter than go, so the countdown reads clearly', () => {
    expect(synthSeconds('tick')).toBeLessThan(synthSeconds('go'));
  });
});

describe('quantizeGlb', () => {
  function tinyGlb(): Buffer {
    // One triangle: float NORMAL + TEXCOORD + WEIGHTS, uint16 JOINTS.
    const bin = Buffer.alloc(3 * 12 + 3 * 8 + 3 * 16 + 3 * 8 + 3 * 2);
    const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
    let at = 0;
    const put = (values: number[], kind: 'f32' | 'u16') => {
      const start = at;
      for (const v of values) {
        if (kind === 'f32') {
          dv.setFloat32(at, v, true);
          at += 4;
        } else {
          dv.setUint16(at, v, true);
          at += 2;
        }
      }
      return start;
    };
    const views: { buffer: number; byteOffset: number; byteLength: number }[] = [];
    const view = (start: number, length: number) => {
      views.push({ buffer: 0, byteOffset: start, byteLength: length });
      return views.length - 1;
    };
    const normalAt = put([0, 1, 0, 0, 1, 0, 0, 1, 0], 'f32');
    const uvAt = put([0, 0, 1, 0, 0, 1], 'f32');
    const weightsAt = put([1, 0, 0, 0, 0.5, 0.5, 0, 0, 0.25, 0.25, 0.5, 0], 'f32');
    const jointsAt = put([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], 'u16');
    const indexAt = put([0, 1, 2], 'u16');
    const json = {
      asset: { version: '2.0' },
      buffers: [{ byteLength: bin.length }],
      bufferViews: [
        { buffer: 0, byteOffset: normalAt, byteLength: 36 },
        { buffer: 0, byteOffset: uvAt, byteLength: 24 },
        { buffer: 0, byteOffset: weightsAt, byteLength: 48 },
        { buffer: 0, byteOffset: jointsAt, byteLength: 24 },
        { buffer: 0, byteOffset: indexAt, byteLength: 6 },
      ],
      accessors: [
        { bufferView: view(normalAt, 36) && 0, componentType: 5126, count: 3, type: 'VEC3' },
        { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
        { bufferView: 2, componentType: 5126, count: 3, type: 'VEC4' },
        { bufferView: 3, componentType: 5123, count: 3, type: 'VEC4' },
        { bufferView: 4, componentType: 5123, count: 3, type: 'SCALAR' },
      ],
      meshes: [
        {
          primitives: [
            {
              attributes: { NORMAL: 0, TEXCOORD_0: 1, WEIGHTS_0: 2, JOINTS_0: 3 },
              indices: 4,
            },
          ],
        },
      ],
    };
    void views;
    const jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
    const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
    const binPad = (4 - (bin.length % 4)) % 4;
    const total = 12 + 8 + jsonBytes.length + jsonPad + 8 + bin.length + binPad;
    const out = Buffer.alloc(total);
    out.write('glTF', 0, 'ascii');
    out.writeUInt32LE(2, 4);
    out.writeUInt32LE(total, 8);
    out.writeUInt32LE(jsonBytes.length + jsonPad, 12);
    out.write('JSON', 16, 'ascii');
    jsonBytes.copy(out, 20);
    out.fill(0x20, 20 + jsonBytes.length, 20 + jsonBytes.length + jsonPad);
    const binAt = 20 + jsonBytes.length + jsonPad;
    out.writeUInt32LE(bin.length + binPad, binAt);
    out.write('BIN\0', binAt + 4, 'ascii');
    bin.copy(out, binAt + 8);
    return out;
  }

  it('packs float attributes, declares the extension and is idempotent', () => {
    const before = tinyGlb();
    const once = quantizeGlb(before) as { data: Buffer; changed: number };
    expect(once.changed).toBe(4);
    // The tiny fixture's JSON overhead outweighs its byte saving; real models
    // shrink by 15-48% (measured, see docs/optimisations.md).
    const jsonLength = once.data.readUInt32LE(12);
    const json = JSON.parse(once.data.toString('utf8', 20, 20 + jsonLength));
    expect(json.extensionsUsed).toContain('KHR_mesh_quantization');
    expect(json.accessors[0].componentType).toBe(5120); // NORMAL int8
    expect(json.accessors[1].componentType).toBe(5123); // TEXCOORD uint16
    expect(json.accessors[2].componentType).toBe(5121); // WEIGHTS uint8
    expect(json.accessors[3].componentType).toBe(5121); // JOINTS uint8
    const twice = quantizeGlb(once.data) as { data: Buffer; changed: number };
    expect(twice.changed).toBe(0);
    expect(twice.data.length).toBe(once.data.length);
  });
});

describe('our models', () => {
  it('use no part of glTF that the loader leaves out', () => {
    const files = execFileSync('git', ['ls-files', '*.glb'], { encoding: 'utf8' }).trim();
    const loader = readFileSync('packages/game-kit/src/stage/loadModel.ts', 'utf8');
    const loaded = [...loader.matchAll(/Extensions\/(\w+)'/g)].map((m) => m[1]);
    expect(files).not.toBe('');
    for (const file of files.split('\n')) {
      const data = readFileSync(file);
      const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))) as {
        extensionsUsed?: string[];
      };
      for (const used of json.extensionsUsed ?? [])
        expect(loaded, `${file}: ${used}`).toContain(used);
    }
  });
});
