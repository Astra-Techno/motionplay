/** A picture file as a small logo that fits in the settings; null when it can't be read. */
const SIDE = 480;

export async function pictureToLogo(file: Blob): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || SIDE) * k));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || SIDE) * k));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    // WebP keeps see-through logos small; a browser that can't write it answers with PNG.
    const data = canvas.toDataURL('image/webp', 0.9);
    return data.length > 400_000 ? null : data;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
