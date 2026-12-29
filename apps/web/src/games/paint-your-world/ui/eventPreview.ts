/** The event as a small picture beside its words, drawn by the same hand as the stage. */
import { loadLetters, paintTitle, type TitleWords } from '../celebration/title';
import { plainLine, plainTitle, themeOf } from '../celebration/themes';
import { event } from '../exhibition/event';
import { lineBelow } from '../exhibition/eventConfig';
import { settings } from '../state';
import { placeArt } from './placeArt';

const load = async (url: string | null | undefined): Promise<HTMLImageElement | null> => {
  if (!url) return null;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
};
/** The words above the picture, as the stage has them. */
export function eventWords(): Pick<TitleWords, 'line' | 'title' | 'below'> {
  const say = settings.language;
  const theme = event.theme ? themeOf(event.theme) : null;
  const greeting = theme ? theme.greeting[say] : plainTitle[say];
  return {
    line: event.welcome || (theme ? theme.line[say] : plainLine[say]),
    title: event.name || (event.logo && !event.welcome ? '' : greeting),
    below: lineBelow(event, 0),
  };
}
let turn = 0;
export async function paintPreview(canvas: HTMLCanvasElement): Promise<void> {
  const mine = ++turn;
  const words = eventWords();
  const theme = themeOf(event.theme);
  const [back, logo] = await Promise.all([
    load(event.background ?? placeArt[theme.id]),
    load(event.logo?.url),
    loadLetters(`${words.line}${words.title}${words.below}`),
  ]);
  if (mine !== turn) return;
  const g = canvas.getContext('2d')!;
  const { width: W, height: H } = canvas;
  g.fillStyle = '#0c0a12';
  g.fillRect(0, 0, W, H);
  if (back) {
    const k = Math.max(W / back.naturalWidth, H / back.naturalHeight);
    const [w, h] = [back.naturalWidth * k, back.naturalHeight * k];
    g.drawImage(back, (W - w) / 2, (H - h) / 2, w, h);
    if (event.background) {
      g.fillStyle = 'rgba(4, 4, 8, 0.38)';
      g.fillRect(0, 0, W, H);
    }
  }
  const title = document.createElement('canvas');
  [title.width, title.height] = [960, 330];
  const high = paintTitle(title.getContext('2d')!, {
    ...words,
    logo,
    logoShape: event.logo?.shape ?? 1,
    logoPlate: event.logo?.plate ?? false,
    letters: theme.letters,
    ink: false,
  });
  const w = W * 0.66;
  const h = (w * title.height) / title.width;
  g.drawImage(title, (W - w) / 2, H * 0.07 - (h * (1 - high)) / 2, w, h);
  if (!event.colours) return;
  // The two colours as one stroke of light.
  const ink = g.createLinearGradient(W * 0.24, 0, W * 0.76, 0);
  event.colours.forEach((c, i) => ink.addColorStop(i, c));
  g.strokeStyle = ink;
  g.lineCap = 'round';
  g.shadowColor = event.colours[0];
  for (const [wide, blur] of [
    [7, 26],
    [3, 8],
  ] as const) {
    g.lineWidth = wide;
    g.shadowBlur = blur;
    g.beginPath();
    g.moveTo(W * 0.24, H * 0.7);
    g.bezierCurveTo(W * 0.42, H * 0.4, W * 0.56, H * 0.96, W * 0.76, H * 0.62);
    g.stroke();
  }
  g.shadowBlur = 0;
}
