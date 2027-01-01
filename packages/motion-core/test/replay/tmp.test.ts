import { it } from 'vitest';
import { BodyMotion, detectionOf } from '../../src';
import { SCENES, QUIET, SMALL, film, score } from './moves';
it('table', () => {
  for (const s of [...SCENES, ...SMALL, ...QUIET]) {
    let row = s.name.padEnd(26);
    for (const hz of [7, 10, 15, 30]) {
      let found = 0, moves = 0, wrong = 0; const d: number[] = [];
      for (let seed = 1; seed <= 6; seed++) {
        const rec = film(s, { hz, noise: 0.03, jitterMs: hz > 15 ? 6 : 15, lateMs: 80, seed });
        const m = new BodyMotion();
        const ev = rec.readings.flatMap((r) => m.update(detectionOf(rec, r), r.t).events);
        const q = score(s, ev); found += q.found; moves += q.moves; wrong += q.wrong; if (q.delayMs !== null) d.push(q.delayMs);
      }
      d.sort((a, b) => a - b);
      row += ` | ${hz}: ${moves ? Math.round((100 * found) / moves) : '-'}% ${wrong}x ${Math.round(d[d.length >> 1] ?? -1)}ms`;
    }
    console.log(row);
  }
}, 60000);
