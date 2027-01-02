/**
 * Writes the tables of docs/commercial-edition/PERFORMANCE_REPORT.md. Only with REPORT=1, through
 * scripts/measure/motion-replay.ts: it plays every movement with every profile, about a minute.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TRACKING_PROFILES } from '@mp/motion-core';
import { QUIET, SCENES, SMALL } from '../../packages/motion-core/test/replay/moves';
import {
  LATE_MS,
  NOISE,
  RATES,
  drawnError,
  measure,
  recoveryMs,
  restShake,
} from '../../packages/motion-core/test/replay/measure';

const FILE = new URL('../../docs/commercial-edition/PERFORMANCE_REPORT.md', import.meta.url);
const NAMES = {
  balanced: 'Balanced',
  low_latency: 'Low delay',
  high_accuracy: 'Accurate',
  low_device: 'Light',
} as const;

function tables(): string {
  const out: string[] = [
    `Every joint up to ${NOISE} torso lengths off, readings up to 15 ms uneven, ${LATE_MS} ms from camera to page. Each cell: found, and ms from the start of the movement to the game.`,
  ];
  for (const p of TRACKING_PROFILES) {
    out.push('', `**${NAMES[p]}**`, '', `| Movement | ${RATES.map((h) => `${h}/s`).join(' | ')} |`);
    out.push(`|---|${RATES.map(() => '---').join('|')}|`);
    const row = (name: string, cells: readonly string[]) =>
      out.push(`| ${name} | ${cells.join(' | ')} |`);
    for (const s of SCENES)
      row(
        s.name,
        RATES.map((hz) => {
          const r = measure(s, p, hz);
          return `${r.foundPct} %, ${r.delayMs} ms`;
        }),
      );
    for (const s of SMALL)
      row(
        `${s.name}, after five of them`,
        RATES.map((hz) => {
          const r = measure(s, p, hz, 4, 5);
          return `${r.foundPct} %, ${r.delayMs} ms`;
        }),
      );
    row(
      'False moves a minute, in all of these',
      RATES.map((hz) => {
        const all = [...SCENES, ...SMALL].map((s) => measure(s, p, hz).wrongPerMinute);
        return (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1);
      }),
    );
    for (const s of QUIET)
      row(
        `False moves a minute: ${s.name.toLowerCase()}`,
        RATES.map((hz) => measure(s, p, hz).wrongPerMinute.toFixed(1)),
      );
    row(
      'Trembling of a still player, torsos',
      RATES.map((hz) => restShake(p, hz).toFixed(3)),
    );
    row(
      'Drawn hand beside the true one, torsos: plain, looking ahead',
      RATES.map((hz) => {
        const e = drawnError(p, hz);
        return `${e.joints.toFixed(2)}, ${e.drawn.toFixed(2)}`;
      }),
    );
  }
  out.push(
    '',
    '**Back after a gap in the readings** (moves count again, ms after the first reading)',
    '',
  );
  out.push(`| Gap | ${RATES.map((h) => `${h}/s`).join(' | ')} |`, '|---|---|---|---|');
  for (const gap of [300, 1000, 2000, 5000])
    out.push(`| ${gap / 1000} s | ${RATES.map((hz) => recoveryMs(gap, hz)).join(' | ')} |`);
  return out.join('\n');
}

it.runIf(process.env['REPORT'] === '1')(
  'writes the tables',
  () => {
    const text = readFileSync(FILE, 'utf8');
    const made = tables();
    writeFileSync(
      FILE,
      text.replace(
        /<!-- replay -->[\s\S]*<!-- \/replay -->/,
        `<!-- replay -->\n\n${made}\n\n<!-- /replay -->`,
      ),
    );
    expect(made).toContain('Balanced');
    console.log(made);
  },
  600_000,
);

it('a player who is back in the picture plays on at once', () => {
  for (const hz of RATES)
    for (const gap of [300, 1000, 2000, 5000]) expect(recoveryMs(gap, hz)).toBeLessThan(2000);
});
