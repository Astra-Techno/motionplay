// @vitest-environment jsdom
/** A new size empties the canvas, so it may only come right before a picture is drawn over it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const log: string[] = [];
let draw: () => void = () => undefined;
let frameMs = 16;
let pipeline: { samples?: number } | null = null;

vi.mock('@babylonjs/core/Engines/engine', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine');
  class Engine extends NullEngine {
    override setHardwareScalingLevel(level: number): void {
      log.push('size');
      super.setHardwareScalingLevel(level);
    }
    override getDeltaTime(): number {
      return frameMs;
    }
    override runRenderLoop(loop: () => void): void {
      draw = loop;
    }
  }
  return { Engine };
});
vi.mock('@babylonjs/core/Layers/glowLayer', () => ({ GlowLayer: class {} }));
vi.mock('@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline', () => ({
  DefaultRenderingPipeline: class {
    constructor() {
      pipeline = this as never;
    }
    dispose(): void {}
  },
}));
vi.mock('@babylonjs/core/Lights/Shadows/shadowGenerator', () => ({
  ShadowGenerator: class {
    getShadowMap = () => ({});
  },
}));

const { createStage } = await import('../../packages/game-kit/src/stage/createStage');

describe('the picture never blinks when the setting changes', () => {
  beforeEach(() => {
    log.length = 0;
    frameMs = 16;
  });
  afterEach(() => vi.restoreAllMocks());

  async function stage(tier: 'high' | 'lite') {
    const s = await createStage(document.createElement('canvas'), {
      forceWebGL: true,
      initialTier: tier,
    });
    s.scene.onAfterRenderObservable.add(() => void log.push('drawn'));
    log.length = 0;
    return s;
  }

  it('changes size only just before a picture', async () => {
    const s = await stage('high');
    frameMs = 40;
    for (let i = 0; i < 600; i++) {
      draw();
      await Promise.resolve(); // nothing may come after the picture either
      expect(log.at(-1)).toBe('drawn');
    }
    expect(s.getTier()).toBe('lite');
    expect(log.filter((x) => x === 'size')).toHaveLength(3);
    s.dispose();
  });

  it('Ultra draws finer, and what was there before comes back when it is too much', async () => {
    const canvas = document.createElement('canvas');
    Object.defineProperties(canvas, {
      clientWidth: { value: 2560 },
      clientHeight: { value: 1440 },
    });
    const s = await createStage(canvas, {
      ...{ forceWebGL: true, initialTier: 'high', lockTier: true },
      ...{ shareWithTracker: true, ultra: 'picked' },
    });
    const shadows = s.shadows as unknown as { mapSize: number };
    expect(s.getQualityInfo().tier).toBe('ultra');
    expect(s.getTier()).toBe('high'); // the games' own tables go on
    expect(pipeline?.samples).toBe(4);
    expect(shadows.mapSize).toBe(2048);
    expect(s.engine.getHardwareScalingLevel()).toBe(1);
    frameMs = 50;
    for (let i = 0; i < 400; i++) draw();
    expect(s.isUltra()).toBe(false);
    expect(s.getQualityInfo().tier).toBe('high');
    expect(s.hasSparePower()).toBe(true);
    expect(pipeline?.samples).toBe(1);
    expect(shadows.mapSize).toBe(1024);
    expect(s.engine.getHardwareScalingLevel()).toBeCloseTo(1.6);
    s.dispose();
  });

  it('waits with a turned screen and with a tracker that needs the chip', async () => {
    const s = await stage('high');
    draw();
    window.dispatchEvent(new Event('resize'));
    s.giveWay(30);
    expect(log).toEqual(['drawn']);
    draw();
    expect(log.slice(0, 2)).toEqual(['drawn', 'size']);
    expect(log.at(-1)).toBe('drawn');
    expect(s.getTier()).toBe('lite');
    s.dispose();
  });

  it('says when the scene can be drawn whole, or that time is up', async () => {
    const s = await stage('lite');
    let whole = false;
    vi.spyOn(s.scene, 'isReady').mockImplementation(() => whole);
    const done = vi.fn();
    void s.whenDrawn(60_000).then(done);
    draw();
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    whole = true;
    draw();
    await Promise.resolve();
    expect(done).toHaveBeenCalledOnce();
    whole = false;
    const late = vi.fn();
    void s.whenDrawn(0).then(late);
    draw();
    await Promise.resolve();
    expect(late).toHaveBeenCalledOnce();
    s.dispose();
  });
});
