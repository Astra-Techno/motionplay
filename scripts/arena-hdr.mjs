// Original linear-radiance panoramic studio sky, encoded as Radiance RGBE scanlines.
import { writeFileSync } from 'node:fs';
const w = 1024,
  h = 512;
const out = [Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ' + h + ' +X ' + w + '\n')];
for (let j = 0; j < h; j++) {
  const row = Buffer.alloc(w * 4);
  const angle = Math.PI * (0.5 - (j + 0.5) / h),
    y = Math.sin(angle);
  for (let i = 0; i < w; i++) {
    const a = ((i + 0.5) / w) * Math.PI * 2;
    const summit =
      0.018 +
      0.034 * Math.sin(5 * a) +
      0.026 * Math.sin(12 * a) +
      0.013 * Math.sin(45 * a) +
      0.004 * Math.cos(142 * a);
    const haze = Math.exp(-Math.abs(y) * 3);
    const alignment = Math.cos(angle) * Math.cos(a - 2.31) * 0.8 + y * 0.6;
    const sun = 16 * Math.exp(90 * (alignment - 1)) + 170 * Math.exp(2800 * (alignment - 1));
    const cloud =
      Math.max(
        0,
        Math.sin(7 * a + 14 * y) +
          0.52 * Math.cos(17 * a - 27 * y) +
          0.15 * Math.sin(55 * a + 155 * y) -
          0.57,
      ) * haze;
    const rgb =
      y < -0.04
        ? [0.22, 0.28, 0.33]
        : y < summit
          ? [0.32, 0.49, 0.65]
          : [
              0.12 + 1.58 * haze + sun + cloud,
              0.39 + 1.4 * haze + sun * 0.84 + cloud,
              0.85 + 1.1 * haze + sun * 0.62 + cloud,
            ];
    const e = Math.floor(Math.log2(Math.max(...rgb))) + 1;
    rgb.forEach((v, k) => (row[k * w + i] = Math.floor(v * 2 ** (8 - e))));
    row[3 * w + i] = 128 + e;
  }
  out.push(Buffer.from([2, 2, w >> 8, w & 255]));
  for (let p = 0; p < row.length; p += 128) out.push(Buffer.from([128]), row.subarray(p, p + 128));
}
writeFileSync(new URL('../apps/web/src/arena/daylight.hdr', import.meta.url), Buffer.concat(out));
