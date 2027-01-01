import { createHmac } from 'node:crypto';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** What an authenticator app on a phone shows (RFC 6238) for a key that was typed into it. */
export function totp(key: string, atMs = Date.now()): string {
  const bits = [...key.replace(/[^A-Z2-7]/g, '')]
    .map((l) => LETTERS.indexOf(l).toString(2).padStart(5, '0'))
    .join('');
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const count = Buffer.alloc(8);
  count.writeBigUInt64BE(BigInt(Math.floor(atMs / 30_000)));
  const h = createHmac('sha1', bytes).update(count).digest();
  const from = h[19]! & 0x0f;
  return String((h.readUInt32BE(from) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The code of a mail: it stands alone on a line of its own. */
export const codeIn = (words: string): string | null =>
  /^\s*(\d{3})\s?(\d{3})\s*$/m.exec(words)?.slice(1).join('') ?? null;
