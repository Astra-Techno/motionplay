/**
 * The camera's picture behind the game's own figures, so that a real dancer and the twin stand
 * together. The picture is only drawn, never kept and never sent.
 */
import { Layer } from '@babylonjs/core/Layers/layer';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Scene } from '@babylonjs/core/scene';
import { cover } from './clip';

export interface CameraPicture {
  readonly image: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  /** Drawn as in a mirror. */
  readonly mirror: boolean;
  /** Changes with every new picture. */
  readonly stamp: number;
}

/** Long side of the picture on the screen: enough for a clip, little to copy. */
const LONG_SIDE = 960;

export function createBackdrop(scene: Scene, screen: HTMLCanvasElement) {
  const shape = screen.width / Math.max(1, screen.height);
  const width = Math.round(shape >= 1 ? LONG_SIDE : LONG_SIDE * shape);
  const height = Math.round(shape >= 1 ? LONG_SIDE / shape : LONG_SIDE);
  const texture = new DynamicTexture('camera behind', { width, height }, scene, false);
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = '#180e3e';
  ctx.fillRect(0, 0, width, height);
  texture.update();
  const layer = new Layer('camera behind', null, scene, true);
  layer.texture = texture;
  let shown = -1;
  return {
    /** Shows the newest picture, if there is a new one. */
    show(p: CameraPicture | null): void {
      if (!p || p.stamp === shown || !(p.width > 0) || !(p.height > 0)) return;
      shown = p.stamp;
      const [x, y, w, h] = cover(p, { width, height });
      ctx.save();
      if (p.mirror) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(p.image, x, y, w, h, 0, 0, width, height);
      ctx.restore();
      texture.update();
    },
    dispose(): void {
      layer.dispose();
      texture.dispose();
    },
  };
}
export type Backdrop = ReturnType<typeof createBackdrop>;
