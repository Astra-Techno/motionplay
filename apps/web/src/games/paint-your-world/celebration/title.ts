/**
 * The words of a celebration as a picture: a quiet line, the name of the event, and a line below
 * for the guests or the company, with a logo over them. The same drawing serves the stage, the
 * preview of the event set-up and nothing else has to know how letters are laid out.
 */
export interface TitleWords {
  readonly line: string;
  readonly title: string;
  readonly below: string;
  readonly logo: CanvasImageSource | null;
  /** Width by height of the logo. */
  readonly logoShape: number;
  /** The logo is too dark for the night: it stands on a light plate. */
  readonly logoPlate: boolean;
  readonly letters: readonly [string, string, string];
  /** On a white background the letters are ink. */
  readonly ink: boolean;
}
/** Units: how wide and high the picture is on the stage. */
export const TITLE_SHAPE = 3.2;

const HEAD = "'PW Head', 'PW Tamil', system-ui, 'Noto Sans Tamil', sans-serif";
const TEXT = "'PW Text', 'PW Tamil', system-ui, 'Noto Sans Tamil', sans-serif";
const isTamil = (s: string): boolean => /[\u0b80-\u0bff]/.test(s);

export async function loadLetters(words: string): Promise<void> {
  try {
    const faces = ["300 80px 'PW Head'", "500 40px 'PW Text'"];
    if (isTamil(words)) faces.push("400 80px 'PW Tamil'");
    await Promise.all(faces.map((f) => document.fonts.load(f, words)));
  } catch {
    /* the device's own letters */
  }
}

/** Breaks a long name where both lines are about as long. Pure. */
export function inLines(title: string, wide: (s: string) => number, room: number): string[] {
  const parts = title.trim().split(/\s+/);
  if (wide(title) <= room || parts.length < 2) return [title.trim()];
  let best = [title.trim()];
  let least = Infinity;
  for (let i = 1; i < parts.length; i++) {
    const two = [parts.slice(0, i).join(' '), parts.slice(i).join(' ')];
    const longest = Math.max(...two.map(wide));
    if (longest < least) [best, least] = [two, longest];
  }
  return best;
}

type Ctx = CanvasRenderingContext2D;
type Spaced = Ctx & { letterSpacing?: string };
const space = (g: Ctx, px: number): void => {
  if ('letterSpacing' in g) (g as Spaced).letterSpacing = `${px}px`;
};

/** Draws into the whole canvas, words in the middle; returns how high they stand (0..1). */
export function paintTitle(g: Ctx, w: TitleWords): number {
  let { width: W, height: H } = g.canvas;
  g.clearRect(0, 0, W, H);
  const u = H / 100;
  const room = W * 0.94;
  const title = w.title.trim();
  const tamil = isTamil(title);
  const headFace = (px: number): string => `${tamil ? 400 : 300} ${px}px ${HEAD}`;
  // As large as it fits: one line if that stays large enough, else two.
  const logo = w.logo ? (title ? 24 : 58) * u : 0;
  let size = (w.logo ? 30 : 40) * u;
  g.font = headFace(size);
  space(g, tamil ? 0 : -size * 0.03);
  const wide = (s: string): number => g.measureText(s).width;
  const lines = title ? inLines(title, (s) => wide(s) * 0.72, room) : [];
  if (lines.length > 1) size *= 0.72;
  g.font = headFace(size);
  space(g, tamil ? 0 : -size * 0.03);
  const longest = Math.max(1, ...lines.map(wide));
  if (longest > room) size *= room / longest;
  const small = 7.6 * u;
  const gap = (tamil ? 1.24 : 1.02) * size;
  const over = w.line ? small * 1.15 : 0;
  const under = w.below ? small * 2.5 : 0;
  // A plate is larger than its logo.
  const logoRoom = logo * (w.logoPlate ? 1.42 : 1.16);
  const block = logoRoom + over + lines.length * gap + under;
  // Tall letters under a logo: everything a little smaller, so nothing is cut off.
  const all = H;
  const fit = Math.min(1, (H * 0.95) / block);
  g.save();
  g.scale(fit, fit);
  W /= fit;
  H /= fit;
  let y = Math.max(2 * u, (H - block) / 2);
  const top = y;

  const [light, middle, deep] = w.ink ? (['#5b3a10', '#7c4d12', '#3d2a14'] as const) : w.letters;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const shade = (blur: number, a: number): void => {
    g.shadowColor = w.ink ? `rgba(255, 255, 255, ${a})` : `rgba(4, 3, 10, ${a})`;
    g.shadowBlur = blur;
  };
  /** A line drawn twice: first its quiet dark halo, then the letters. */
  const write = (s: string, x: number, at: number): void => {
    shade(9 * u, 0.62);
    g.fillText(s, x, at);
    shade(2.2 * u, 0.5);
    g.fillText(s, x, at);
    g.shadowColor = 'transparent';
    g.fillText(s, x, at);
  };

  if (w.logo) {
    let [lw, lh] = [logo * w.logoShape, logo];
    if (lw > room * 0.6) [lw, lh] = [room * 0.6, (room * 0.6) / w.logoShape];
    const x = (W - lw) / 2;
    const ly = y + (logo - lh) / 2 + (w.logoPlate ? lh * 0.16 : 0);
    shade(8 * u, 0.55);
    if (w.logoPlate) {
      const pad = lh * 0.16;
      // Not quite white: it must not glow over the logo's own colours.
      g.fillStyle = 'rgba(208, 205, 199, 0.97)';
      g.beginPath();
      roundRect(g, x - pad * 1.4, ly - pad, lw + pad * 2.8, lh + pad * 2, lh * 0.2);
      g.fill();
      g.shadowColor = 'transparent';
    }
    g.drawImage(w.logo, x, ly, lw, lh);
    g.shadowColor = 'transparent';
    y += logoRoom;
  }
  if (w.line) {
    const spaced = !isTamil(w.line);
    g.font = `500 ${small * (spaced ? 0.8 : 0.98)}px ${TEXT}`;
    space(g, spaced ? small * 0.16 : 0);
    g.fillStyle = middle;
    write(fitted(g, spaced ? w.line.toUpperCase() : w.line, room), W / 2, y + small * 0.8);
    y += over;
  }
  g.font = headFace(size);
  space(g, tamil ? 0 : -size * 0.03);
  for (const line of lines) {
    const foot = y + gap * (tamil ? 0.8 : 0.83);
    const fill = g.createLinearGradient(0, foot - size * 0.78, 0, foot + size * 0.12);
    fill.addColorStop(0, light);
    fill.addColorStop(0.52, middle);
    fill.addColorStop(1, deep);
    g.fillStyle = fill;
    write(line, W / 2, foot);
    y += gap;
  }
  if (w.below) {
    // A fine line that opens from the middle, with one bead of light in it.
    const at = y + small * 0.55;
    const half = Math.min(room * 0.24, Math.max(longest * 0.3, 60));
    const thread = g.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
    thread.addColorStop(0, `${deep}00`);
    thread.addColorStop(0.5, light);
    thread.addColorStop(1, `${deep}00`);
    g.fillStyle = thread;
    g.fillRect(W / 2 - half, at - 0.22 * u, half * 2, 0.44 * u);
    g.beginPath();
    g.ellipse(W / 2, at, 1.5 * u, 0.95 * u, 0, 0, 7);
    g.fillStyle = light;
    g.fill();
    g.font = `500 ${small * 0.98}px ${TEXT}`;
    space(g, isTamil(w.below) ? 0 : small * 0.035);
    g.fillStyle = light;
    write(fitted(g, w.below, room), W / 2, y + small * 1.95);
    y += under;
  }
  space(g, 0);
  g.restore();
  return ((y - top) * fit) / all;
}
/** Makes the letters smaller until the line fits, then lets the rest go. */
function fitted(g: Ctx, s: string, room: number): string {
  const wide = g.measureText(s).width;
  if (wide <= room) return s;
  const k = Math.max(0.62, room / wide);
  g.font = g.font.replace(/([\d.]+)px/, (_, n: string) => `${Number(n) * k}px`);
  let out = s;
  while (out.length > 4 && g.measureText(`${out}…`).width > room) out = out.slice(0, -1);
  return out === s ? s : `${out.trim()}…`;
}
/** `roundRect` of the canvas is missing on older TVs. */
function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
