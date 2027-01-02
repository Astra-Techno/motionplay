// @vitest-environment jsdom
/** Wall Volley optimisations: synthesised hit sounds, crowd culling/LOD, lazy party balls. */
import { describe, expect, it } from 'vitest';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { encodeWav, sfxSamples, type SfxName } from '../../apps/web/src/games/wall-volley/sfx';
import { crowd } from '../../apps/web/src/games/wall-volley/crowd';
import { ballLook } from '../../apps/web/src/games/wall-volley/balls';
import { fakeStage } from './helpers/nullStage';

const names: SfxName[] = ['pok', 'pop', 'thunk'];
const rms = (samples: Float32Array) =>
  Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

describe('Wall Volley synthesised sounds', () => {
  it.each(names)('%s is short, bounded, decays and is deterministic', (name) => {
    const samples = sfxSamples(name);
    expect(samples.length / 44100).toBeGreaterThan(0.1);
    expect(samples.length / 44100).toBeLessThan(0.35);
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(0.92);
    expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(0.3);
    const head = samples.slice(0, Math.floor(samples.length / 4));
    const tail = samples.slice(Math.floor((samples.length * 3) / 4));
    expect(rms(tail)).toBeLessThan(rms(head) / 2);
    expect(sfxSamples(name)).toEqual(samples);
  });

  it('wraps samples as a decodable WAV', () => {
    const wav = encodeWav(sfxSamples('pok'));
    const text = (at: number, n: number) => String.fromCharCode(...wav.slice(at, at + n));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 4)).toBe('WAVE');
    expect(text(36, 4)).toBe('data');
    expect(new DataView(wav.buffer).getUint32(40, true)).toBe(wav.length - 44);
  });
});

describe('Wall Volley crowd optimisation', () => {
  it('is frustum-culled as one merged impostor mesh, not always active', () => {
    const stage = fakeStage(true);
    crowd(stage);
    const mesh = stage.scene.getMeshByName('wv crowd')!;
    expect(mesh.alwaysSelectAsActiveMesh).toBe(false);
    expect(mesh.doNotSyncBoundingInfo).toBe(true);
  });

  it('moves at half rate on the lite tier', () => {
    const stage = fakeStage(true);
    const people = crowd(stage);
    const mesh = stage.scene.getMeshByName('wv crowd')!;
    const rest = [...mesh.getVerticesData(VertexBuffer.PositionKind)!];
    people.draw(1 / 60, 1);
    expect([...mesh.getVerticesData(VertexBuffer.PositionKind)!]).toEqual(rest);
    for (let i = 2; i <= 30; i++) people.draw(i / 60, 1);
    expect([...mesh.getVerticesData(VertexBuffer.PositionKind)!]).not.toEqual(rest);
  });
});

describe('Wall Volley ball pictures', () => {
  it('loads party-ball pictures only when first asked for', () => {
    const stage = fakeStage(false);
    const look = ballLook(stage);
    expect(stage.scene.textures).toHaveLength(1);
    const balloon = look.party.balloon;
    expect(stage.scene.textures).toHaveLength(2);
    expect(look.party.balloon).toBe(balloon);
    expect(stage.scene.textures).toHaveLength(2);
  });
  it('fetches all of them once the game is on the screen, before one is thrown (G8)', () => {
    const stage = fakeStage(false);
    const look = ballLook(stage);
    look.warm();
    expect(stage.scene.textures).toHaveLength(4);
    look.warm();
    expect(stage.scene.textures).toHaveLength(4);
  });
});
