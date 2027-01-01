import { describe, expect, it } from 'vitest';
import { decorFor } from '../../apps/web/src/games/paint-your-world/celebration/decor';
import { themes, themeOf } from '../../apps/web/src/games/paint-your-world/celebration/themes';
import { inLines } from '../../apps/web/src/games/paint-your-world/celebration/title';
import {
  COUNTS_KEY,
  EVENT_KEY,
  defaultEvent,
  dropEvent,
  fitInto,
  lineBelow,
  loadCounts,
  loadEvent,
  pictureKind,
  readEvent,
  readGuests,
  saveCounts,
  saveEvent,
} from '../../apps/web/src/games/paint-your-world/exhibition/eventConfig';
import {
  REVEAL_MS,
  Show,
  type ShowAction,
  type ShowInput,
} from '../../apps/web/src/games/paint-your-world/exhibition/session';

function shelf() {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
}

describe('event set-up', () => {
  it('keeps what an organiser typed, and only that', () => {
    const store = shelf();
    const config = readEvent({
      ...defaultEvent,
      name: '  Anu &  Karthik ',
      theme: 'wedding',
      guests: 'Meena, Ravi;\nSara,,',
      colours: ['#FFC24A', 'e23a56'],
      minutes: 5,
      stay: 15,
    });
    expect(config.name).toBe('Anu & Karthik');
    expect(config.guests).toEqual(['Meena', 'Ravi', 'Sara']);
    expect(config.colours).toEqual(['#ffc24a', '#e23a56']);
    expect(saveEvent(config, store)).toBe(true);
    expect(loadEvent(store)).toEqual(config);
  });
  it('makes something usable of anything that is stored', () => {
    const odd = readEvent({
      theme: 'pirates',
      name: '<b>x</b>',
      welcome: 7,
      guests: { a: 1 },
      colours: ['red'],
      minutes: 99,
      stay: -1,
      saving: 'yes',
    });
    expect(odd).toEqual({ ...defaultEvent, name: 'b x /b' });
    expect(readEvent(null)).toEqual(defaultEvent);
    const store = shelf();
    store.setItem(EVENT_KEY, '{broken');
    expect(loadEvent(store)).toEqual(defaultEvent);
    expect(loadEvent(null)).toEqual(defaultEvent);
    expect(readGuests(Array.from({ length: 500 }, (_, i) => `G${i}`))).toHaveLength(40);
  });
  it('counts numbers only, and forgets everything when asked', () => {
    const store = shelf();
    saveCounts({ sessions: 3, pictures: 2, seconds: 95 }, store);
    expect(loadCounts(store)).toEqual({ sessions: 3, pictures: 2, seconds: 95 });
    store.setItem(COUNTS_KEY, '{"sessions":-4,"pictures":"many"}');
    expect(loadCounts(store)).toEqual({ sessions: 0, pictures: 0, seconds: 0 });
    saveEvent(defaultEvent, store);
    dropEvent(store);
    expect(store.kept.size).toBe(0);
  });
  it('shows guests one by one, or as many as a line carries', () => {
    const c = { guests: ['Anu', 'Ravi', 'Sara'], guestsTogether: false, company: 'Sunrise School' };
    expect([0, 1, 2, 3].map((n) => lineBelow(c, n))).toEqual(['Anu', 'Ravi', 'Sara', 'Anu']);
    expect(lineBelow({ ...c, guestsTogether: true }, 5)).toBe('Anu  ·  Ravi  ·  Sara');
    expect(lineBelow({ ...c, guests: [] }, 1)).toBe('Sunrise School');
    const many = Array.from({ length: 20 }, (_, i) => `Guest number ${i}`);
    for (let n = 0; n < 12; n++)
      expect(lineBelow({ ...c, guests: many, guestsTogether: true }, n).length).toBeLessThan(53);
  });
  it('takes PNG, JPEG and WebP by their bytes, and no SVG', () => {
    const bytes = (...b: number[]) => new Uint8Array(b);
    expect(pictureKind(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('png');
    expect(pictureKind(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    const webp = new TextEncoder().encode('RIFF1234WEBPVP8 ');
    expect(pictureKind(webp)).toBe('webp');
    expect(pictureKind(new TextEncoder().encode('<svg xmlns="http'))).toBeNull();
    expect(pictureKind(bytes())).toBeNull();
    expect(fitInto(4000, 1000, 900)).toEqual([900, 225]);
    expect(fitInto(300, 200, 900)).toEqual([300, 200]);
  });
});

describe('a session that runs by itself', () => {
  const quiet: ShowInput = {
    screen: 'start',
    present: false,
    lifted: false,
    held: false,
    busy: false,
    empty: true,
  };
  const make = (minutes = 1, stay = 15) => new Show(() => ({ minutes, stay }));
  /** Runs for so many seconds; every action that came, in order. */
  function run(show: Show, input: Partial<ShowInput>, seconds: number): ShowAction[] {
    const out: ShowAction[] = [];
    for (let ms = 0; ms < seconds * 1000; ms += 50) {
      const a = show.update({ ...quiet, ...input }, 50);
      if (a !== 'none') out.push(a);
      if (a === 'reset') show.restart();
      if (a !== 'none') break;
    }
    return out;
  }
  const painting = { screen: 'paint', present: true, empty: false } as const;

  it('begins with a hand that is lifted on purpose, not with somebody who walks by', () => {
    const show = make();
    expect(run(show, { present: true }, 60)).toEqual([]);
    expect(run(show, { present: true, lifted: true }, 0.4)).toEqual([]);
    expect(run(show, { present: true }, 0.2)).toEqual([]);
    expect(run(show, { present: true, lifted: true }, 1)).toEqual(['begin']);
  });
  it('ends in time, with a word before', () => {
    const show = make(1);
    run(show, painting, 40);
    expect(show.view()).toMatchObject({ state: 'paint', left: 21, notice: false });
    run(show, painting, 6);
    expect(show.view().notice).toBe(true);
    expect(run(show, painting, 20)).toEqual(['finish']);
    expect(run(show, { ...painting, screen: 'reveal' }, REVEAL_MS / 1000 - 1)).toEqual([]);
    expect(run(show, { ...painting, screen: 'reveal' }, 2)).toEqual(['reset']);
    expect(show.view()).toMatchObject({ state: 'attract', left: null, keep: null });
  });
  it('has no end when the organiser says so', () => {
    const show = make(0);
    expect(run(show, painting, 1200)).toEqual([]);
    expect(show.view()).toMatchObject({ left: null, notice: false, over: false });
    expect(run(show, { ...painting, screen: 'reveal' }, 200)).toEqual([]);
  });
  it('waits for somebody who left, keeps the picture, then makes room', () => {
    const show = make(1, 15);
    run(show, painting, 10);
    run(show, { ...painting, present: false }, 5);
    expect(show.view()).toMatchObject({ state: 'away', left: 49 });
    expect(show.view().keep).toBeGreaterThan(9);
    run(show, painting, 1);
    expect(show.view()).toMatchObject({ state: 'paint', left: 48, keep: null });
    expect(run(show, { ...painting, present: false }, 14)).toEqual([]);
    expect(run(show, { ...painting, present: false }, 3)).toEqual(['reset']);
  });
  it('keeps nothing where nothing was painted', () => {
    const show = make(1, 60);
    run(show, { ...painting, empty: true }, 2);
    expect(run(show, { ...painting, empty: true, present: false }, 9)).toEqual(['reset']);
  });
  it('finishes a film before it clears, and stands still while the organiser holds it', () => {
    const show = make(1, 15);
    run(show, painting, 5);
    expect(run(show, { ...painting, screen: 'reveal', busy: true }, 100)).toEqual([]);
    expect(run(show, { ...painting, held: true, present: false }, 100)).toEqual([]);
    expect(run(show, { ...painting, screen: 'reveal' }, 50)).toEqual(['reset']);
  });
  it('does not begin at once with hands that are still up from before', () => {
    const show = make();
    show.restart();
    expect(run(show, { present: true, lifted: true }, 4)).toEqual([]);
    expect(run(show, { present: true, lifted: true }, 3)).toEqual(['begin']);
  });
  it('helps whoever does not choose an experience', () => {
    const show = make();
    expect(run(show, { screen: 'choose', present: true }, 19)).toEqual([]);
    expect(run(show, { screen: 'choose', present: true }, 2)).toEqual(['begin']);
    expect(run(show, { screen: 'choose' }, 9)).toEqual(['reset']);
  });
  it('gives a beginner a few lines, once', () => {
    const show = make(3);
    const seen = new Set<number | null>();
    for (let i = 0; i < 40; i++) {
      run(show, painting, 0.5);
      seen.add(show.view().lesson);
    }
    expect([...seen]).toEqual([0, 1, 2, null]);
  });
});

describe('the stage of a celebration', () => {
  it('leaves room for the painting, on every screen shape', () => {
    for (const theme of themes)
      for (const room of [
        { x: 8, y: 4.5 },
        { x: 4.5, y: 8 },
        { x: 8, y: 6 },
      ]) {
        const things = decorFor(theme.id, room, theme.colours);
        expect(things.length).toBeGreaterThan(40);
        expect(things.length).toBeLessThan(900);
        expect(decorFor(theme.id, room, theme.colours)).toEqual(things);
        const inTheWay = things.filter(
          (d) =>
            !['fall', 'rise', 'glow'].includes(d.move) &&
            Math.hypot(d.x / room.x, d.y / room.y) < 0.4,
        );
        expect(inTheWay).toEqual([]);
        for (const d of things) expect([d.x, d.y, d.size, d.at].every(Number.isFinite)).toBe(true);
      }
  });
  it('has less on a slow device, and always a theme', () => {
    const room = { x: 8, y: 4.5 };
    const { colours } = themeOf('festival');
    expect(decorFor('festival', room, colours, 0.35).length).toBeLessThan(
      decorFor('festival', room, colours).length,
    );
    expect(themeOf('nothing').id).toBe('birthday');
  });
  it('breaks a long name where both lines are about as long', () => {
    const wide = (s: string): number => s.length;
    expect(inLines('Anu & Karthik', wide, 20)).toEqual(['Anu & Karthik']);
    expect(inLines('The great summer party of our street', wide, 20)).toEqual([
      'The great summer',
      'party of our street',
    ]);
    expect(inLines('Kondattakkalaivizha', wide, 5)).toEqual(['Kondattakkalaivizha']);
  });
});
