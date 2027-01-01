/**
 * Many pictures on few small sheets, so that somebody can look through a whole walk quickly. Only the plan: what
 * stands where. sheets.mjs draws it. Pure.
 */
export interface Picture {
  /** Such as app-phone-en-sign-in.png */
  readonly file: string;
  readonly width: number;
  readonly height: number;
}
export interface Cell {
  readonly file: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** A long page is cut into pieces that stand side by side: how far down this one begins. */
  readonly from: number;
}
export interface Sheet {
  readonly name: string;
  readonly height: number;
  readonly cells: readonly Cell[];
}
export const SHEET_WIDTH = 900;
const GAP = 12;
const LABEL = 20;
const PIECE = 1000;
const SHEET_HEIGHT = 2200;

/** One walk: what was looked at, on which screen, in which language. */
const WALK =
  /^((?:app|website|dashboard)-(phone-wide|phone|tablet|tv1080|tv|desktop)(?:-(?:en|ta)(?=-))?)-(.+)\.png$/;

/** In the order of the list: the order in which the pictures were taken. */
export function planSheets(pictures: readonly Picture[]): Sheet[] {
  const walks = new Map<string, { columns: number; pictures: (Picture & { label: string })[] }>();
  for (const p of pictures) {
    const [, walk, size, label] = WALK.exec(p.file) ?? [];
    if (!walk || !label) throw new Error(`Of which walk is ${p.file}?`);
    const columns = size === 'phone' || size === 'tablet' ? 3 : 2;
    if (!walks.has(walk)) walks.set(walk, { columns, pictures: [] });
    walks.get(walk)!.pictures.push({ ...p, label });
  }
  const sheets: Sheet[] = [];
  for (const [walk, { columns, pictures: all }] of walks) {
    const width = Math.floor((SHEET_WIDTH - GAP * (columns + 1)) / columns);
    const pieces = all.flatMap((p) => {
      const high = Math.ceil((p.height * width) / p.width);
      const n = Math.ceil(high / PIECE);
      return Array.from({ length: n }, (_, i) => ({
        file: p.file,
        label: n === 1 ? p.label : `${p.label}, ${i + 1} of ${n}`,
        from: i * PIECE,
        height: Math.min(PIECE, high - i * PIECE),
      }));
    });
    let cells: Cell[] = [];
    let y = GAP;
    let count = 0;
    const end = (): void => {
      if (!cells.length) return;
      sheets.push({
        name: `${walk}-${String(++count).padStart(2, '0')}.jpg`,
        height: y,
        cells,
      });
      cells = [];
      y = GAP;
    };
    for (let i = 0; i < pieces.length; i += columns) {
      const row = pieces.slice(i, i + columns);
      const high = LABEL + Math.max(...row.map((p) => p.height)) + GAP;
      if (y + high > SHEET_HEIGHT) end();
      cells.push(...row.map((p, c) => ({ ...p, x: GAP + c * (width + GAP), y, width })));
      y += high;
    }
    end();
  }
  return sheets;
}

/** One sheet as a page; `place` is the address of the folder with the pictures. */
export const sheetPage = (sheet: Sheet, place: string): string =>
  `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; width: ${SHEET_WIDTH}px; height: ${sheet.height}px; background: #cfd3da }
    figure { position: absolute; margin: 0; font: 600 13px/${LABEL}px sans-serif }
    div { overflow: hidden; background: #fff }
    img { display: block; width: 100% }
  </style>${sheet.cells
    .map(
      (c) =>
        `<figure style="left:${c.x}px;top:${c.y}px;width:${c.width}px">${c.label}` +
        `<div style="height:${c.height}px"><img src="${place}${c.file}" style="margin-top:-${c.from}px"></div></figure>`,
    )
    .join('')}`;
