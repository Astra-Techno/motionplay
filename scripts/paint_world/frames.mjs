/**
 * What one picture costs in every mode and at every level of detail: ms of our own code, calls to
 * the graphics chip, dots of whole-picture passes, bytes sent, bytes left for the garbage collector.
 * Nothing is drawn meanwhile, so the numbers say nothing about frame rates of a real device.
 *   node scripts/paint_world/frames.mjs [mode,mode] [level,level] [width height]
 */
import { mean, open, share } from './bench.mjs';

const modes = (process.argv[2] ?? 'free,living,galaxy,symmetry,celebration').split(',');
const levels = (process.argv[3] ?? '0,1,2,3').split(',').map(Number);
const [width, height] = [Number(process.argv[4] ?? 1920), Number(process.argv[5] ?? 1080)];
const FRAMES = 420;

console.log(`screen ${width}x${height}, ${FRAMES} pictures of 33 ms, both hands paint`);
console.log(
  'mode         level  js ms mean/p95/max   calls  dots(M)  sent KB  garbage KB  pictures  MB',
);
for (const level of levels) {
  for (const mode of modes) {
    const { browser, page, errors } = await open({ width, height, gfx: level === 0 ? 'tv' : 'full' });
    const out = await page.evaluate(
      async ({ mode, level, FRAMES }) => {
        const { __clock: c, __gl: gl, __paint: p, __player: player } = window;
        await c.wait(1500);
        if (level) {
          p.stage.getTier = () => ['lite', 'medium', 'high', 'high'][level];
          p.stage.hasSparePower = () => level === 3;
        }
        c.take();
        gl.draw = false;
        p.act.begin(mode);
        const go = async (n, down, keep) => {
          for (let i = 0; i < n; i++) {
            const t = c.now / 1000;
            if (i % 2 === 0)
              if (down)
                player.show(
                  player.reach('left', -0.5 + 0.4 * Math.cos(t * 1.7), 0.1 + 0.6 * Math.sin(t * 1.3)),
                  player.reach('right', 0.5 + 0.4 * Math.sin(t * 1.9), 0.6 * Math.cos(t * 1.1)),
                );
              else player.show(null, null);
            const before = performance.memory.usedJSHeapSize;
            const [calls, filled, sent] = [gl.calls, gl.filled, gl.sent];
            const ms = c.step(33);
            const garbage = performance.memory.usedJSHeapSize - before;
            keep?.push([ms, gl.calls - calls, gl.filled - filled, gl.sent - sent, garbage]);
            if (i % 3 === 0) await c.breathe();
          }
        };
        await go(40, false);
        await c.wait(600); // programs are made
        await go(150, true);
        await c.wait(600);
        const frames = [];
        await go(FRAMES, true, frames);
        const idle = [];
        await go(60, false);
        await go(200, false, idle);
        return { frames, idle, held: { ...p.press.held }, detail: p.detail(), alive: p.painting.stats };
      },
      { mode, level, FRAMES },
    );
    const line = (name, f) => {
      const ms = f.map((x) => x[0]);
      const of = (i) => mean(f.map((x) => x[i]));
      const garbage = mean(f.map((x) => x[4]).filter((g) => g >= 0));
      console.log(
        `${name.padEnd(12)} ${out.detail}  ${mean(ms).toFixed(2)} / ${share(ms, 0.95).toFixed(2)} / ${Math.max(...ms).toFixed(1)}`.padEnd(38),
        of(1).toFixed(0).padStart(5),
        (of(2) / 1e6).toFixed(1).padStart(8),
        (of(3) / 1024).toFixed(1).padStart(8),
        (garbage / 1024).toFixed(0).padStart(10),
        String(out.held.pictures).padStart(9),
        (out.held.bytes / 1048576).toFixed(0).padStart(5),
      );
    };
    line(mode, out.frames);
    line('  hands down', out.idle);
    if (errors.length) console.log(errors.slice(0, 4).join('\n'));
    await browser.close();
  }
}
