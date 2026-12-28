/** The message that opens in WhatsApp, already filled in. Pure. */
import { site } from '../../site.config';

/** True while no number is set: the visitor (or the owner, trying it) picks the chat. */
export const testMode = !/^\d{8,15}$/.test(site.whatsapp);

export const whatsappLink = (text: string): string =>
  `https://wa.me/${testMode ? '' : site.whatsapp}?text=${encodeURIComponent(text)}`;

/** Lines with something to say, one under the other. */
export const message = (...lines: (string | false | null | undefined)[]): string =>
  lines.filter((l): l is string => typeof l === 'string' && l.trim() !== '').join('\n');
