/**
 * Pictures to look at: all five modes with both hands, one sheet with all fifteen brushes, the tools
 * and the question before clearing, in English and Tamil, and an event with names.
 *   node scripts/paint_world/look.mjs <out folder> [modes,brushes,screens,event]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open } from './bench.mjs';

const out = process.argv[2] ?? 'look';
const parts = (process.argv[3] ?? 'modes,brushes,screens,event').split(',');
mkdirSync(out, { recursive: true });
const all = [];

async function studio(settings = {}, gfx = 'full') {
  const { browser, page, errors } = await open({ width: 1280, height: 720, gfx, settings });
  all.push(errors);
  // The clock moved by hand makes the kit think that the camera had stopped.
  await page.addStyleTag({
    content: '[data-testid^="camera-"] { display: none !important; }',
  });
  await page.evaluate(async () => {
    const { __clock: c, __player: player } = window;
    await c.wait(1500);
    c.take();
    /** Both hands along ways in -1..1; a null way keeps that hand down. */
    window.__draw = async (n, left, right) => {
      const show = (t) =>
        player.show(
          left ? player.reach('left', ...left(t)) : null,
          right ? player.reach('right', ...right(t)) : null,
        );
      for (let i = 0; i < n; i++) {
        // The test camera is slower than this clock, so the kit waits for it now and then.
        while (document.querySelector('[data-session]')?.dataset.session !== 'playing') {
          show((i * 40) / 1000);
          c.step(40);
          await c.wait(20);
        }
        show((i * 40) / 1000);
        c.step(40);
        if (i % 3 === 0) await c.breathe();
      }
    };
    window.__idle = async (n) => {
      for (let i = 0; i < n; i++) {
        player.show([-0.45, 1.1], [0.45, 1.1]);
        c.step(40);
        if (i % 3 === 0) await c.breathe();
      }
    };
  });
  return {
    page,
    shot: async (name) => {
      // A picture of the page needs the browser's own frames.
      await page.evaluate(() => window.__clock.give());
      await page.screenshot({ path: join(out, `${name}.png`), timeout: 240_000 });
      await page.evaluate(() => window.__clock.take());
      console.log(name);
    },
    close: () => browser.close(),
  };
}

if (parts.includes('modes'))
  for (const mode of ['free', 'living', 'galaxy', 'symmetry', 'celebration']) {
    const s = await studio();
    await s.page.evaluate(async (mode) => {
      window.__paint.act.begin(mode);
      await window.__idle(25);
      await window.__draw(
        70,
        (t) => [-0.45 + 0.4 * Math.cos(t * 2.1), 0.05 + 0.6 * Math.sin(t * 2.1)],
        (t) => [0.5 + 0.4 * Math.sin(t * 2.4), 0.65 * Math.cos(t * 1.7)],
      );
      await window.__idle(20);
    }, mode);
    await s.shot(`mode-${mode}`);
    await s.close();
  }

if (parts.includes('brushes')) {
  const s = await studio();
  await s.page.evaluate(async () => {
    const p = window.__paint;
    p.act.begin('free');
    await window.__idle(25);
    const names =
      'neon rainbow ink galaxy flower gold liquid fire water butterfly crystal snow electric confetti kolam'.split(
        ' ',
      );
    for (let i = 0; i < names.length; i++) {
      p.tools.brush = names[i];
      p.tools.width = 0.7;
      const [x, y] = [-0.78 + (i % 5) * 0.34, 0.6 - Math.floor(i / 5) * 0.6];
      const hand = (t) => [x - 0.11 + t * 0.3, y + 0.12 * Math.sin(t * 8)];
      await window.__draw(21, null, hand);
      await window.__idle(6);
    }
    await window.__idle(10);
  });
  await s.shot('brushes');
  console.log(
    'strokes kept:',
    await s.page.evaluate(() => window.__paint.painting.stats.kept),
    'of 15',
  );
  await s.close();
}

if (parts.includes('screens'))
  for (const language of ['en', 'ta']) {
    const s = await studio({ language });
    if (language === 'ta')
      await s.page.evaluate(() => void (window.__paint.settings.language = 'ta'));
    await s.page.evaluate(async () => {
      window.__paint.act.begin('free');
      await window.__idle(25);
      await window.__draw(40, null, (t) => [0.6 * Math.cos(t * 3), 0.5 * Math.sin(t * 3)]);
      await window.__idle(5);
    });
    for (const panel of ['tools', 'brush', 'clear']) {
      await s.page.evaluate(async (panel) => {
        window.__paint.view.panel = panel;
        await window.__idle(6);
        await window.__clock.wait(500);
      }, panel);
      await s.shot(`${language}-${panel}`);
    }
    await s.close();
  }

if (parts.includes('event')) {
  const s = await studio();
  await s.page.evaluate(async () => {
    const p = window.__paint;
    p.changeEvent({ theme: 'wedding', name: 'Meena & Arun', guests: ['Kavi', 'Ravi'], on: true });
    p.act.next();
    p.act.begin('celebration');
    await window.__idle(25);
    await window.__draw(
      50,
      (t) => [-0.5 + 0.3 * Math.cos(t * 2), -0.3 + 0.3 * Math.sin(t * 2)],
      (t) => [0.5 + 0.3 * Math.sin(t * 2), -0.3 + 0.3 * Math.cos(t * 2)],
    );
    await window.__idle(20);
  });
  await s.shot('event');
  await s.close();
}
const errors = all.flat();
console.log(errors.length ? `errors: ${errors.slice(0, 5).join(' | ')}` : 'no errors');
