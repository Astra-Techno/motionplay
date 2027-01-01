/** A small picture of noise that repeats without a seam: flowing, cloudy, cell-like and fine. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { Scene } from '@babylonjs/core/scene';

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise that repeats after `period` cells. */
function value(x: number, y: number, period: number, seed: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [ease(x - ix), ease(y - iy)];
  const at = (i: number, j: number): number => hash((ix + i) % period, (iy + j) % period, seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const low = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return top + (low - top) * fy;
}
/** r: soft clouds, g: other soft clouds, b: ridges like veins of light, a: fine grain. */
export function noiseBytes(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const cloud = (x: number, y: number, seed: number): number => {
    let [sum, amount, all] = [0, 0.5, 0];
    for (let o = 0; o < 4; o++) {
      const period = 4 << o;
      sum += amount * value((x / size) * period, (y / size) * period, period, seed + o);
      all += amount;
      amount *= 0.52;
    }
    return sum / all;
  };
  const wide = (v: number): number => Math.max(0, Math.min(1, (v - 0.5) * 1.7 + 0.5));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const ridge = 1 - Math.abs(cloud(x, y, 40) * 2 - 1);
      out[i] = 255 * wide(cloud(x, y, 1));
      out[i + 1] = 255 * wide(cloud(x, y, 20));
      out[i + 2] = 255 * Math.pow(ridge, 5);
      out[i + 3] = 255 * hash(x, y, 7);
    }
  return out;
}

export function createNoise(scene: Scene, size = 256): RawTexture {
  const texture = RawTexture.CreateRGBATexture(noiseBytes(size), size, size, scene, true, false);
  texture.wrapU = texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
  texture.updateSamplingMode(Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  return texture;
}
