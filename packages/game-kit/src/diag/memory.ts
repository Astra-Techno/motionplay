/** Memory the page's own code uses, where the browser tells (Chromium and the app's WebView). */
export function pageMemory(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory;
  return typeof m?.usedJSHeapSize === 'number' ? m.usedJSHeapSize : null;
}
