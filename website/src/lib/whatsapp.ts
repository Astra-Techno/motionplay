/** The message that opens in WhatsApp, already filled in. */
import { settings } from '../settings';

/** '' while no number is set: then there is no WhatsApp button anywhere. */
export const whatsappLink = (text: string): string =>
  /^\d{8,15}$/.test(settings.contact.whatsapp)
    ? `https://wa.me/${settings.contact.whatsapp}?text=${encodeURIComponent(text)}`
    : '';

/** Lines with something to say, one under the other. */
export const message = (...lines: (string | false | null | undefined)[]): string =>
  lines.filter((l): l is string => typeof l === 'string' && l.trim() !== '').join('\n');
