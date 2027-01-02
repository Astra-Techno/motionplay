/**
 * How bright a camera picture is, 0..1, from its small copy: the mean of the middle brightness, so
 * that a lamp or a window in the picture does not make a dark room look bright. Pure.
 */
export function brightness(rgba: ArrayLike<number>): number {
  const count = Math.floor(rgba.length / 4);
  if (!count) return 0;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < count; i++) {
    const k = i * 4;
    histogram[Math.round(0.299 * rgba[k]! + 0.587 * rgba[k + 1]! + 0.114 * rgba[k + 2]!)]!++;
  }
  // The darkest and the brightest tenth say nothing about the room.
  const cut = count * 0.1;
  let seen = 0;
  let sum = 0;
  let used = 0;
  for (let v = 0; v < 256; v++) {
    const n = histogram[v]!;
    const from = Math.max(seen, cut);
    const to = Math.min(seen + n, count - cut);
    if (to > from) {
      sum += v * (to - from);
      used += to - from;
    }
    seen += n;
  }
  return used > 0 ? sum / used / 255 : 0;
}
