/**
 * What can be found wrong in a screen without looking: words that are too small, cut off, under
 * something else, outside the window or hard to read. Both functions run in the page; what they
 * find is a hint for whoever looks at the picture, not a verdict.
 */

/** Every piece of text that is shown, with its place, its colour and what is wrong with it. */
export function readTexts({ least, lang }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = (colour) => {
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = colour;
    g.fillRect(0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data];
  };
  const faults = [];
  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const own = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent.replace(/\s+/g, ' ').trim();
    const el = walk.currentNode.parentElement;
    if (!text || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !seen(el)) continue;
    if (el.closest('.hud-details, [data-testid=diagnostics], .diagnostics')) continue;
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    // Only for a screen reader.
    const box = el.getBoundingClientRect();
    if (box.width <= 2 || box.height <= 2) continue;
    const style = getComputedStyle(el);
    const short = text.slice(0, 44);
    const fit = el.closest('[data-fit-scale]')?.dataset.fitScale ?? '1';
    const px = parseFloat(style.fontSize) * Number(fit);
    const say = (kind, more = '') => faults.push({ kind, text: short, more });
    if (least && (px * 1080) / innerHeight < least - 0.5)
      say('small', `${((px * 1080) / innerHeight).toFixed(1)} px`);
    if (!least && px < 11.5) say('small', `${px.toFixed(1)} px`);
    if (/motionplay/i.test(text)) say('old name');
    const tamil = /[\u0b80-\u0bff]/.test(text);
    if (lang === 'en' && tamil) say('Tamil on an English screen');
    if (lang === 'ta' && !tamil && /[a-z]{3,}.*[a-z]{2,}/i.test(text))
      say('English on a Tamil screen');
    let scrolls = false;
    for (let up = el; up && up !== document.body; up = up.parentElement) {
      const s = getComputedStyle(up);
      if (/auto|scroll/.test(s.overflowY + s.overflowX)) scrolls = true;
      if (scrolls || s.display === 'inline') continue;
      if (s.position === 'fixed') break; // nothing around it cuts it
      if (/hidden|clip/.test(s.overflowX + s.overflowY)) {
        const r = up.getBoundingClientRect();
        for (const t of rects)
          if (
            (s.overflowX !== 'visible' && (t.right > r.right + 2 || t.left < r.left - 2)) ||
            (s.overflowY !== 'visible' && (t.bottom > r.bottom + 4 || t.top < r.top - 4))
          ) {
            say('cut', `by .${String(up.className).split(' ')[0]}`);
            break;
          }
      }
    }
    let under = false;
    for (const t of rects) {
      if (t.right > innerWidth + 1 || t.left < -1 || t.bottom > innerHeight + 1 || t.top < -1) {
        if (!scrolls) say('outside');
        continue;
      }
      const top = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2);
      if (top && !top.contains(el) && !el.contains(top) && style.pointerEvents !== 'none') {
        const by = String(top.className?.baseVal ?? top.className).split(' ')[0];
        say('covered', `by ${top.tagName}.${by}`);
        under = true;
      }
    }
    if (under) continue; // behind a question: nobody has to read it now
    let alpha = 1;
    for (let up = el; up; up = up.parentElement) alpha *= Number(getComputedStyle(up).opacity);
    const [r, gr, b, a] = rgba(style.webkitTextFillColor || style.color);
    texts.push({
      text: short,
      px: Math.round(px * 10) / 10,
      colour: [r, gr, b],
      alpha: (alpha * a) / 255,
      off: el.closest(':disabled, [aria-disabled=true]') !== null,
      rects: rects.map(own),
      el: texts.length,
      node: el,
    });
  }
  // Words on words: two texts of different elements that share a place.
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const [one, two] = [texts[i], texts[j]];
      if (one.node === two.node) continue;
      if (
        one.rects.some((p) =>
          two.rects.some(
            (q) =>
              Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 3 &&
              Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > Math.min(p.h, q.h) * 0.3,
          ),
        )
      )
        faults.push({ kind: 'words on words', text: one.text, more: two.text });
    }
  for (const el of document.querySelectorAll('button, a[href], input, select')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !seen(el) || el.closest('.hud.collapsed')) continue;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
      let scrolls = false;
      for (let up = el.parentElement; up; up = up.parentElement)
        if (/auto|scroll/.test(getComputedStyle(up).overflowY)) scrolls = true;
      if (!scrolls)
        faults.push({
          kind: 'button outside',
          text: (el.dataset.testid ?? el.textContent.trim()).slice(0, 40),
          more: '',
        });
    }
  }
  return { faults, texts: texts.map(({ node, ...t }) => (void node, t)) };
}

/** Runs in a page of its own: the contrast of each text with the picture that lies behind it. */
export async function measure({ png, texts, width }) {
  const image = new Image();
  image.src = png;
  await image.decode();
  const k = image.width / width;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const light = ([r, gr, b]) => 0.2126 * linear(r) + 0.7152 * linear(gr) + 0.0722 * linear(b);
  const out = [];
  for (const t of texts) {
    if (t.off) continue;
    const ratios = [];
    for (const r of t.rects) {
      const x = Math.max(0, Math.floor(r.x * k));
      const y = Math.max(0, Math.floor((r.y + r.h * 0.15) * k));
      const w = Math.min(image.width - x, Math.ceil(r.w * k));
      const h = Math.min(image.height - y, Math.ceil(r.h * 0.7 * k));
      if (w < 1 || h < 1) continue;
      const { data } = g.getImageData(x, y, w, h);
      const step = Math.max(1, Math.floor((w * h) / 1500));
      for (let i = 0; i < w * h; i += step) {
        const back = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
        const ink = t.colour.map((c, n) => c * t.alpha + back[n] * (1 - t.alpha));
        const [a, b] = [light(ink), light(back)];
        ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
      }
    }
    if (!ratios.length) continue;
    ratios.sort((a, b) => a - b);
    const worst = ratios[Math.floor(ratios.length * 0.1)];
    if (worst < 4.5)
      out.push({ kind: 'contrast', text: t.text, more: `${worst.toFixed(1)}:1, ${t.px} px` });
  }
  return out;
}
