/**
 * Small pages without a server: what they show travels inside the link itself, after the #. That
 * part is never sent to any server, so only people who were given the link can read it. Pure.
 */

/** The fullest class or results page is about half as long; anything longer was not made here. */
export const longestPacked = 8000;

export function pack(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** What was packed, or null when the link was cut short, changed or is too long. */
export function unpack(text: string): unknown {
  if (text.length > longestPacked || !/^[\w-]+$/.test(text)) return null;
  try {
    const raw = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
}

/** One line of somebody's text, without control signs and not longer than `most`. */
export function line(value: unknown, most: number): string {
  if (typeof value !== 'string') return '';
  const clean = value.replace(/(?:(?![\u200c\u200d])[\p{Cc}\p{Cf}])+/gu, ' ').replace(/\s+/g, ' ');
  return [...clean.trim()].slice(0, most).join('').trim();
}
