/** Small helpers for the pictures that are painted on a canvas while the game runs. No Babylon. */
export type Pen = CanvasRenderingContext2D;

/** The dark gaps between a big screen's lamps, and the seams between its panels. */
export function ledDots(c: Pen, width: number, height: number, every = 4): void {
  c.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let x = 0; x < width; x += every) c.fillRect(x, 0, 1, height);
  for (let y = 0; y < height; y += every) c.fillRect(0, y, width, 1);
  c.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let x = width / 8; x < width; x += width / 8) c.fillRect(x, 0, 1.5, height);
  for (let y = height / 3; y < height; y += height / 3) c.fillRect(0, y, width, 1.5);
}
