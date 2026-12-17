/**
 * Pure mapping between the logical 1280x720 play space (origin top-left, +y
 * down) and Babylon world units (origin at the centre, +y up). Deterministic
 * and independent of the canvas size: the camera is fitted to this rectangle.
 */
export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
/** Logical pixels per world unit. 80 gives a 16 x 9 unit play space. */
export const PIXELS_PER_UNIT = 80;
export const WORLD_WIDTH = LOGICAL_WIDTH / PIXELS_PER_UNIT;
export const WORLD_HEIGHT = LOGICAL_HEIGHT / PIXELS_PER_UNIT;

export interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

export function logicalToWorld(x: number, y: number): WorldPoint {
  return {
    x: (x - LOGICAL_WIDTH / 2) / PIXELS_PER_UNIT,
    y: (LOGICAL_HEIGHT / 2 - y) / PIXELS_PER_UNIT,
  };
}

export function worldToLogical(x: number, y: number): WorldPoint {
  return {
    x: x * PIXELS_PER_UNIT + LOGICAL_WIDTH / 2,
    y: LOGICAL_HEIGHT / 2 - y * PIXELS_PER_UNIT,
  };
}

export interface OrthoExtents {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * Orthographic extents that contain the whole play space for a canvas of the
 * given pixel size, centred (letterbox: the longer axis shows extra margin).
 */
export function orthoExtentsFor(canvasWidth: number, canvasHeight: number): OrthoExtents {
  const aspect = canvasWidth > 0 && canvasHeight > 0 ? canvasWidth / canvasHeight : 16 / 9;
  const playAspect = WORLD_WIDTH / WORLD_HEIGHT;
  const halfW = aspect >= playAspect ? (WORLD_HEIGHT / 2) * aspect : WORLD_WIDTH / 2;
  const halfH = aspect >= playAspect ? WORLD_HEIGHT / 2 : WORLD_WIDTH / 2 / aspect;
  return { left: -halfW, right: halfW, top: halfH, bottom: -halfH };
}
