/**
 * The studio's small mark in the corner of a picture or a film: a brush stroke that closes to a
 * ring, and the name. Quiet enough to belong to the artwork.
 */
const INK = { dark: '255, 255, 255', light: '24, 28, 48' } as const;

const FACE = "600 20px 'MP Text'";
/** The letters are there before the first mark is painted; without them it uses plain ones. */
export async function loadSignature(): Promise<void> {
  try {
    await document.fonts?.load(FACE);
  } catch {
    /* plain letters */
  }
}

/** `light`: the ground is white, so the mark is dark. */
export function paintSignature(
  ctx: CanvasRenderingContext2D,
  size: { readonly width: number; readonly height: number },
  light: boolean,
): void {
  const u = Math.min(size.width, size.height) / 100;
  const ink = INK[light ? 'light' : 'dark'];
  const text = 1.75 * u;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = `600 ${text}px 'MP Text', system-ui, sans-serif`;
  const y = size.height - 3.6 * u;
  let x = size.width - 3.6 * u;
  if (!light) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 0.9 * u;
  }
  const write = (words: string, share: number): void => {
    ctx.fillStyle = `rgba(${ink}, ${share})`;
    ctx.fillText(words, x, y);
    x -= ctx.measureText(words).width;
  };
  write('MotionPlay', 0.62);
  write('  ·  ', 0.45);
  write('Paint Your World', 0.88);

  // The ring: one turn of a brush, thick where it begins and gone where it ends.
  const r = 1.05 * u;
  const [cx, cy] = [x - 1.1 * u - r, y - 0.06 * u];
  const steps = 40;
  ctx.shadowBlur = 0;
  ctx.lineCap = 'round';
  const [a, b] = light
    ? [
        [176, 116, 20],
        [190, 40, 100],
      ]
    : [
        [255, 206, 110],
        [255, 122, 160],
      ];
  for (let i = 0; i < steps; i++) {
    const k = i / steps;
    const from = -0.9 + k * Math.PI * 1.86;
    const mix = a!.map((v, j) => Math.round(v + (b![j]! - v) * k));
    ctx.strokeStyle = `rgba(${mix.join(', ')}, ${0.95 - 0.45 * k})`;
    ctx.lineWidth = u * (0.46 - 0.36 * k);
    ctx.beginPath();
    ctx.arc(cx, cy, r, from, from + 0.2);
    ctx.stroke();
  }
  ctx.restore();
}
