// @vitest-environment jsdom
/** The people on the stands: everyone has a seat, nobody flickers, and it stays one drawing call. */
import { describe, expect, it } from 'vitest';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { crowd, moodOf } from '../../apps/web/src/games/wall-volley/crowd';
import { ballLook } from '../../apps/web/src/games/wall-volley/balls';
import { stands } from '../../apps/web/src/games/wall-volley/stands';
import { fakeStage } from './helpers/nullStage';

function build(low = true) {
  const stage = fakeStage(low);
  const people = crowd(stage);
  const mesh = stage.scene.getMeshByName('wv crowd')!;
  const places = () => [...mesh.getVerticesData(VertexBuffer.PositionKind)!];
  const pictures = () => {
    const uv = [...mesh.getVerticesData(VertexBuffer.UVKind)!];
    // The upper left corner says which picture a card shows.
    return Array.from({ length: uv.length / 8 }, (_, i) => uv.slice(i * 8, i * 8 + 8).join());
  };
  return { stage, people, mesh, places, pictures };
}

describe('Wall Volley crowd', () => {
  it('fills both stands in one mesh, off the court and off the wall', () => {
    const { stage, mesh, places } = build();
    expect(stage.scene.meshes).toHaveLength(1);
    const p = places();
    const count = p.length / 12;
    expect(count).toBeGreaterThan(45);
    expect(count).toBeLessThan(90);
    let left = 0;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
      if (x < 0) left++;
      expect(Math.abs(x)).toBeGreaterThan(4.9);
      expect(Math.abs(x)).toBeLessThan(stands.x(stands.rows - 1) + 1.4);
      expect(y).toBeGreaterThan(-0.1);
      expect(z).toBeLessThan(stands.to + 0.8);
    }
    expect(left / (p.length / 3)).toBeCloseTo(0.5, 1);
    expect(mesh.isPickable).toBe(false);
  });
  it('sits when nothing happens and is on its feet for a gold ring', () => {
    const mood = (excite: number) => {
      let sum = 0;
      for (let i = 0; i < 60; i++) sum += moodOf(excite, (i * 0.618) % 1, 3);
      return sum / 60;
    };
    expect(mood(0.15)).toBeLessThan(0.4);
    expect(mood(1)).toBeGreaterThan(1.7);
  });
  it('changes a picture at most about twice a second for each person', () => {
    const { people, pictures } = build();
    let before = pictures();
    const changes = before.map(() => 0);
    for (let i = 1; i <= 600; i++) {
      people.draw(i / 60, 0.5 + 0.5 * Math.sin(i / 7));
      const now = pictures();
      now.forEach((p, k) => p !== before[k] && changes[k]!++);
      before = now;
    }
    expect(Math.max(...changes)).toBeGreaterThan(1);
    expect(Math.max(...changes)).toBeLessThanOrEqual(22);
  });
  it('sits still with reduced motion', () => {
    const stage = Object.assign(fakeStage(true), { reducedMotion: true });
    const people = crowd(stage);
    const mesh = stage.scene.getMeshByName('wv crowd')!;
    const rest = [...mesh.getVerticesData(VertexBuffer.PositionKind)!];
    for (let i = 1; i < 60; i++) people.draw(i / 60, 1);
    expect([...mesh.getVerticesData(VertexBuffer.PositionKind)!]).toEqual(rest);
  });
  it('has a picture for every ball', () => {
    const look = ballLook(fakeStage(false));
    expect(new Set([look.ball, ...Object.values(look.party)]).size).toBe(4);
  });
});
