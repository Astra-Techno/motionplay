/** The picture of a result that people send to others: the game, the score and where to find it. */
export interface PictureWords {
  readonly title: string;
  readonly points: string;
  /** Beneath the number, for example "points in 30 seconds". */
  readonly line: string;
  readonly name: string;
  readonly under: string;
  readonly brand: string;
  readonly address: string;
}
export const pictureSize = { width: 1080, height: 1350 } as const;
const colours = {
  ink: '#172033',
  white: '#ffffff',
  cream: '#ffe7a3',
  mute: '#b4bed0',
  line: '#46536b',
};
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
  y: number,
  size: number,
  colour: string,
  weight = 600,
) {
  let s = size;
  do ctx.font = `${weight} ${s}px ${fonts}`;
  while (ctx.measureText(text).width > pictureSize.width - 2 * edge && (s -= 2) > 20);
  ctx.fillStyle = colour;
  ctx.fillText(text, edge, y);
}
const edge = 72;

export async function drawScore(words: PictureWords, cover: string, accent: string): Promise<Blob> {
  const { width, height } = pictureSize;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  await Promise.all([
    document.fonts.load(`600 80px 'Space Grotesk'`),
    document.fonts.load(`600 80px 'Anek Tamil'`, 'த'),
  ]).catch(() => undefined);
  ctx.fillStyle = colours.ink;
  ctx.fillRect(0, 0, width, height);

  const image = await pictureOf(cover);
  const high = 608;
  const k = Math.max(width / image.naturalWidth, high / image.naturalHeight);
  const [w, h] = [width / k, high / k];
  ctx.drawImage(
    image,
    (image.naturalWidth - w) / 2,
    (image.naturalHeight - h) / 2,
    w,
    h,
    0,
    0,
    width,
    high,
  );
  ctx.fillStyle = accent;
  ctx.fillRect(0, high, width, 10);

  ctx.textBaseline = 'alphabetic';
  write(ctx, words.title, 716, 46, colours.white);
  write(ctx, words.points, 946, 236, colours.cream);
  write(ctx, words.line, 1040, 46, colours.white, 500);
  write(ctx, [words.name, words.under].filter(Boolean).join(' · '), 1104, 38, colours.mute, 500);
  ctx.fillStyle = colours.line;
  ctx.fillRect(edge, 1172, width - 2 * edge, 2);
  write(ctx, words.brand, 1250, 44, colours.white);
  if (words.address) write(ctx, words.address, 1300, 34, colours.mute, 500);

  return new Promise((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/jpeg', 0.92),
  );
}
