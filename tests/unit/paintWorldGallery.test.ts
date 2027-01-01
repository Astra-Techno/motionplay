/** Paint Your World: kept strokes survive the way to the device and back, damage included. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MOST_ITEMS,
  cardOf,
  filesOf,
  gallery,
  keepPicture,
  openGallery,
  removeItem,
  renameItem,
  useCabinet,
  type NewPicture,
} from '../../apps/web/src/games/paint-your-world/gallery/gallery';
import type {
  Cabinet,
  KeptCard,
  KeptFiles,
} from '../../apps/web/src/games/paint-your-world/gallery/cabinet';
import {
  readArtwork,
  writeArtwork,
  type KeptArtwork,
} from '../../apps/web/src/games/paint-your-world/gallery/serialize';
import type { ArtworkStroke } from '../../apps/web/src/games/paint-your-world/core/types';

const show = vi.hoisted(() => ({ on: false }));
vi.mock('@mp/game-kit', () => ({ exhibition: show }));

const stroke = (id: number, more: Partial<ArtworkStroke> = {}): ArtworkStroke => {
  const n = 200;
  const points = new Float32Array(n * 5);
  for (let i = 0; i < n; i++)
    points.set(
      [
        -7 + i * 0.05,
        3 * Math.sin(i * 0.07 + id),
        -0.2,
        0.8 + 0.3 * Math.cos(i * 0.1),
        4e6 + i * 17,
      ],
      i * 5,
    );
  return {
    id,
    group: id,
    brush: 'neon',
    palette: 'sunset',
    width: 1.25,
    symmetry: 'mandala',
    hand: 'right',
    effects: true,
    erase: false,
    seed: 4242,
    from: 0,
    seams: [false, false],
    points,
    ...more,
  };
};
const art = (strokes: ArtworkStroke[]): KeptArtwork => ({
  mode: 'symmetry',
  background: 'festival',
  extent: { x: 8, y: 4.5 },
  strokes,
  truncated: false,
});

describe('kept strokes', () => {
  const strokes = [
    stroke(1),
    stroke(2, { brush: 'ink', hand: 'left', effects: false, seams: [false, true] }),
    stroke(3, { erase: true, symmetry: 'none', from: 12.5, seams: [true, false], group: 2 }),
  ];
  it('come back as they were, much smaller', () => {
    const file = writeArtwork(art(strokes));
    expect(file.length).toBeLessThan(strokes.length * 200 * 20 * 0.55);
    const back = readArtwork(file)!;
    expect(back).toMatchObject({
      mode: 'symmetry',
      background: 'festival',
      extent: { x: 8, y: 4.5 },
      truncated: false,
    });
    back.strokes.forEach((s, i) => {
      const { points, id, ...style } = strokes[i]!;
      expect(s).toMatchObject(style);
      expect(id).toBe(i + 1);
      expect(s.points).toHaveLength(points.length);
      for (let k = 0; k < points.length; k++)
        expect(Math.abs(s.points[k]! - points[k]!)).toBeLessThan(k % 5 === 4 ? 0.51 : 0.003);
    });
  });
  it('lose only the damaged ones', () => {
    const file = writeArtwork(art(strokes));
    const hurt = file.slice();
    hurt[Math.floor(file.length / 2)]! ^= 0xff; // in the second stroke
    const back = readArtwork(hurt)!;
    expect(back.strokes.map((s) => s.brush)).toEqual(['neon', 'neon']);
    expect(back.truncated).toBe(true);
  });
  it('that were cut off or are something else never break anything', () => {
    const file = writeArtwork(art(strokes));
    expect(readArtwork(file.slice(0, file.length - 40))!.strokes).toHaveLength(2);
    expect(readArtwork(file.slice(0, 20))).toBeNull();
    expect(readArtwork(new ArrayBuffer(0))).toBeNull();
    expect(readArtwork(new TextEncoder().encode('<html>nothing here</html>'))).toBeNull();
    let seed = 5;
    for (let round = 0; round < 300; round++) {
      const hurt = file.slice();
      for (let i = 0; i < 6; i++) {
        seed = (seed * 16807) % 2147483647;
        hurt[seed % hurt.length] = seed >> 9;
      }
      const back = readArtwork(hurt);
      for (const s of back?.strokes ?? []) expect(s.points.every(Number.isFinite)).toBe(true);
    }
  });
  it('of nothing are nothing', () => {
    expect(readArtwork(writeArtwork(art([])))!.strokes).toEqual([]);
  });
});

describe('the gallery of this device', () => {
  const shelf = new Map<string, { card: KeptCard; files: KeptFiles }>();
  let trouble: Error | null = null;
  const memory: Cabinet = {
    cards: () =>
      trouble ? Promise.reject(trouble) : Promise.resolve([...shelf.values()].map((v) => v.card)),
    files: (id) => Promise.resolve(shelf.get(id)?.files ?? null),
    put(card, files) {
      if (trouble) return Promise.reject(trouble);
      shelf.set(card.id, { card, files });
      return Promise.resolve();
    },
    putCard(card) {
      shelf.set(card.id, { card, files: shelf.get(card.id)!.files });
      return Promise.resolve();
    },
    remove: (id) => Promise.resolve(void shelf.delete(id)),
  };
  const picture = (at: number, bytes = 1000): NewPicture => ({
    title: 'Free Paint',
    at,
    mode: 'free',
    background: 'blue',
    thumb: 'data:,',
    whole: true,
    settings: {},
    picture: new Blob([new Uint8Array(bytes)]),
    strokes: new ArrayBuffer(10),
  });
  beforeEach(() => {
    shelf.clear();
    trouble = null;
    show.on = false;
    useCabinet(memory);
  });

  it('keeps, renames and removes, newest first', async () => {
    await openGallery();
    const first = (await keepPicture(picture(1))) as { id: string };
    await keepPicture(picture(2));
    expect(gallery.items.map((i) => i.at)).toEqual([2, 1]);
    await renameItem(first.id, '  My <b>garden\n ');
    expect(gallery.items[1]!.title).toBe('My b garden');
    await renameItem(first.id, '   ');
    expect(gallery.items[1]!.title).toBe('My b garden');
    expect((await filesOf(first.id))!.picture.size).toBe(1000);
    await removeItem(first.id);
    expect(gallery.items).toHaveLength(1);
    expect(shelf.size).toBe(1);
    // Another visit finds the same.
    useCabinet(memory);
    await openGallery();
    expect(gallery.items.map((i) => i.at)).toEqual([2]);
  });
  it('says that it is full and never throws anything away by itself', async () => {
    await openGallery();
    gallery.limit = 2500;
    await keepPicture(picture(1));
    await keepPicture(picture(2));
    expect(await keepPicture(picture(3))).toBe('full');
    expect(gallery.problem).toBe('full');
    expect(shelf.size).toBe(2);
    await removeItem(gallery.items[0]!.id);
    expect(gallery.problem).toBe('');
    expect(await keepPicture(picture(4))).toHaveProperty('id');
    gallery.limit = 1e9;
    for (let i = shelf.size; i < MOST_ITEMS; i++) await keepPicture(picture(10 + i));
    expect(await keepPicture(picture(999))).toBe('full');
    expect(shelf.size).toBe(MOST_ITEMS);
  });
  it('takes a full or forbidden device calmly', async () => {
    await openGallery();
    trouble = new DOMException('no room', 'QuotaExceededError');
    expect(await keepPicture(picture(1))).toBe('full');
    useCabinet(memory);
    trouble = new Error('forbidden');
    await openGallery();
    expect([gallery.ready, gallery.problem, gallery.items.length]).toEqual([true, 'blocked', 0]);
    expect(await keepPicture(picture(1))).toBe('blocked');
    trouble = null; // allowed again
    expect(await keepPicture(picture(1))).toHaveProperty('id');
  });
  it('shows and keeps nothing in exhibition mode', async () => {
    const { id } = (await keepPicture(picture(1))) as { id: string };
    show.on = true;
    expect([cardOf(id), await filesOf(id)]).toEqual([null, null]);
    await openGallery();
    expect([gallery.off, gallery.items.length]).toEqual([true, 0]);
    expect(await keepPicture(picture(2))).toBe('off');
    expect(shelf.size).toBe(1);
  });
});
