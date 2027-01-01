/** Receipts and tables onto this device, the way clips are saved. Nothing is sent anywhere. */
import { getNativeLink } from '../input/nativeApp';
import { saveClip, type Saved } from '../studio/save';
import { stationName, type StudioSettings } from '../venue/settings';
import type { Charge } from '../venue/types';
import { dateOf, METHOD_NAMES, rupees, timeOf, w } from './words';

/** An older app knows pictures and clips only, and would keep a table under a wrong name. */
export function canSaveFiles(): boolean {
  const link = getNativeLink();
  return !link || (link.appInfo?.()?.can.includes('documents') ?? false);
}

export async function saveText(name: string, text: string, mime: string): Promise<Saved> {
  if (!canSaveFiles()) return { ok: false };
  return saveClip(file(name, new Blob([text], { type: mime }), mime));
}
const file = (name: string, blob: Blob, mime: string) => ({
  blob,
  name,
  mime,
  seconds: 0,
  width: 0,
  height: 0,
});

export interface ReceiptLine {
  readonly left: string;
  readonly right: string;
  readonly strong?: boolean;
}
export interface ReceiptText {
  readonly title: string;
  readonly head: readonly string[];
  readonly lines: readonly ReceiptLine[];
  readonly foot: string;
}
/** What stands on a receipt: nothing about who played. */
export function receiptText(c: Charge, settings: StudioSettings): ReceiptText {
  const lines: ReceiptLine[] = [
    { left: w('Receipt'), right: c.receipt ?? w('not paid yet') },
    {
      left: w('Date'),
      right: `${dateOf(c.confirmedAt ?? c.at)}, ${timeOf(c.confirmedAt ?? c.at)}`,
    },
    { left: w('Station'), right: stationName(settings, c.station) },
    { left: c.packageName, right: rupees(c.pricePaise) },
  ];
  if (c.discountPaise)
    lines.push({
      left: w('Discount: {reason}', { reason: c.reason }),
      right: rupees(-c.discountPaise),
    });
  lines.push({ left: w('Total'), right: rupees(c.duePaise), strong: true });
  if (c.method && c.state === 'confirmed')
    lines.push({ left: w('Paid by'), right: w(METHOD_NAMES[c.method]) });
  if (c.refundedPaise) lines.push({ left: w('Refunded'), right: rupees(c.refundedPaise) });
  return {
    title: settings.studioName || w('Receipt'),
    head: [
      ...settings.receiptHeader.split('\n').map((l) => l.trim()),
      settings.gstNumber && `GSTIN ${settings.gstNumber}`,
    ].filter(Boolean),
    lines,
    foot: w('Thank you for playing!'),
  };
}

const WIDTH = 720;
/** The receipt as a picture, to send on or to print from the gallery. */
export async function saveReceipt(c: Charge, settings: StudioSettings): Promise<Saved> {
  const text = receiptText(c, settings);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = 260 + 40 * text.head.length + 56 * text.lines.length;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false };
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  ctx.fillStyle = '#111';
  const font = (size: number, weight = 400) =>
    (ctx.font = `${weight} ${size}px 'MP Text', system-ui, sans-serif`);
  let y = 80;
  ctx.textAlign = 'center';
  font(44, 700);
  ctx.fillText(text.title, WIDTH / 2, y, WIDTH - 80);
  font(26);
  for (const line of text.head) ctx.fillText(line, WIDTH / 2, (y += 40), WIDTH - 80);
  y += 30;
  for (const l of text.lines) {
    y += 56;
    font(28, l.strong ? 700 : 400);
    ctx.textAlign = 'left';
    ctx.fillText(l.left, 40, y, 400);
    ctx.textAlign = 'right';
    ctx.fillText(l.right, WIDTH - 40, y, 260);
  }
  ctx.textAlign = 'center';
  font(26);
  ctx.fillText(text.foot, WIDTH / 2, y + 80);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  return blob
    ? saveClip(file(`receipt-${c.receipt ?? c.id.slice(0, 8)}.png`, blob, 'image/png'))
    : { ok: false };
}
