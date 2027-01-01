import { it } from 'vitest';
import { BodyMotion, detectionOf } from '../../src';
import { SCENES, QUIET, film, score } from './moves';
it('dbg', () => {
  for (const [s, hz, seed] of [[SCENES[0]!, 7, 1], [SCENES[0]!, 7, 2], [QUIET[1]!, 30, 1], [SCENES[2]!, 15, 1],[SCENES[2]!, 7, 1]] as const) {
    const rec = film(s, { hz, noise: 0.03, jitterMs: hz > 15 ? 6 : 15, lateMs: 80, seed });
    const m = new BodyMotion() as any;
    const calls: string[] = [];
    const jab = m.detectJab.bind(m);
    m.detectJab = (...a: any[]) => { const r = jab(...a); if (r) calls.push('jab@' + Math.round(a[3])); return r; };
    const ev = rec.readings.flatMap((r) => m.update(detectionOf(rec, r), r.t).events.map((e: any) => ({ ...e, ext: [m.arms.left.extension, m.arms.right.extension, m.arms[e.hand ?? 'left'].last?.gain] })));
    const q = score(s, ev);
    console.log(s.name, hz, JSON.stringify(q), calls.join(' '));
    for (const t of s.truth) if (!ev.some((e: any) => e.timestampMs > t.from && e.timestampMs < t.to + 150)) {
      console.log(' miss', t.from, rec.readings.filter((r) => r.t > t.from - 200 && r.t < t.to + 200).map((r) => { const p = s.pose(r.t); return `${Math.round(r.t - t.from)}:${(p.left ?? 0).toFixed(2)}/${(p.right ?? 0).toFixed(2)}`; }).join(' '));
    }
    for (const e of ev.slice(0, 200) as any[]) if (!s.truth.some((t) => e.timestampMs > t.from && e.timestampMs < t.to + 150)|| s.truth.some(t=>ev.filter((x:any)=>x.timestampMs>t.from&&x.timestampMs<t.to+150).length>1)) console.log('  ev', Math.round(e.timestampMs), e.type, e.hand, e.ext.map((x: number) => x?.toFixed(2)).join(','));
  }
}, 30000);
