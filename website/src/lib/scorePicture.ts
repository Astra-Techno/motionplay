/** The picture people send to their friends: the game, the score and where to find it. No photo. */
import { drawing, type ActNow } from '../body/acts';

export interface PictureWords {
  /** For example "I caught 24 stars". */
  readonly line: string;
  readonly points: string;
  readonly name: string;
  readonly game: string;
  readonly dare: string;
  readonly brand: string;
  readonly address: string;
}
export const pictureSize = { width: 1080, height: 1350 } as const;
const colours = { white: '#f8fafc', cyan: '#22d3ee', lime: '#a3e635', midnight: '#080b16' };
const fonts = `'Space Grotesk', 'Anek Tamil', 'Noto Sans Tamil', sans-serif`;

async function pictureOf(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Fits text on one line by making it smaller. */
function write(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  most: number,
  weight = 700,
) {
  let s = size;
  do ctx.font = `${weight} ${s}px ${fonts}`;
  while (ctx.measureText(text).width > most && (s -= 2) > 20);
  ctx.fillText(text, x, y);
}

export async function drawScore(words: PictureWords, cover: string, act: ActNow): Promise<Blob> {
  const { width, height } = pictureSize;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  await Promise.all([
    document.fonts.load(`700 80px 'Space Grotesk'`),
    document.fonts.load(`700 80px 'Anek Tamil'`, 'த'),
  ]).catch(() => undefined);
  ctx.fillStyle = colours.midnight;
  ctx.fillRect(0, 0, width, height);

  const image = await pictureOf(cover);
  const top = 760;
  const k = Math.max(width / image.naturalWidth, top / image.naturalHeight);
  // The covers have their hero on the right: that side stays.
  const spare = image.naturalWidth * k - width;
  ctx.drawImage(image, -spare * 0.75, 0, image.naturalWidth * k, image.naturalHeight * k);
  ctx.fillStyle = colours.midnight;
  ctx.beginPath();
  ctx.moveTo(0, 700);
  ctx.lineTo(width, 590);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();

  // The player who did it.
  const d = drawing(act);
  const size = 300;
  const at = (p: readonly [number, number]) => [870 + p[0] * size, 1130 + p[1] * size] as const;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 27;
  for (const limb of d.limbs) {
    ctx.strokeStyle =
      limb.side === 'left' ? colours.cyan : limb.side === 'right' ? colours.lime : colours.white;
    ctx.beginPath();
    for (const p of limb.points) ctx.lineTo(...at(p));
    ctx.stroke();
  }
  ctx.fillStyle = colours.white;
  ctx.beginPath();
  ctx.arc(...at(d.head), 40, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  write(ctx, words.game, 64, 800, 46, 560, 600);
  ctx.fillStyle = colours.lime;
  write(ctx, words.points, 56, 1010, 230, 600);
  ctx.fillStyle = colours.white;
  write(ctx, words.line, 64, 1088, 54, 560);
  if (words.name) write(ctx, words.name, 64, 1150, 44, 560, 500);
  ctx.fillStyle = 'rgb(255 255 255 / 14%)';
  ctx.fillRect(64, 1196, width - 128, 3);
  ctx.fillStyle = colours.white;
  write(ctx, words.dare, 64, 1262, 42, width - 128, 600);
  ctx.fillStyle = colours.cyan;
  write(ctx, [words.brand, words.address].filter(Boolean).join('  ·  '), 64, 1312, 34, 950, 500);

  return new Promise((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/jpeg', 0.92),
  );
}
