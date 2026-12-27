/** Small helpers for the pictures that are painted on a canvas while the game runs. No Babylon. */
export type Pen = CanvasRenderingContext2D;

/** The same picture every time. */
export function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The dark gaps between a big screen's lamps, and the seams between its panels. */
export function ledDots(c: Pen, width: number, height: number, every = 4): void {
  c.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let x = 0; x < width; x += every) c.fillRect(x, 0, 1, height);
  for (let y = 0; y < height; y += every) c.fillRect(0, y, width, 1);
  c.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let x = width / 8; x < width; x += width / 8) c.fillRect(x, 0, 1.5, height);
  for (let y = height / 3; y < height; y += height / 3) c.fillRect(0, y, width, 1.5);
}
