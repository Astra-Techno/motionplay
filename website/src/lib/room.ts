/**
 * Puts a screen with a game on it into a photo of somebody's space. Everything happens on their device: the
 * photo is only ever drawn on the canvas of the page. The placing is pure.
 */
export interface Placed {
  /** Middle of the screen and its width, in shares of the photo's width and height. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** Turned away from the front, -1 (its left side is further away) to 1. */
  readonly turn: number;
  readonly stand: boolean;
}
export const start: Placed = { x: 0.5, y: 0.45, size: 0.42, turn: 0, stand: true };
const clamp = (v: number, from: number, to: number) => Math.min(to, Math.max(from, v));

export const place = (p: Placed): Placed => ({
  ...p,
  x: clamp(p.x, 0, 1),
  y: clamp(p.y, 0, 1),
  size: clamp(p.size, 0.08, 1.2),
  turn: clamp(p.turn, -1, 1),
});

export interface Strip {
  readonly x: number;
  readonly top: number;
  readonly height: number;
}
/** Edges of the screen at `t` (0 left to 1 right): the further side is smaller. */
export function edgeAt(p: Placed, w: number, h: number, t: number): Strip {
  const wide = p.size * w * Math.cos(p.turn * 1.05);
  const tall = (p.size * w * 9) / 16;
  const deep = Math.sin(p.turn * 1.05) * 0.42;
  const near = (side: number) => 1 / (1 + side * deep);
  const [a, b] = [near(-0.5), near(0.5)];
  // Straight edges in the room stay straight in the picture.
  const scale = a + (b - a) * t;
  return {
    x: p.x * w + (t - 0.5) * wide,
    top: p.y * h - (tall * scale) / 2,
    height: tall * scale,
  };
}

function shape(ctx: CanvasRenderingContext2D, p: Placed, w: number, h: number, grow: number) {
  const [l, r] = [edgeAt(p, w, h, 0), edgeAt(p, w, h, 1)];
  ctx.beginPath();
  ctx.moveTo(l.x - grow, l.top - grow);
  ctx.lineTo(r.x + grow, r.top - grow);
  ctx.lineTo(r.x + grow, r.top + r.height + grow);
  ctx.lineTo(l.x - grow, l.top + l.height + grow);
  ctx.closePath();
}

type Drawable = CanvasImageSource;
const sizeOf = (d: Drawable): [number, number] =>
  d instanceof HTMLVideoElement
    ? [d.videoWidth, d.videoHeight]
    : d instanceof HTMLImageElement
      ? [d.naturalWidth, d.naturalHeight]
      : [(d as HTMLCanvasElement).width, (d as HTMLCanvasElement).height];

/** The photo, and in front of it the TV with the game. */
export function paintRoom(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  photo: Drawable,
  screen: Drawable | null,
  placed: Placed,
  /** Upright strips the slanted picture is cut into: fewer while the film runs. */
  most = 240,
) {
  ctx.drawImage(photo, 0, 0, w, h);
  const p = place(placed);
  const unit = p.size * w;
  const bottom = edgeAt(p, w, h, 0.5);
  const under = bottom.top + bottom.height;
  // Light from the screen on what is around it.
  const glow = ctx.createRadialGradient(
    p.x * w,
    p.y * h,
    unit * 0.2,
    p.x * w,
    p.y * h,
    unit * 0.95,
  );
  glow.addColorStop(0, 'rgb(150 200 255 / 20%)');
  glow.addColorStop(1, 'rgb(150 200 255 / 0%)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  if (p.stand) {
    const floor = under + unit * 0.36;
    ctx.fillStyle = 'rgb(0 0 0 / 35%)';
    ctx.beginPath();
    ctx.ellipse(p.x * w, floor, unit * 0.34, unit * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15181f';
    ctx.fillRect(p.x * w - unit * 0.026, under - 2, unit * 0.052, unit * 0.35);
    ctx.beginPath();
    ctx.ellipse(p.x * w, floor - unit * 0.012, unit * 0.2, unit * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
    // The phone that watches the player.
    ctx.fillStyle = '#22262f';
    ctx.fillRect(p.x * w - unit * 0.05, under + unit * 0.045, unit * 0.1, unit * 0.055);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(p.x * w + unit * 0.034, under + unit * 0.072, unit * 0.006, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0b0d12';
  shape(ctx, p, w, h, unit * 0.014);
  ctx.fill();
  if (!screen) return;
  const [sw, sh] = sizeOf(screen);
  if (!sw || !sh) return;
  // Thin upright strips give the slant; enough of them that no steps show.
  const strips = p.turn === 0 ? 1 : Math.min(most, Math.ceil(unit / 3));
  for (let i = 0; i < strips; i++) {
    const [a, b] = [edgeAt(p, w, h, i / strips), edgeAt(p, w, h, (i + 1) / strips)];
    ctx.drawImage(
      screen,
      (i / strips) * sw,
      0,
      sw / strips,
      sh,
      a.x,
      (a.top + b.top) / 2,
      b.x - a.x + (i + 1 < strips ? 0.7 : 0),
      (a.height + b.height) / 2,
    );
  }
}
