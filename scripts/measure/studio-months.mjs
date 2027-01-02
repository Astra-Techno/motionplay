/**
 * A busy studio's event list after many months, in a real browser's database: how large it gets, how
 * long a start takes, closing old months into packs, and whether every number is still the same.
 *   node scripts/measure/studio-months.mjs [months] [sessions a day]
 * Needs the dev server, as the other measuring scripts do (see page.mjs).
 */
import { resolve } from 'node:path';
import { BASE, launch, watched } from './page.mjs';

const months = Number(process.argv[2] ?? 12);
const perDay = Number(process.argv[3] ?? 100);
const at = (file) => `/@fs${resolve(file)}`;
const { browser, context } = await launch();
const { page, held, errors } = await watched(context);
await page.goto(`${BASE}/`);

await page.evaluate(
  async ({ venue, helper }) => {
    const [backends, control, numbers, csv, studio] = await Promise.all([
      import(`${venue}/backend.ts`),
      import(`${venue}/controller.ts`),
      import(`${venue}/numbers.ts`),
      import(`${venue}/csv.ts`),
      import(helper),
    ]);
    const text = (v) => JSON.stringify(v);
    const time = async (work) => {
      const from = performance.now();
      const got = await work();
      return [Math.round(performance.now() - from), got];
    };
    /** Puts the list and the small values into the browser's database, each row chained. */
    async function fill(name, log, kv) {
      await backends.indexedDbBackend(name); // makes the database
      const db = await new Promise((done) => {
        const o = indexedDB.open(name);
        o.onsuccess = () => done(o.result);
      });
      const rows = [];
      let prev = '';
      let n = 0;
      for (const entry of log) {
        const row = { n: ++n, at: entry.events[0].at, value: entry, prev };
        const bytes = new TextEncoder().encode(`${prev}|${n}|${row.at}|${text(entry)}`);
        prev = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        rows.push({ ...row, hash: prev });
      }
      const tx = db.transaction(['log', 'kv'], 'readwrite');
      for (const r of rows) tx.objectStore('log').put(r);
      for (const [k, v] of kv) tx.objectStore('kv').put(v, k);
      await new Promise((done) => (tx.oncomplete = done));
      db.close();
    }
    window.__months = { backends, control, numbers, csv, studio, text, time, fill };
  },
  { venue: at('packages/game-kit/src/venue'), helper: at('tests/unit/helpers/busyStudio.ts') },
);

const made = await page.evaluate(
  async ({ months, perDay }) => {
    const { backends, studio, text, fill } = window.__months;
    const memory = backends.memoryBackend();
    const busy = studio.busyStudio(memory, { first: new Date(2025, 0, 1, 10).getTime() });
    const end = new Date(2025, months, 1).getTime();
    while (busy.clock.now < end) await busy.day(perDay);
    window.__log = memory.log;
    window.__end = busy.clock.now;
    window.__truth = busy.desk.state.value;
    const kv = await memory.all('');
    const size = (part) =>
      [...kv].filter(([k]) => k.startsWith(part)).reduce((n, [, v]) => n + text(v).length, 0);
    await fill('with', memory.log, kv);
    await fill('without', memory.log, new Map());
    return {
      entries: memory.log.length,
      events: memory.log.reduce((n, e) => n + e.events.length, 0),
      logMB: memory.log.reduce((n, e) => n + text(e).length, 0) / 1e6,
      snapshotMB: size('snap.') / 1e6,
      headKB: size('snap') / 1e3 - size('snap.') / 1e3,
      namesMB: size('names.') / 1e6,
    };
  },
  { months, perDay },
);
console.log(JSON.stringify(made));

const measured = await page.evaluate(
  async ({ months }) => {
    const { backends, numbers, csv, studio, text, time } = window.__months;
    const open = async (name) => {
      const backend = await backends.indexedDbBackend(name);
      const [ms, busy] = await time(async () => {
        const b = studio.busyStudio(backend, { first: window.__end, seed: 4 });
        await b.desk.ready;
        return b;
      });
      return { ms, backend, desk: busy.desk };
    };
    const out = {};
    const sheet = (state, m) => {
      const span = numbers.monthSpan(new Date(2025, m, 5).getTime());
      const own = (id) => id;
      return text([
        numbers.numbers(state, span),
        numbers.takings(state, span),
        csv.chargesCsv(state, span, own),
        csv.sessionsCsv(state, span, own).replace(/Guest \d+/g, ''),
      ]);
    };
    const same = [];
    const now = await open('with');
    out.startMs = now.ms;
    out.sessionsAtStart = now.desk.state.value.sessions.size;
    // The old months go into packs by themselves, a piece at a time.
    const backend = now.backend;
    const cut = new Date(2025, months - 1, 1).getTime();
    const upTo = window.__log.findIndex((e) => e.events[0].at >= cut);
    let packs = 0;
    let most = 0;
    const [packMs] = await time(async () => {
      for (;;) {
        const [ms, n] = await time(() => backend.pack(upTo));
        if (!n) return;
        packs++;
        most = Math.max(most, ms);
      }
    });
    Object.assign(out, { packs, packMs, longestPackMs: most });
    const all = await backend.all('pack.');
    out.packedMB = [...all.values()].reduce((n, p) => n + p.rows.byteLength, 0) / 1e6;
    const [oneMs] = await time(() =>
      now.desk.reach(numbers.monthSpan(new Date(2025, 0, 5).getTime())),
    );
    out.oldMonthMs = oneMs;
    same.push(sheet(now.desk.state.value, 0) === sheet(window.__truth, 0));
    const [allMs] = await time(() => now.desk.reach({ from: 0, to: window.__end }));
    out.everythingMs = allMs; // what every start took before
    for (let m = 1; m < months; m++)
      same.push(sheet(now.desk.state.value, m) === sheet(window.__truth, m));
    out.totalsTheSame = same.every(Boolean);
    const [exportMs, entries] = await time(() => now.desk.entries(0, window.__end));
    out.exportMs = exportMs;
    out.exportWhole = text(entries) === text(window.__log);
    const [verifyMs, wrong] = await time(() => now.desk.verify());
    Object.assign(out, { verifyMs, wrong });
    const again = await open('with');
    out.startWithPacksMs = again.ms;
    const bare = await open('without');
    out.startWithoutSnapshotMs = bare.ms;
    out.room = await backend.room();
    return out;
  },
  { months },
);
console.log(JSON.stringify(measured, null, 1));
console.log(JSON.stringify(await held()));
console.log(errors.slice(0, 5).join('\n') || 'no errors');
await browser.close();
