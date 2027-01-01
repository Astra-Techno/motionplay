/** The event's mark in the lower left corner of a saved picture or a film: its logo and its name. */
import { settings, tools } from '../state';
import { event } from './event';

let image: HTMLImageElement | null = null;
let of = '';
/** The logo is ready before the first picture needs it. */
export async function loadEventMark(): Promise<void> {
  const url = event.logo?.url ?? '';
  if (url === of) return;
  of = url;
  image = null;
  if (!url) return;
  const next = new Image();
  next.src = url;
  try {
    await next.decode();
    if (of === url) image = next;
  } catch {
    /* the name is enough */
  }
}

export function paintEventMark(
  ctx: CanvasRenderingContext2D,
  size: { readonly width: number; readonly height: number },
  light: boolean,
): void {
  if (!event.branding || (!event.on && tools.mode !== 'celebration')) return;
  // Celebration Art has the name in the picture already.
  const name = tools.mode === 'celebration' ? '' : event.name || event.company;
  const u = Math.min(size.width, size.height) / 100;
  let x = 3.6 * u;
  const y = size.height - 5 * u;
  ctx.save();
  ctx.shadowColor = light ? 'transparent' : 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 1.2 * u;
  if (image && event.logo) {
    let h = 6.4 * u;
    let w = h * event.logo.shape;
    if (w > 30 * u) [w, h] = [30 * u, (30 * u) / event.logo.shape];
    if (event.logo.plate && !light) {
      const pad = 0.9 * u;
      ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
      ctx.fillRect(x - pad, y - h / 2 - pad, w + pad * 2, h + pad * 2);
      ctx.shadowColor = 'transparent';
    }
    ctx.drawImage(image, x, y - h / 2, w, h);
    x += w + 1.8 * u;
  }
  if (name) {
    ctx.fillStyle = light ? 'rgba(24, 28, 48, 0.85)' : 'rgba(255, 255, 255, 0.9)';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${2.5 * u}px 'PW Head', 'PW Tamil', system-ui, sans-serif`;
    if (settings.language === 'ta') ctx.font = `500 ${2.3 * u}px 'PW Tamil', system-ui, sans-serif`;
    ctx.fillText(name, x, y);
  }
  ctx.restore();
}
