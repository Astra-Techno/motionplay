/**
 * Keeps a clip or a picture on this device, when somebody asks for it: in the app it goes to the
 * gallery (Movies/MotionPlay or Pictures/MotionPlay), in a browser it is a download. It is never
 * sent anywhere.
 */
import { getNativeLink, type NativeLink } from '../input/nativeApp';
import type { Clip } from './recorder';

/** Bytes in one message to the app; a multiple of three, so every part is base64 of its own. */
export const PART_BYTES = 768 * 1024;
const ANSWER_MS = 30_000;

export interface Saved {
  readonly ok: boolean;
  /** Where it went, in the app's words. */
  readonly where?: string;
}

function base64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

let nextId = 1;
export async function saveInApp(
  clip: Pick<Clip, 'blob' | 'name' | 'mime'>,
  link: NativeLink,
  answerMs = ANSWER_MS,
): Promise<Saved> {
  const id = nextId++;
  let answer: (s: Saved) => void = () => undefined;
  const done = new Promise<Saved>((resolve) => (answer = resolve));
  const stop = link.subscribe((m) => {
    if (m.t === 'saved' && m.id === id)
      answer({ ok: m.ok, ...(m.where !== undefined ? { where: m.where } : {}) });
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { size } = clip.blob;
    for (let part = 0, at = 0; at < size; part++, at += PART_BYTES) {
      const piece = clip.blob.slice(at, at + PART_BYTES);
      const data = base64(new Uint8Array(await piece.arrayBuffer()));
      const last = at + PART_BYTES >= size;
      link.send({ t: 'save', id, part, data, last, name: clip.name, mime: clip.mime });
    }
    timer = setTimeout(() => answer({ ok: false }), answerMs);
    return await done;
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
    stop();
  }
}

export async function saveClip(clip: Clip): Promise<Saved> {
  const link = getNativeLink();
  if (link) return saveInApp(clip, link);
  const url = URL.createObjectURL(clip.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = clip.name;
  a.click();
  // The browser reads the file in its own time.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { ok: true, where: 'Downloads' };
}
