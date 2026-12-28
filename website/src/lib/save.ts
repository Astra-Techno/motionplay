/** Hands a picture to the person: the phone's share sheet where there is one, else a download. */
interface Frame {
  use(name: 'downloads'): Promise<{
    save(f: { filename: string; data: Blob }): Promise<unknown>;
  } | null>;
}

export async function givePicture(blob: Blob, filename: string, text = ''): Promise<boolean> {
  const file = new File([blob], filename, { type: blob.type });
  const data: ShareData = { files: [file], ...(text ? { text } : {}) };
  // The owner's private copy runs inside another page, which has its own way to save a file.
  const frame = __PRIVATE__ ? (window as unknown as { claude?: Frame }).claude : undefined;
  if (frame) {
    try {
      const files = await frame.use('downloads');
      await files?.save({ filename, data: blob });
      return files !== null;
    } catch (err) {
      console.warn('[save]', err);
      return false;
    }
  }
  // A mouse has no share sheet worth opening: there the file is saved.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return true;
    } catch (err) {
      return err instanceof DOMException && err.name === 'AbortError';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}

/** Copies a link; false where the browser does not let a page do that. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
