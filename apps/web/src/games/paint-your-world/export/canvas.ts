export function bytesToCanvas(
  bytes: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(bytes, width, height), 0, 0);
  return canvas;
}
export const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number,
): Promise<Blob | null> => new Promise((done) => canvas.toBlob(done, mime, quality));
/** Gives a large canvas' memory back at once, not when the browser finds the time. */
export function dropCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = canvas.height = 0;
}
