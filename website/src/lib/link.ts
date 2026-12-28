/**
 * Small pages without a server: what they show travels inside the link itself, after the #. That
 * part is never sent to any server, so only people who were given the link can read it. Pure.
 */
export function pack(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** What was packed, or null when the link was cut short or changed. */
export function unpack(text: string): unknown {
  try {
    const raw = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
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
