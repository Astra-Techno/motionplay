/**
 * Does anything flash? The screen is read back picture by picture (33 ms apart), cut into 16 x 9
 * places, and the brightness of each is followed. A flash is a rise and a fall (or the other way) of
 * at least a tenth of full brightness, as in the usual rule of three flashes a second over a quarter
 * of a near view. `step` is the largest change of the whole screen's mean from one picture to the next.
 *   node scripts/paint_world/light.mjs [case,case] [calm]
 */
import { open } from './bench.mjs';

const calm = process.argv[3] === 'calm';
/** What is tried: mode, brush, and what happens on the way. */
const cases = {
  electric: ['free', { brush: 'electric' }],
  fire: ['free', { brush: 'fire' }],
  confetti: ['celebration', { brush: 'confetti' }, 'burst'],
  starburst: ['galaxy', { element: 'stars' }, 'burst'],
  mandala: ['symmetry', { brush: 'electric', symmetry: 'twelve' }],
  reveal: ['free', { brush: 'neon' }, 'reveal'],
  clear: ['free', { brush: 'rainbow', width: 2 }, 'clear'],
  living: ['living', {}],
  ladderFree: ['free', { brush: 'neon' }, 'ladder'],
  ladderLiving: ['living', {}, 'ladder'],
  ladderGalaxy: ['galaxy', {}, 'ladder'],
  ladderParty: ['celebration', { brush: 'neon' }, 'ladder'],
};
const wanted =
  process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(cases);

for (const name of wanted) {
  const [mode, tools, event] = cases[name];
  const { browser, page, errors } = await open({
    ...{ width: 640, height: 360, gfx: event === 'ladder' ? 'full' : 'tv' },
    settings: { calmMotion: calm },
  });
  const out = await page.evaluate(
    async ({ mode, tools, event }) => {
      const { __clock: c, __gl: gl, __paint: p, __player: player } = window;
      await c.wait(1500);
      let tier = 'medium';
      if (event === 'ladder') {
        p.stage.getTier = () => tier;
        p.stage.hasSparePower = () => false;
      }
      c.take();
      gl.draw = false;
      p.act.begin(mode);
      Object.assign(p.tools, tools);
      const g = p.press.engine._gl;
      const [W, H] = [g.drawingBufferWidth, g.drawingBufferHeight];
      const dots = new Uint8Array(W * H * 4);
      const tone = Float32Array.from({ length: 256 }, (_, i) => {
        const v = i / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      const rows = [];
      const step = async (i, keep) => {
        const t = c.now / 1000;
        if (event === 'burst' && i % 45 > 34) {
          // Hands together, then far apart; or a quick throw.
          const k = i % 45 > 39 ? 0.9 : 0.12;
          player.show(player.reach('left', -k, 0.1), player.reach('right', k, 0.1));
        } else
          player.show(
            player.reach('left', -0.5 + 0.4 * Math.cos(t * 2.7), 0.1 + 0.6 * Math.sin(t * 2.3)),
            player.reach('right', 0.5 + 0.4 * Math.sin(t * 2.9), 0.6 * Math.cos(t * 2.1)),
          );
        c.step(33);
        if (keep) {
          g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, dots);
          const cells = new Float32Array(144);
          const n = new Uint32Array(144);
          for (let y = 0; y < H; y += 3)
            for (let x = 0; x < W; x += 3) {
              const at = (y * W + x) * 4;
              const cell = Math.floor((y / H) * 9) * 16 + Math.floor((x / W) * 16);
              cells[cell] +=
                0.2126 * tone[dots[at]] + 0.7152 * tone[dots[at + 1]] + 0.0722 * tone[dots[at + 2]];
              n[cell]++;
            }
          rows.push([...cells.map((v, k) => v / n[k])]);
        }
        await c.breathe();
      };
      for (let i = 0; i < 40; i++) await step(i, false);
      await c.wait(800);
      for (let i = 0; i < 120; i++) await step(i, false);
      gl.draw = true;
      for (let i = 0; i < 4; i++) await step(i, false);
      for (let i = 0; i < 100; i++) {
        if (event === 'reveal' && i === 10) p.act.finish();
        if (event === 'clear' && i % 40 === 20) p.act.clear();
        if (event === 'ladder' && i === 30) tier = 'lite';
        if (event === 'ladder' && i === 65) tier = 'medium';
        await step(i, true);
      }
      return rows;
    },
    { mode, tools, event },
  );
  // ---- Turning points of at least a tenth, place by place
  const second = 30;
  let worst = 0;
  const flashing = out.map(() => 0);
  for (let cell = 0; cell < 144; cell++) {
    const turns = [];
    let [low, high, way] = [out[0][cell], out[0][cell], 0];
    out.forEach((row, i) => {
      const v = row[cell];
      [low, high] = [Math.min(low, v), Math.max(high, v)];
      if (way >= 0 && high - v >= 0.1 && v < 0.8) {
        turns.push(i);
        [way, low] = [-1, v];
        high = v;
      } else if (way <= 0 && v - low >= 0.1 && low < 0.8) {
        turns.push(i);
        [way, high] = [1, v];
        low = v;
      }
    });
    turns.forEach((from) => {
      const n = turns.filter((t) => t >= from && t < from + second).length / 2;
      worst = Math.max(worst, n);
      if (n >= 3) flashing[from]++;
    });
  }
  const means = out.map((row) => row.reduce((a, b) => a + b, 0) / 144);
  const steps = means.slice(1).map((v, i) => Math.abs(v - means[i]));
  const at = steps.indexOf(Math.max(...steps)) + 1;
  console.log(
    `${name.padEnd(13)}${calm ? 'calm ' : ''} flashes a second in the worst place ${worst.toFixed(1)}; share of the screen above 3 a second ${((Math.max(...flashing) / 144) * 100).toFixed(0)}%; mean ${Math.min(...means).toFixed(3)}..${Math.max(...means).toFixed(3)}, largest step ${Math.max(...steps).toFixed(4)} at picture ${at}`,
  );
  if (errors.length) console.log('  ', errors.slice(0, 3).join(' | '));
  await browser.close();
}
