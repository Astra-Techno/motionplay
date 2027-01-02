/**
 * A studio day without people, over and over: games, paid sessions through the real desk, lost
 * cameras, broken lines, reloads, clips. It looks for what only shows after hours: an error nobody
 * caught, a screen that no longer goes on, paid time that is not right, a list of events that does
 * not add up, memory that only grows.
 *
 *   node scripts/endurance/run.mjs --minutes 40
 *   node scripts/endurance/run.mjs --minutes 10 --scenario sessions,camera --out /tmp/report
 *   node scripts/endurance/run.mjs --list
 *
 * Starts the dev server by itself unless MP_URL says where one runs. Writes `endurance.json` and
 * `endurance.md` and ends with 1 when something was wrong. Everything in front of the camera is made
 * up and the picture is drawn in software: it says nothing about a real TV, phone or person.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    minutes: { type: 'string', default: '40' },
    scenario: { type: 'string', default: 'all' },
    out: { type: 'string', default: 'endurance-report' },
    seed: { type: 'string', default: '1' },
    list: { type: 'boolean', default: false },
  },
});
const MINUTES = Number(args.minutes);
if (!(MINUTES > 0)) throw new Error('--minutes needs a number above 0');

// ---- The server
let server = null;
if (!process.env['MP_URL'] && !args.list) {
  const port = 5190;
  process.env['MP_URL'] = `http://localhost:${port}`;
  // Its own group, so that nothing of it is left behind.
  server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    cwd: 'apps/web',
    stdio: 'ignore',
    detached: true,
  });
  for (let i = 0; ; i++) {
    const there = await fetch(process.env['MP_URL']).then(
      (r) => r.ok,
      () => false,
    );
    if (there) break;
    if (i > 120) throw new Error('the dev server did not start');
    await new Promise((done) => setTimeout(done, 500));
  }
}
const stopServer = () => {
  if (server?.pid) process.kill(-server.pid, 'SIGTERM');
  server = null;
};
process.on('exit', stopServer);

const { BASE, GAMES, gameReady, goTo, launch, startRound, until, watched } =
  await import('../measure/page.mjs');
const { madeUpApp } = await import('./crowd.mjs');
const { checkLedger, watchClock } = await import('./checks.mjs');

const VENUE = `/@fs${resolve('packages/game-kit/src/venue')}`;
let seed = Number(args.seed) || 1;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(random() * list.length)];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---- What is written down
const report = {
  began: new Date().toISOString(),
  minutes: 0,
  machine: `${cpus().length} x ${cpus()[0]?.model ?? '?'}, ${Math.round(totalmem() / 2 ** 30)} GB, drawn in software`,
  scenarios: {},
  samples: [],
  problems: [],
  ledger: null,
};
const began = Date.now();
const minute = () => +((Date.now() - began) / 60_000).toFixed(1);
let now = 'start';
function problem(what) {
  report.problems.push({ at: minute(), scenario: now, what });
  console.log(`  !! ${now}: ${what}`);
}

// ---- The studio: the game on the TV, and the desk in a second window of the same browser
const { browser, context } = await launch({ width: 480, height: 270 });
await context.addInitScript(madeUpApp);
await context.addInitScript(() => {
  const keep = (key, value) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
  };
  const pack = (minutes, pricePaise) => ({
    ...{ id: `m${minutes}`, name: `${minutes} minutes`, minutes, pricePaise },
    ...{ demo: false, active: true },
  });
  keep('motionplay.graphics.v1', { mode: 'tv' });
  keep('motionplay.studio.v1', {
    ...{ on: true, studioName: 'Endurance', stationId: 'endurance', stationCode: 'E1' },
    packages: [pack(1, 5000), pack(10, 25000), { ...pack(2, 0), id: 'demo', demo: true }],
    games: [],
  });
  keep('motionplay.exhibition.v1', { on: true, mode: 'studio', demoSeconds: 0 });
  keep('motionplay.voice.v1', { language: 'en', volume: 1, subtitles: true });
});
const tv = await watched(context);
const game = tv.page;
const desk = await watched(context);
const addressOf = (id) => `/play/${id}?source=webcam&renderer=webgl&e2e=1`;

/** One of the desk's own orders, from the operator's window. */
async function order(command, page = desk.page) {
  const answer = await page.evaluate(
    async ({ VENUE, command }) => {
      const { desk } = await import(`${VENUE}/controller.ts`);
      return desk().run(command, { role: 'owner', name: 'Test' });
    },
    { VENUE, command },
  );
  if (!answer.ok) problem(`the desk said no to ${command.do}: ${answer.why}`);
  return answer.ok;
}
const view = (page = desk.page) =>
  page.evaluate(async (VENUE) => {
    const { desk } = await import(`${VENUE}/controller.ts`);
    await desk().ready;
    await desk().settled();
    return desk().view();
  }, VENUE);
/** The clock as the players' window has it. */
const played = async () => (await view(game)).session?.playedMs ?? null;

/** Waits for a state of the game's window. Not reaching it is what "stuck" means. */
async function reach(name, fn, arg = null, timeout = 45_000) {
  try {
    await until(game, fn, arg, timeout);
    return true;
  } catch {
    const at = await game
      .evaluate(() => ({
        at: location.pathname,
        stage: document.querySelector('[data-testid=studio]')?.dataset['stage'],
        round: document.querySelector('.playground')?.dataset['session'],
        text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
      }))
      .catch(() => 'the page does not answer');
    problem(`stuck: ${name} did not come within ${timeout / 1000} s (${JSON.stringify(at)})`);
    return false;
  }
}
const stage = (want, timeout) =>
  reach(
    `the stage "${want}"`,
    (want) => want.includes(document.querySelector('[data-testid=studio]')?.dataset['stage']),
    want.split('|'),
    timeout,
  );
const phase = (want, timeout) =>
  reach(
    `the round "${want}"`,
    (want) => want.includes(document.querySelector('.playground')?.dataset['session']),
    want.split('|'),
    timeout,
  );
const ready = () =>
  reach(
    'the game and its camera',
    () => window.__mpBody?.state === 'running' && document.querySelector('.game-cover') === null,
    null,
    90_000,
  );
const press = (testid) =>
  game.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    el?.click();
    return el !== null;
  }, testid);
const crowd = (change) =>
  game.evaluate((c) => {
    Object.assign(window.__crowd.player, c.player ?? {});
    if (c.others) window.__crowd.others = c.others;
  }, change);

/** What the script itself has sold, to hold against the desk's own sums. */
const till = { sessions: 0, paid: 0, refunded: 0 };
let guest = 0;
async function begin(minutes, pay = null) {
  const price = { 1: 5000, 10: 25000 }[minutes];
  const free = pay === 'free';
  const ok = await order({
    ...{ do: 'start', packageId: `m${minutes}`, alias: `Guest ${++guest}`, greeting: '' },
    pay: free
      ? { how: 'free', reason: 'A present' }
      : { how: 'paid', method: pick(['cash', 'upi', 'card']), reference: '' },
  });
  if (!ok) return false;
  till.sessions++;
  if (!free) till.paid += price;
  return stage('welcome');
}
/** From the welcome into a game that runs; `id`: this game. */
async function choose(id = null) {
  await press('studio-begin'); // not there any more when they come back to the choice
  if (!(await stage('choose|play'))) return false;
  await sleep(400);
  const open = await game.evaluate(() =>
    [...document.querySelectorAll('[data-testid^="choose-"]')].map((b) =>
      b.dataset['testid'].slice(7),
    ),
  );
  if (open.length) await press(`choose-${open.includes(id) ? id : pick(open)}`);
  return (await stage('play')) && (await ready());
}
/** A raised arm in front of the made-up camera, until the round runs. */
async function play(timeout = 60_000) {
  const end = Date.now() + timeout;
  const at = () => game.evaluate(() => document.querySelector('.playground')?.dataset['session']);
  while (Date.now() < end) {
    await crowd({ player: { x: 0.5, size: 0.2, does: 'stand' } });
    await sleep(900);
    await crowd({ player: { does: 'hand' } });
    for (let i = 0; i < 14; i++) {
      if (/countdown|playing/.test((await at()) ?? '')) {
        await crowd({ player: { does: 'stand' } });
        return phase('playing', 20_000);
      }
      await sleep(300);
    }
  }
  return phase('playing', 1000); // says that it is stuck, and where
}
const round = () => game.evaluate(() => document.querySelector('.playground')?.dataset['session']);
const move = async (ms) => {
  for (const end = Date.now() + ms; Date.now() < end;) {
    await crowd({ player: { does: pick(['jump', 'squat', 'punch', 'hand', 'stand']) } });
    await sleep(Math.min(1500, ms));
  }
  await crowd({ player: { does: 'stand' } });
};
/** Nobody has a session, whatever went wrong before. */
async function clear() {
  const now = await view();
  if (now.emergency) await order({ do: 'resume' });
  if (now.session) await order({ do: 'end', reason: 'endurance' });
}
async function standsStill(why) {
  await sleep(1500); // the game tells the desk a few times a second
  const before = await played();
  await sleep(2500);
  const after = await played();
  if (before !== after) problem(`paid time ran on ${why}: ${before} -> ${after} ms`);
}
const openGame = async (id) => {
  await game.goto(BASE + addressOf(id));
  return ready();
};

// ---- The scenarios. Each call is one lap; none of them may leave something behind.
// Games with a studio visitor's own way in: Motion Warriors and Paint Your World have menus of theirs.
const QUICK = ['cricket', 'wall-volley', 'dance-twin', 'skybound', 'ring-rivals', 'brain-jump'];
let side = null;
/** A second browser profile without a studio, for what visitors of a studio can't reach. */
async function sidePage() {
  if (side) return side;
  const other = await browser.newContext({
    viewport: { width: 480, height: 270 },
    permissions: ['camera'],
    acceptDownloads: true,
  });
  const { countEverything } = await import('../measure/page.mjs');
  await other.addInitScript(countEverything);
  await other.addInitScript(() => {
    if (!localStorage.getItem('motionplay.graphics.v1'))
      localStorage.setItem('motionplay.graphics.v1', '{"mode":"tv"}');
  });
  side = await watched(other);
  await side.page.goto(`${BASE}/`);
  await until(side.page, () => document.querySelector('[data-testid^="game-"]') !== null);
  return side;
}
let turn = 0;
const scenarios = {
  /** Every game from the menu, a few seconds of a round, and back: one page for the whole time. */
  async switching() {
    const { page, errors } = await sidePage();
    const id = GAMES[turn++ % GAMES.length];
    await goTo(page, `/play/${id}?source=webcam&renderer=webgl&delegate=cpu&e2e=1`);
    await gameReady(page, id);
    if (id === 'paint-your-world') await page.evaluate(() => window.__paint?.act.begin('living'));
    else if (!(await startRound(page, 30_000))) problem(`stuck: no round began in ${id}`);
    await sleep(2500);
    await goTo(page, '/');
    await until(page, () => document.querySelector('.playground') === null);
    await sleep(800);
    void errors;
  },
  /** Ten sessions one after the other, as fast as an operator can press: nobody plays long. */
  async sessions() {
    for (let i = 0; i < 10; i++) {
      const queued = random() < 0.3;
      if (queued) await order({ do: 'queue_add', alias: `Waiting ${i}`, packageId: 'm1' });
      if (!(await begin(random() < 0.7 ? 1 : 10, random() < 0.15 ? 'free' : null))) return clear();
      if (random() < 0.4) {
        await press('studio-begin');
        await stage('choose|play');
      }
      if (random() < 0.6) {
        await order({ do: 'pause' });
        await order({ do: 'resume' });
      }
      if (random() < 0.4) {
        const pay = { how: 'paid', method: 'cash', reference: '' };
        const more = { do: 'extend', minutes: 10, packageId: 'm10', reason: '', pay };
        if (await order(more)) till.paid += await lastCharge();
      }
      if (random() < 0.15) {
        await order({ do: 'emergency' });
        await order({ do: 'resume' });
      }
      await order({ do: 'end', reason: 'endurance' });
      if (queued) {
        const { queue } = await view();
        const entry = queue.find((q) => q.alias === `Waiting ${i}`);
        if (entry) await order({ do: 'queue_remove', entryId: entry.id, reason: 'Left' });
      }
      if (random() < 0.2) await refund();
      await stage('done|idle|attract|ready', 20_000);
    }
  },
  /** One paid minute played to its end: lost for a moment, people walking by, a change of players. */
  async paid() {
    if (!(await begin(1)) || !(await choose(pick(['cricket', 'dance-twin'])))) return clear();
    if (!(await play())) return clear();
    await move(4000);
    const others = [
      { x: 0, size: 0.12, step: 0.012 },
      { x: 1, size: 0.15, step: -0.01 },
    ];
    await crowd({ others });
    await move(6000);
    await crowd({ player: { x: 2 } });
    await phase('paused', 30_000);
    await standsStill('while nobody was there');
    await crowd({ player: { x: 0.5, does: 'stand' } });
    // With others about it may be somebody else who stands there now: then a hand is asked for.
    for (let i = 0; i < 12 && /paused/.test((await round()) ?? ''); i++) {
      await sleep(1000);
      if (i > 7) await crowd({ player: { does: i % 2 ? 'hand' : 'stand' } });
    }
    await crowd({ player: { does: 'stand' } });
    // A short round may be over by then.
    if (!(await phase('playing|countdown|finished', 40_000))) return clear();
    await order({ do: 'change_player' });
    await phase('ready', 20_000);
    // Round after round, until the time is used up; then the last one goes on to its own end.
    const over = Date.now() + 240_000;
    for (let left = 1; left > 0 && Date.now() < over;) {
      const { session } = await view(game);
      left = session ? (session.remainingMs ?? 0) : 0;
      const at = await game.evaluate(() => ({
        round: document.querySelector('.playground')?.dataset['session'] ?? '',
        stage: document.querySelector('[data-testid=studio]')?.dataset['stage'],
      }));
      // After a result nobody answered, the guest is asked which game they would like.
      if (at.stage === 'choose') await choose();
      else if (left > 0 && /ready|finished/.test(at.round) && !(await play())) return clear();
      await move(1500);
    }
    if (!(await stage('done', 240_000))) return clear();
    // The thanks stand there for a while, and more time can still be bought. Then it is over.
    let last = await lastSession();
    for (let i = 0; i < 90 && last.state !== 'ended'; i++) {
      await sleep(1000);
      last = await lastSession();
    }
    if (last.state !== 'ended' || last.endReason !== 'time_up')
      problem(`a session that was played to its end is "${last.state}", "${last.endReason}"`);
    if (last.playedMs !== 60_000) problem(`a paid minute was ${last.playedMs} ms long`);
    await clear();
  },
  /** The camera fails aloud or falls silent in the middle of a round, and comes back. */
  async camera() {
    if (!(await begin(10)) || !(await choose('cricket')) || !(await play())) return clear();
    for (const loud of [true, false]) {
      await move(2500);
      await game.evaluate((loud) => window.__crowd.cameraGoes(loud), loud);
      await phase('paused', 30_000);
      await standsStill('without a camera');
      await game.evaluate(() => window.__crowd.cameraComes());
      if (!(await phase('playing', 60_000))) return clear();
    }
    await clear();
  },
  /** The phone that is the camera loses the Wi-Fi and comes back. */
  async phone() {
    if (!(await begin(10)) || !(await choose('dance-twin')) || !(await play())) return clear();
    await game.evaluate(() => {
      window.__crowd.link('lost');
      window.__crowd.cameraGoes(false);
    });
    await phase('paused', 30_000);
    await standsStill('without the phone');
    await game.evaluate(() => {
      window.__crowd.link('connected');
      window.__crowd.cameraComes();
    });
    await phase('playing', 60_000);
    await clear();
  },
  /** No internet in the middle of a session: nothing of it may be needed. */
  async offline() {
    if (!(await begin(10)) || !(await choose('cricket')) || !(await play())) return clear();
    await context.setOffline(true);
    await move(3000);
    await order({ do: 'pause' });
    await standsStill('while the operator held it');
    await order({ do: 'resume' });
    await phase('playing|paused', 20_000);
    await context.setOffline(false);
    await clear();
  },
  /** The page goes into the background, as when somebody presses Home, and comes back. */
  async hidden() {
    if (!(await begin(10)) || !(await choose('dance-twin')) || !(await play())) return clear();
    const show = (hidden) =>
      game.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => (hidden ? 'hidden' : 'visible'),
        });
        window.__crowd.drawing = !hidden; // a page nobody sees draws nothing
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await show(true);
    await standsStill('in the background');
    await show(false);
    await sleep(1500);
    await ready();
    await clear();
  },
  /** The page is loaded anew in the middle of a round: the same guest, the same time. */
  async reload() {
    if (!(await begin(10)) || !(await choose('cricket')) || !(await play())) return clear();
    await move(5000);
    const before = await played();
    await game.reload();
    await ready();
    await stage('play');
    const after = await played();
    if (before === null || after === null || after < before - 2100 || after > before + 3000)
      problem(`a reload changed the time played: ${before} -> ${after} ms`);
    await play();
    await clear();
  },
  /** The operator sends the same guest through the games. */
  async games() {
    if (!(await begin(10)) || !(await choose('cricket'))) return clear();
    for (let i = 0; i < 3; i++) {
      const id = QUICK[turn++ % QUICK.length];
      await order({ do: 'change_game', game: id });
      await reach(id, (id) => document.querySelector(`[data-game="${id}"]`) !== null, id);
      if (!(await ready()) || !(await play())) return clear();
      await move(2000);
    }
    await order({ do: 'reset_station' });
    await ready();
    await clear();
  },
  /** A clip of a dance: recorded, looked at, saved, and thrown away again. */
  async recording() {
    const { page } = await sidePage();
    await goTo(page, '/play/dance-twin?source=keyboard&renderer=webgl&e2e=1');
    const click = async (id, timeout = 60_000) => {
      const sel = `[data-testid="${id}"]`;
      await until(page, (s) => document.querySelector(s) !== null, sel, timeout);
      await page.evaluate((s) => document.querySelector(s).click(), sel);
    };
    await click('dt-studio');
    await click('st-15');
    await click('st-record');
    await click('st-yes');
    await until(page, () => document.querySelector('[data-testid=st-video]') !== null);
    const saved = page.waitForEvent('download', { timeout: 30_000 });
    await click('st-save');
    const file = await saved;
    if (!/\.(mp4|webm)$/.test(file.suggestedFilename())) problem('the clip has no name');
    await file.delete();
    await click('st-again');
    await click('st-back');
    await goTo(page, '/');
    await until(page, () => document.querySelector('.playground') === null);
    await sleep(800);
  },
};

if (args.list) {
  console.log(Object.keys(scenarios).join('\n'));
  await browser.close();
  process.exit(0);
}

const lastSession = () =>
  desk.page.evaluate(async (VENUE) => {
    const { desk } = await import(`${VENUE}/controller.ts`);
    await desk().settled();
    return [...desk().state.value.sessions.values()].at(-1);
  }, VENUE);
const lastCharge = () =>
  desk.page.evaluate(async (VENUE) => {
    const { desk } = await import(`${VENUE}/controller.ts`);
    return [...desk().state.value.charges.values()].at(-1).duePaise;
  }, VENUE);
async function refund() {
  const charge = await desk.page.evaluate(async (VENUE) => {
    const { desk } = await import(`${VENUE}/controller.ts`);
    const all = [...desk().state.value.charges.values()];
    return all.reverse().find((c) => c.state === 'confirmed' && c.duePaise - c.refundedPaise > 0);
  }, VENUE);
  if (!charge) return;
  const paise = Math.min(1000, charge.duePaise - charge.refundedPaise);
  const command = { do: 'refund', chargeId: charge.id, paise, method: 'cash', reason: 'Trouble' };
  if (await order(command)) till.refunded += paise;
}

// ---- The day
const wanted = args.scenario === 'all' ? Object.keys(scenarios) : args.scenario.split(',');
for (const name of wanted) if (!scenarios[name]) throw new Error(`no scenario "${name}"`);
await watchClock(context, VENUE);
await desk.page.goto(`${BASE}/desk`);
if (!(await openGame('cricket'))) throw new Error('the first game did not open');

const seen = new Map([
  [tv, 0],
  [desk, 0],
]);
/** What the pages complained about since the last look. */
function complaints() {
  for (const [page, before] of seen) {
    for (const e of page.errors.slice(before)) problem(e);
    seen.set(page, page.errors.length);
  }
}
async function sample(after) {
  const row = { at: minute(), after, game: await tv.held(), desk: await desk.held() };
  if (side) row.side = await side.held();
  report.samples.push(row);
  const short = (h) => `${h.heapMB} MB, ${h.nodes} nodes, ${h.graphics.textureMB} MB pictures`;
  console.log(
    `${row.at} min, after ${after}: game ${short(row.game)}; desk ${short(row.desk)}${row.side ? `; menu ${short(row.side)}` : ''}`,
  );
}
/** Always the same place for a look, so that the numbers can be compared. */
async function home() {
  await clear();
  await game.evaluate(() => (window.__crowd.others = []));
  await crowd({ player: { x: 0.5, does: 'stand' } });
  if (!(await game.evaluate(() => document.querySelector('[data-game="cricket"]') !== null))) {
    await goTo(game, addressOf('cricket'));
    await ready();
  }
  await sleep(1500);
}
const end = began + MINUTES * 60_000;
let lap = 0;
let broken = 0;
await sample('the start');
while (Date.now() < end && broken < 3) {
  now = wanted[lap++ % wanted.length];
  const from = Date.now();
  const line = (report.scenarios[now] ??= { laps: 0, seconds: 0, problems: 0 });
  const before = report.problems.length;
  try {
    await scenarios[now]();
    broken = 0;
  } catch (error) {
    broken++;
    problem(`the lap broke off: ${String(error.message ?? error).split('\n')[0]}`);
    await context.setOffline(false);
    await openGame('cricket').catch(() => undefined);
  }
  if (side && !seen.has(side)) seen.set(side, 0);
  complaints();
  line.laps++;
  line.seconds += Math.round((Date.now() - from) / 1000);
  line.problems += report.problems.length - before;
  if (lap % wanted.length === 0 || Date.now() > end) {
    await home().catch((e) => problem(`no way home: ${String(e.message).split('\n')[0]}`));
    complaints();
    await sample(`lap ${lap}`);
  }
}
now = 'the end';
report.minutes = minute();

// ---- The sums
await clear();
for (const [name, page] of [
  ['the operator’s window', desk.page],
  ['the players’ window', game],
]) {
  const checked = await checkLedger(page, VENUE);
  for (const p of checked.problems) problem(`${name}: ${p}`);
  report.ledger ??= checked.sums;
}
const sums = report.ledger;
if (sums.sessions !== till.sessions)
  problem(`${till.sessions} sessions were begun, the list has ${sums.sessions}`);
if (sums.inPaise !== till.paid)
  problem(`${till.paid} paise were paid, the list says ${sums.inPaise}`);
if (sums.backPaise !== till.refunded)
  problem(`${till.refunded} paise were given back, the list says ${sums.backPaise}`);
for (const p of await game.evaluate(
  () => JSON.parse(sessionStorage.getItem('__clock') ?? '{}').bad ?? [],
))
  problem(p);

// ---- Growth: the middle of the second quarter against the middle of the last one.
const LIMITS = {
  heapMB: 12,
  nodes: 400,
  listening: 20,
  intervals: 4,
  textureMB: 8,
  workers: 1,
  sounds: 1,
  cameras: 1,
  contexts: 0,
};
const middle = (rows) => [...rows].sort((a, b) => a - b)[Math.floor(rows.length / 2)];
report.growth = {};
for (const who of ['game', 'desk', 'side']) {
  const rows = report.samples.map((s) => s[who]).filter(Boolean);
  if (rows.length < 4) continue;
  const quarter = Math.max(1, Math.floor(rows.length / 4));
  const [early, late] = [rows.slice(quarter, 2 * quarter), rows.slice(-quarter)];
  for (const [key, most] of Object.entries(LIMITS)) {
    const of = (r) => r[key] ?? r.graphics[key] ?? 0;
    const [from, to] = [middle(early.map(of)), middle(late.map(of))];
    (report.growth[who] ??= {})[key] = [from, to];
    if (to - from > most) problem(`${who}: ${key} grew from ${from} to ${to} (limit ${most})`);
  }
}
await browser.close();
stopServer();

// ---- The report
const table = (head, rows) =>
  [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const md = `# Endurance run

${report.began}, ${report.minutes} minutes, seed ${args.seed}. Machine: ${report.machine}.
Made-up players and cameras. **Not a real TV, phone or person.**

${report.problems.length ? `**${report.problems.length} problems**` : '**Nothing was wrong.**'}

## Scenarios

${table(
  ['Scenario', 'Laps', 'Seconds', 'Problems'],
  Object.entries(report.scenarios).map(([n, s]) => [n, s.laps, s.seconds, s.problems]),
)}

## Problems

${report.problems.map((p) => `- ${p.at} min, ${p.scenario}: ${p.what}`).join('\n') || 'None.'}

## The desk's list

${table(
  ['What', 'Value'],
  Object.entries(sums).map(([k, v]) => [k, v]),
)}

## What the pages held (after the garbage was collected)

${table(
  [
    'Minute',
    'Window',
    'Heap MB',
    'DOM nodes',
    'Listeners',
    'Pictures MB',
    'Buffers MB',
    'Workers',
    'Sounds',
    'Cameras',
    'Timers',
  ],
  report.samples.flatMap((s) =>
    ['game', 'desk', 'side']
      .filter((w) => s[w])
      .map((w) => [
        s.at,
        w,
        s[w].heapMB,
        s[w].nodes,
        s[w].listening,
        s[w].graphics.textureMB,
        s[w].graphics.bufferMB,
        s[w].workers,
        s[w].sounds,
        s[w].cameras,
        s[w].intervals,
      ]),
  ),
)}
`;
await mkdir(args.out, { recursive: true });
await writeFile(`${args.out}/endurance.json`, JSON.stringify(report, null, 2));
await writeFile(`${args.out}/endurance.md`, md);
console.log(
  `${report.minutes} min, ${report.problems.length} problems; written to ${args.out}/endurance.md`,
);
process.exit(report.problems.length ? 1 : 0);
