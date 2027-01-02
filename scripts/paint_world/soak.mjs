/**
 * Half an hour of painting, faster than real time: a clock moved by hand, one picture for every 33 ms
 * of play, nothing filled by the graphics chip (every other call to it is made). Goes through all
 * modes, brushes, symmetries, places, menus, undo, clear, lost hands, a saved picture and the way back
 * to the welcome screen, and after each round writes down what is still held.
 *   node scripts/paint_world/soak.mjs [minutes]
 */
import { open } from './bench.mjs';

const MINUTES = Number(process.argv[2] ?? 30);
const { browser, page, held, errors } = await open({ width: 1280, height: 720, gfx: 'full' });
await page.evaluate(async () => {
  const { __clock: c, __gl: gl, __paint: p, __player: player } = window;
  await c.wait(1500);
  c.take();
  gl.draw = false;
  // As a strong computer: the most of everything, the deep canvas included.
  p.stage.getTier = () => 'high';
  p.stage.hasSparePower = () => true;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const brushes =
    'neon rainbow ink galaxy flower gold liquid fire water butterfly crystal snow electric confetti kolam'.split(
      ' ',
    );
  const shapes = 'none mirror-x four six eight twelve mandala kolam rangoli'.split(' ');
  window.__most = { alive: 0, kept: 0, points: 0 };
  /** Strokes begun, and how often something was taken back. */
  window.__done = { strokes: 0, undos: 0, modes: 0 };
  /** Paints for so many pictures; now and then a hand is lost or both hang down. */
  const paint = async (n) => {
    let gone = 0;
    for (let i = 0; i < n; i++) {
      const t = c.now / 1000;
      if (gone-- < 0 && random() < 0.004) gone = 5 + random() * 50;
      if (i % 2 === 0)
        if (gone > 0) player.show(random() < 0.5 ? null : player.reach('left', -0.4, 0), null);
        else
          player.show(
            player.reach('left', -0.5 + 0.45 * Math.cos(t * 1.7), 0.1 + 0.7 * Math.sin(t * 1.31)),
            player.reach('right', 0.5 + 0.45 * Math.sin(t * 1.9), 0.75 * Math.cos(t * 1.13)),
          );
      c.step(33);
      if (i % 3 === 0) await c.breathe();
      if (i % 30 === 0)
        for (const k of ['alive', 'kept', 'points'])
          window.__most[k] = Math.max(window.__most[k], p.painting.stats[k]);
    }
  };
  /** One minute of play in one mode. */
  window.__minute = async (mode, round) => {
    p.act.begin(mode);
    const places = { living: 'forest garden pond underwater rain fireflies'.split(' ') }[mode];
    for (let part = 0; part < 6; part++) {
      Object.assign(p.tools, {
        brush: brushes[(round * 6 + part) % brushes.length],
        width: 0.5 + random() * 1.6,
        erase: part === 4,
        element: mode === 'free' || mode === 'symmetry' || part % 3 === 2 ? null : p.tools.element,
        ...(mode === 'symmetry' ? { symmetry: pick(shapes) } : {}),
        ...(places ? { place: pick(places) } : {}),
        ...(mode === 'free' && round % 2
          ? { canvas: 'immersive', depth: pick(['near', 'middle', 'far']) }
          : {}),
      });
      await paint(270);
      p.act.openMenu();
      for (const panel of ['brush', 'colour', 'background', 'symmetry', 'save']) {
        p.view.panel = panel;
        c.step(33);
        await c.breathe();
      }
      p.act.closeMenu();
      for (let k = 0; k < 4; k++) p.act.undo();
      window.__done.undos += 4;
      p.act.redo();
      if (part === 3) p.act.clear();
    }
    window.__done.strokes += p.made();
    window.__done.modes++;
    p.act.finish();
    await paint(60);
    p.act.go('modes');
    await paint(60);
  };
});
const modes = ['free', 'living', 'galaxy', 'symmetry', 'celebration'];
const began = Date.now();
const row = async (name) => {
  const now = await held();
  const { most, played, done } = await page.evaluate(() => ({
    done: window.__done,
    most: window.__most,
    played: window.__clock.now / 60000,
  }));
  console.log(
    `${name.padEnd(9)} played ${played.toFixed(1)} min | heap ${now.heapMB} MB | nodes ${now.nodes} | listeners ${now.listeners} | graphics ${JSON.stringify(now.gl)} | press ${JSON.stringify(now.press)} | most so far ${JSON.stringify(most)} | so far ${JSON.stringify(done)}`,
  );
};
await row('start');
for (let round = 0; round * modes.length < MINUTES; round++) {
  for (const mode of modes) await page.evaluate(([m, r]) => window.__minute(m, r), [mode, round]);
  await row(`round ${round + 1}`);
}
console.log(
  `took ${((Date.now() - began) / 1000).toFixed(0)} s; errors: ${errors.length ? errors.slice(0, 5).join(' | ') : 'none'}`,
);
await browser.close();
