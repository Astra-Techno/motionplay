/**
 * The operator's console on a phone. Plain JavaScript without a build, served by the TV itself over
 * http; every message is sealed (crypto.js). The TV decides everything: this page only shows what
 * it says and sends what was pressed. It keeps the pairings on this phone, and never a PIN.
 */
import { open, pairAnswer, pairRequest, random, seal, toBytes, toText } from './crypto.js';

const KEPT = 'mp-console.v1';
const PORT = 47823;
const ASK_EVERY = 1000;
const OTHERS_EVERY = 5000;
const ANSWER_MS = 7000;
/** A command that got no answer is sent again with the same number, so it counts once. */
const TRIES = 4;
const HERE = location.origin;
const ADDRESS =
  /^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168|127\.0)\.\d{1,3}\.\d{1,3}(:\d{1,5})?$/;

// ---------------------------------------------------------------- what this phone keeps

function load() {
  try {
    const k = JSON.parse(localStorage.getItem(KEPT) ?? '{}');
    return { id: k.id ?? toText(random(16)), name: k.name ?? '', tvs: k.tvs ?? [], shown: k.shown };
  } catch {
    return { id: toText(random(16)), name: '', tvs: [], shown: undefined };
  }
}
const kept = load();
function keep() {
  try {
    localStorage.setItem(KEPT, JSON.stringify(kept));
  } catch {
    // It works until the page is closed.
  }
}
/** What is known now of each TV, by its pairing. */
const now = new Map();
const liveOf = (tv) => {
  let l = now.get(tv.session);
  if (!l) now.set(tv.session, (l = { view: null, who: null, at: 0, state: 'asking', busy: null }));
  return l;
};
const current = () => kept.tvs.find((tv) => tv.session === kept.shown) ?? kept.tvs[0] ?? null;

// ---------------------------------------------------------------- talking to a TV

class Trouble extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/**
 * One message and its answer. One at a time for each TV, so that the numbers stay in order.
 * urgent: what is on its way is given up. Should it reach the TV later, its number is too old.
 */
function talk(tv, ask, urgent = false) {
  const l = liveOf(tv);
  if (urgent) l.abort?.abort();
  const before = urgent ? Promise.resolve() : (l.busy ?? Promise.resolve());
  const mine = before.catch(() => undefined).then(() => say(tv, ask));
  l.busy = mine;
  return mine;
}

async function say(tv, ask, again = true) {
  tv.counter = Math.max(tv.counter + 1, Date.now());
  keep();
  const body = seal(
    toBytes(tv.keys),
    'up',
    tv.session,
    tv.counter,
    Date.now() + tv.offset,
    toText(random(12)),
    JSON.stringify(ask),
  );
  let res;
  const abort = (liveOf(tv).abort = new AbortController());
  const timer = setTimeout(() => abort.abort(), ANSWER_MS);
  try {
    // text/plain: no question to the TV beforehand whether this page may ask.
    res = await fetch(`${tv.url}/m`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: abort.signal,
    });
  } catch {
    throw new Trouble('offline');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 409 && again) {
    tv.counter += 60_000; // another tab of this page was ahead
    return say(tv, ask, false);
  }
  if (res.status === 403) throw new Trouble('ended');
  if (!res.ok) throw new Trouble('offline');
  const sealed = await res.json().catch(() => null);
  const text = sealed && open(toBytes(tv.keys), 'down', tv.session, body.c, sealed);
  if (text === null) throw new Trouble('strange');
  tv.offset = sealed.t - Date.now();
  const answer = JSON.parse(text);
  if (answer.e === 'time' && again) return say(tv, ask, false); // now with the TV's time
  if (answer.e) throw new Trouble(answer.e);
  return answer;
}

async function look(tv) {
  const l = liveOf(tv);
  try {
    const a = await talk(tv, { a: 'state' });
    Object.assign(l, { view: a.view, who: a.who, at: Date.now(), state: 'ok' });
    if (tv.name !== a.view.station.name) {
      tv.name = a.view.station.name;
      keep();
    }
  } catch (e) {
    l.state = e.code ?? 'strange';
  }
}

const WHY = {
  not_signed_in: 'Sign in with your PIN first.',
  not_allowed: 'Only the owner may do this. Use the desk.',
  busy: 'Not now. Somebody is playing, everything is stopped, or the TV is busy.',
  no_session: 'Nobody has a session now.',
  unknown: 'The TV does not know this. Look again.',
  too_much: 'That is too much.',
  reason_missing: 'Say why.',
  not_licensed: 'New paid sessions need a licence. Ask the owner.',
  no_price: 'This package has no price yet. Ask the owner.',
  not_saved: 'The TV could not write it down. Look at the desk.',
  offline: 'The TV does not answer. Look at the Wi-Fi.',
  ended: 'This pairing has ended. Scan the code on the TV again.',
  strange: 'The answer did not come from this TV. Scan the code again.',
};

/** Counts the commands: a stop takes the turn of whatever still waits for its answer. */
let turn = 0;

/** Sends a command until the TV has answered. True when it was done. */
async function run(cmd, words) {
  const tv = current();
  const id = toText(random(16));
  const stop = cmd.do === 'emergency';
  const mine = ++turn;
  const tries = stop ? 3 * TRIES : TRIES;
  let why;
  sending(true);
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, Math.min(400 * i, 1500)));
    try {
      const a = mine === turn && (await talk(tv, { a: 'do', id, cmd }, stop));
      if (mine !== turn) return false; // a stop came in between: this must not undo it
      why = a.ok ? null : a.why;
      break;
    } catch (e) {
      why = e.code ?? 'strange';
      if (mine !== turn) return false;
      if (why !== 'offline' && why !== 'busy') break;
    }
  }
  sending(false);
  if (why === 'not_signed_in') {
    liveOf(tv).who = null;
    return (await askPin()) ? run(cmd, words) : false;
  }
  if (why && stop) toast('The TV did not hear the stop. Stop the game at the TV!', true);
  else toast(why ? (WHY[why] ?? WHY.unknown) : words, Boolean(why));
  await look(tv);
  draw();
  return !why;
}

// ---------------------------------------------------------------- small helpers for the screen

const $ = (id) => document.getElementById(id);
/** h('button.big', {onclick}, 'text', child…): builds elements, so no text is ever read as HTML. */
function h(what, props, ...children) {
  const [tag, ...classes] = what.split('.');
  const el = document.createElement(tag);
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
const button = (classes, text, onclick, props) =>
  h(`button${classes ? `.${classes}` : ''}`, { type: 'button', onclick, ...props }, text);

let toastTimer = 0;
function toast(text, bad = false) {
  const t = $('toast');
  t.textContent = text;
  t.className = bad ? 'on bad' : 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), bad ? 6000 : 2500);
}
/** While a command is on its way no second one starts; the stop button stays alive. */
function sending(on) {
  document.body.toggleAttribute('data-sending', on);
}

const rupees = (paise) =>
  `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: paise % 100 ? 2 : 0 })}`;
function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------- the sheet over the page

let closeSheet = null;
/** Shows a question; resolves with what `done` was given, or null when it was closed. */
function sheet(title, build) {
  closeSheet?.(null);
  return new Promise((resolve) => {
    const before = document.activeElement;
    const done = (value) => {
      if (closeSheet !== done) return;
      closeSheet = null;
      $('sheet').hidden = true;
      $('sheet').replaceChildren();
      $('page').inert = false;
      before?.focus?.();
      resolve(value);
    };
    closeSheet = done;
    const body = h('div.sheet-body', null);
    $('sheet').replaceChildren(
      h(
        'section',
        { role: 'dialog', 'aria-label': title },
        h(
          'header',
          null,
          h('h2', { tabindex: -1 }, title),
          button('close', 'Close', () => done(null)),
        ),
        body,
      ),
    );
    $('sheet').hidden = false;
    $('page').inert = true;
    body.append(...[build(done, body)].flat().filter(Boolean));
    $('sheet').scrollTop = 0;
    (body.querySelector('[autofocus]') ?? $('sheet').querySelector('h2')).focus();
  });
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet?.(null);
});

const choice = (title, options) =>
  sheet(title, (done) =>
    options.map(([value, text, small]) =>
      button('row', [h('b', null, text), small && h('small', null, small)], () => done(value)),
    ),
  );

/** A reason is one press, or own words. */
function reason(title, ready, label) {
  return sheet(title, (done) => {
    const own = h('input', {
      type: 'text',
      maxlength: 80,
      'aria-label': 'Another reason',
      placeholder: 'Another reason',
    });
    return [
      ...ready.map((r) => button('row', h('b', null, r), () => done(r))),
      h(
        'form.own',
        {
          onsubmit: (e) => {
            e.preventDefault();
            if (own.value.trim()) done(own.value.trim());
          },
        },
        own,
        h('button', { type: 'submit' }, label),
      ),
    ];
  });
}

// ---------------------------------------------------------------- the PIN

/** The PIN goes to the TV inside a sealed message, and is forgotten here at once. */
function askPin() {
  const tv = current();
  return sheet('Your PIN', (done) => {
    const pin = h('input.pin', {
      type: 'password',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      maxlength: 12,
      autocomplete: 'off',
      'aria-label': 'PIN',
      autofocus: true,
    });
    const note = h('p.note', { role: 'alert' });
    const go = h('button.big', { type: 'submit' }, 'Sign in');
    return h(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          const typed = pin.value;
          if (!/^\d+$/.test(typed)) return;
          pin.value = '';
          go.disabled = true;
          try {
            const a = await talk(tv, { a: 'pin', pin: typed });
            if (a.who) {
              liveOf(tv).who = a.who;
              draw();
              return done(a.who);
            }
            const wait = Math.ceil((a.waitMs ?? 0) / 1000);
            note.textContent = wait
              ? `Wrong too often. Wait ${wait} seconds.`
              : 'Not right. Try again.';
          } catch (err) {
            note.textContent = WHY[err.code] ?? WHY.strange;
          }
          go.disabled = false;
          pin.focus();
        },
      },
      h('p', null, 'The same PIN as at the desk. This phone does not keep it.'),
      pin,
      note,
      go,
    );
  });
}

// ---------------------------------------------------------------- what can be done

const METHODS = [
  ['cash', 'Cash'],
  ['upi', 'UPI'],
  ['card', 'Card'],
];

/** How it is paid: {pay} or null. */
function askPay(title, price, freeToo) {
  return sheet(title, (done) => {
    const note = h('input', {
      type: 'text',
      maxlength: 40,
      'aria-label': 'Reference, if you like',
      placeholder: 'Last 4 digits, if you like',
    });
    const paid = (method) => done({ how: 'paid', method, reference: note.value.trim() });
    return [
      h('p.price', null, rupees(price)),
      h('p', null, 'Press how it was paid, once you have seen the money:'),
      h(
        'div.three',
        null,
        METHODS.map(([m, text]) => button('big', text, () => paid(m))),
      ),
      note,
      button('row', h('b', null, 'They pay later'), () => done({ how: 'later' })),
      freeToo && button('row', h('b', null, 'For nothing…'), () => done({ how: 'free' })),
    ];
  });
}

async function start(queued) {
  const view = liveOf(current()).view;
  const packages = view.packages.filter((p) => p.demo || view.mayStart);
  if (!packages.length) return toast(WHY.not_licensed, true);
  const wanted = packages.find((p) => p.id === queued?.packageId);
  const packageId =
    wanted?.id ??
    (await choice(
      queued?.alias ? `Which package for ${queued.alias}?` : 'Which package?',
      packages.map((p) => [p.id, p.name, p.demo ? 'free' : rupees(p.pricePaise)]),
    ));
  if (!packageId) return;
  const p = packages.find((x) => x.id === packageId);
  const alias = queued ? queued.alias : await askName('Who plays?');
  if (alias === null) return;
  const pay = p.demo
    ? { how: 'free', reason: 'demonstration' }
    : await askPay(`${p.name}${alias ? `, ${alias}` : ''}`, p.pricePaise, true);
  if (pay?.how === 'free' && !pay.reason)
    pay.reason = await reason(
      'Why for nothing?',
      ['A guest of the house', 'Making good for a problem'],
      'Start',
    );
  if (!pay || pay.reason === null) return;
  await run(
    { do: 'start', packageId, alias, ...(queued ? { queueId: queued.id } : {}), pay },
    'Started',
  );
}
function askName(title) {
  return sheet(title, (done) => {
    const name = h('input', {
      type: 'text',
      maxlength: 20,
      autocomplete: 'off',
      'aria-label': 'Nickname',
      placeholder: 'Nickname',
      autofocus: true,
    });
    return h(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          done(name.value.trim());
        },
      },
      h('p', null, 'A nickname for the screen. No full names.'),
      name,
      h('button.big', { type: 'submit' }, 'Next'),
      button('row', h('b', null, 'Without a name'), () => done('')),
    );
  });
}

async function more() {
  const view = liveOf(current()).view;
  const sold = view.packages.filter((p) => !p.demo && p.minutes !== null && view.mayStart);
  const what = await choice('More time', [
    ['free', '10 minutes, for nothing', 'with a reason'],
    ...sold.map((p) => [p.id, p.name, rupees(p.pricePaise)]),
  ]);
  if (!what) return;
  if (what === 'free') {
    const why = await reason(
      '10 minutes more. Why?',
      ['A problem with the game', 'Waited too long', 'A present of the house'],
      'Give',
    );
    if (why) await run({ do: 'extend', minutes: 10, reason: why }, '10 minutes more');
    return;
  }
  const p = sold.find((x) => x.id === what);
  const pay = await askPay(`${p.name} more`, p.pricePaise, false);
  if (pay)
    await run(
      { do: 'extend', minutes: p.minutes, reason: '', packageId: p.id, pay },
      `${p.name} more`,
    );
}

async function end() {
  const why = await reason('End this session?', ['They stop here', 'A problem'], 'End');
  if (why) await run({ do: 'end', reason: why === 'They stop here' ? 'left' : why }, 'Ended');
}

async function game() {
  const view = liveOf(current()).view;
  const id = await choice(
    'Which game?',
    view.games.map((g) => [g.id, g.name, g.id === view.game?.id ? 'now' : '']),
  );
  if (id) await run({ do: 'change_game', game: id }, 'The TV changes the game');
}

async function add() {
  const alias = await askName('Who waits?');
  if (alias === null) return;
  const view = liveOf(current()).view;
  const packageId = await choice('For what?', [
    ['', 'Not decided yet'],
    ...view.packages.map((p) => [p.id, p.name, p.demo ? 'free' : rupees(p.pricePaise)]),
  ]);
  if (packageId === null) return;
  await run({ do: 'queue_add', alias, packageId: packageId || null }, 'In the queue');
}

async function queued(entry, place, all) {
  const view = liveOf(current()).view;
  const what = await choice(entry.alias || `Number ${place + 1}`, [
    ...(!view.session && !view.emergency ? [['start', 'Start now']] : []),
    ...(place > 0 ? [['first', 'Next in line']] : []),
    ['gone', 'Take out of the queue'],
  ]);
  if (what === 'start') return start(entry);
  if (what === 'first')
    return run({ do: 'queue_move', entryId: entry.id, before: all[0].id }, 'Next in line');
  if (what === 'gone')
    return run({ do: 'queue_remove', entryId: entry.id, reason: 'gone' }, 'Taken out');
}

// ---------------------------------------------------------------- the page

const STATE = {
  waiting: 'Waiting',
  running: 'Playing',
  paused: 'Paused',
  ending: 'Time is up',
  ended: 'Ended',
};
const WAITS = {
  operator: 'you stopped it',
  player_lost: 'the player is out of the picture',
  camera: 'the camera is not ready',
  menu: 'in the menu',
  between_rounds: 'between two rounds',
};

/** Time goes on here between two answers, so that the clock does not jump. */
function left(tv, s) {
  if (s.remainingMs === null) return null;
  const runs = s.state === 'running' && !s.waiting.length && liveOf(tv).state === 'ok';
  return s.remainingMs - (runs ? Math.min(Date.now() - liveOf(tv).at, 3000) : 0);
}

function nowCard(tv, view) {
  const s = view.session;
  if (!s)
    return h(
      'section.now.free',
      null,
      h('h2', null, view.emergency ? 'Everything is stopped' : 'Free'),
      cameraLine(view),
      !view.emergency && button('big.go', 'Start a session', () => start(null)),
    );
  const ms = left(tv, s);
  const paused = s.state === 'paused';
  const waits = s.waiting.map((w) => WAITS[w]).filter(Boolean);
  return h(
    'section.now',
    { 'data-state': s.state },
    h('div.who', null, h('h2', null, s.alias || 'No name'), h('span', null, s.packageName)),
    h('p.clock', { 'data-clock': true }, ms === null ? 'No limit' : clock(ms)),
    h(
      'p.state',
      null,
      h('b', null, view.emergency ? 'Everything is stopped' : (STATE[s.state] ?? '')),
      waits.length && !view.emergency ? `: ${waits.join(', ')}` : '',
      s.unpaid && h('span.tag', null, 'not paid yet'),
      s.demo && h('span.tag', null, 'demo'),
    ),
    h('p.game', null, view.game ? view.game.name : 'No game is open'),
    cameraLine(view),
    h(
      'div.two',
      null,
      paused && !view.emergency
        ? button('big.go', 'Go on', () => run({ do: 'resume' }, 'It goes on'))
        : button('big', 'Pause', () => run({ do: 'pause' }, 'Paused'), {
            disabled: view.emergency || s.state === 'ending',
          }),
      button('big', '+10 min', more),
      button('', 'Change game', game),
      button('', 'New player', () =>
        run({ do: 'change_player' }, 'The TV looks for the new player'),
      ),
    ),
    button('end', 'End session…', end),
  );
}
const cameraLine = (view) =>
  view.camera.state !== 'ok' &&
  h(
    'p.warn',
    null,
    view.camera.line ||
      (view.camera.state === 'off' ? 'The camera is off.' : 'The camera is not ready.'),
  );

function queueCard(view) {
  return h(
    'section.queue',
    null,
    h(
      'header',
      null,
      h('h2', null, `Queue${view.queue.length ? ` (${view.queue.length})` : ''}`),
      button('', 'Add', add),
    ),
    view.queue.length
      ? h(
          'ol',
          null,
          view.queue.map((q, i, all) =>
            h(
              'li',
              null,
              button(
                'row',
                [
                  h('b', null, q.alias || `Number ${i + 1}`),
                  h('small', null, view.packages.find((p) => p.id === q.packageId)?.name ?? ''),
                ],
                () => queued(q, i, all),
              ),
            ),
          ),
        )
      : h('p.none', null, 'Nobody waits.'),
  );
}

/** The one line a TV has in the list. */
function tabLine(tv) {
  const { view, state } = liveOf(tv);
  const s = view?.session;
  if (state !== 'ok') return 'no answer';
  if (view.emergency) return 'STOPPED';
  if (!s) return 'free';
  if (s.state === 'paused') return 'paused';
  const ms = left(tv, s);
  return ms === null ? 'playing' : clock(ms);
}

function tabs() {
  if (kept.tvs.length < 2) return null;
  const show = (tv) => () => {
    kept.shown = tv.session;
    keep();
    draw();
    void look(tv).then(() => draw());
  };
  return h(
    'nav',
    { 'aria-label': 'TVs' },
    kept.tvs.map((tv) =>
      button('', [h('b', null, tv.name), h('small', null, tabLine(tv))], show(tv), {
        'aria-current': tv === current() ? 'true' : undefined,
        'data-alarm': Boolean(liveOf(tv).view?.emergency),
      }),
    ),
  );
}

let drawn = '';
function draw(force = false) {
  const tv = current();
  $('stopbar').hidden = !tv;
  if (!tv) return welcome();
  const l = liveOf(tv);
  const { view, who } = l;
  // With several TVs it must be plain which one stops.
  $('stop').textContent = view?.emergency
    ? 'Go on after the stop…'
    : kept.tvs.length > 1
      ? `Stop ${tv.name}`
      : 'Stop everything';
  $('stopbar').toggleAttribute('data-stopped', Boolean(view?.emergency));
  const old = Date.now() - l.at > 5000;
  // Only what changed is drawn again: a press in the middle of it must not get lost.
  const now = JSON.stringify([
    kept.shown,
    kept.tvs.map((t) => [
      t.name,
      liveOf(t).state,
      liveOf(t).view?.emergency,
      liveOf(t).view?.session?.state,
    ]),
    l.state,
    who,
    old,
    view && {
      ...view,
      at: 0,
      session: view.session && { ...view.session, playedMs: 0, remainingMs: 0 },
    },
  ]);
  if (!force && now === drawn) return clocks();
  drawn = now;
  const page = [
    tabs(),
    h(
      'header.top',
      null,
      h('h1', null, tv.name),
      who
        ? button(
            'who',
            `${who.name}: sign out`,
            () =>
              void talk(tv, { a: 'out' })
                .then(() => look(tv))
                .then(draw, draw),
          )
        : button('who', 'Sign in', () => void askPin()),
    ),
  ];
  if (l.state !== 'ok' && (old || l.state === 'ended' || l.state === 'strange'))
    page.push(
      h(
        'section.trouble',
        { role: 'alert' },
        h('p', null, l.state === 'asking' ? 'Asking the TV…' : (WHY[l.state] ?? 'The TV is busy.')),
        ['ended', 'strange', 'offline'].includes(l.state) &&
          button('', 'Take this TV off my list', () => remove(tv)),
      ),
    );
  if (view && l.state !== 'ended') {
    if (view.warnings.length)
      page.push(
        h(
          'section.warn',
          null,
          view.warnings.map((w) => h('p', null, warning(w))),
        ),
      );
    page.push(nowCard(tv, view), queueCard(view), settings(tv));
  }
  const at = scrollY;
  $('page').replaceChildren(...page.filter(Boolean));
  // What is shown is how it was: nothing of it can be pressed until the TV answers again.
  const gone = old && l.state !== 'ok';
  for (const card of document.querySelectorAll('.now, .queue')) {
    card.toggleAttribute('data-old', gone);
    card.inert = gone;
  }
  scrollTo(0, at);
}
const warning = (w) =>
  w.startsWith('storage:') ? 'The TV can’t write down what happens. Look at the desk.' : w;

function clocks() {
  const tv = current();
  const s = liveOf(tv).view?.session;
  const el = document.querySelector('[data-clock]');
  if (s && el && s.remainingMs !== null) el.textContent = clock(left(tv, s));
  document.querySelectorAll('nav small').forEach((line, i) => {
    if (kept.tvs[i]) line.textContent = tabLine(kept.tvs[i]);
  });
}

function settings(tv) {
  return h(
    'details',
    null,
    h('summary', null, 'This phone'),
    h(
      'p',
      null,
      `Paired with ${tv.name} until ${new Date(tv.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
    ),
    h(
      'p',
      null,
      'For a second TV: scan its code, open its page, and press “Show it in another TV’s page” there. Its number to type is ',
      h('b', null, new URL(tv.url).host.replace(`:${PORT}`, '')),
      '.',
    ),
    tv.url === HERE && button('', 'Show it in another TV’s page…', () => handOver(tv)),
    button('', 'End the pairing of this phone', async () => {
      await talk(tv, { a: 'bye' }).catch(() => undefined);
      remove(tv);
    }),
  );
}

function remove(tv) {
  kept.tvs = kept.tvs.filter((t) => t !== tv);
  now.delete(tv.session);
  keep();
  draw(true);
}

/**
 * A page can only keep things for its own TV. To see two TVs in one list, this one gives its
 * pairing to the other TV's page, in the part of the address that no browser sends anywhere.
 */
async function handOver(tv) {
  const to = await sheet('Show it in another TV’s page', (done) => {
    const address = h('input', {
      type: 'text',
      inputmode: 'decimal',
      'aria-label': 'Number of the other TV',
      placeholder: '192.168.1.20',
      autofocus: true,
    });
    const note = h('p.note', { role: 'alert' });
    return h(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          const typed = address.value.trim();
          if (!ADDRESS.test(typed))
            return void (note.textContent = 'The number looks like 192.168.1.20.');
          const url = `http://${typed.includes(':') ? typed : `${typed}:${PORT}`}`;
          try {
            // Only whether somebody is there: the answer can't be read from here.
            await fetch(`${url}/`, { mode: 'no-cors', signal: AbortSignal.timeout(3000) });
            done(url);
          } catch {
            note.textContent = 'No TV answers there. Is its console switched on?';
          }
        },
      },
      h(
        'p',
        null,
        'The other TV must be paired with this phone already. Its number is on its page, under “This phone”.',
      ),
      address,
      note,
      h('button.big', { type: 'submit' }, 'Show it there'),
    );
  });
  if (!to) return;
  const { url, session, keys, counter, offset, name, until } = tv;
  const pairing = toText(
    new TextEncoder().encode(JSON.stringify({ url, session, keys, counter, offset, name, until })),
  );
  remove(tv); // two pages with one pairing would stand in each other's way
  location.href = `${to}/#add=${pairing}`;
}

// ---------------------------------------------------------------- pairing

function welcome() {
  if (drawn === 'welcome') return;
  drawn = 'welcome';
  $('page').replaceChildren(
    h(
      'section.hello',
      null,
      h('h1', null, 'Desk on a phone'),
      h(
        'p',
        null,
        'This phone is not paired. On the TV open the desk, switch on “Operator’s phone” and scan the code there with this phone’s camera.',
      ),
    ),
  );
}

async function pair(code) {
  const secret = toBytes(code);
  const name = await sheet('Use this phone for the desk?', (done) => {
    const input = h('input', {
      type: 'text',
      maxlength: 30,
      value: kept.name || guess(),
      'aria-label': 'Name of this phone',
      autocomplete: 'off',
    });
    return h(
      'form',
      {
        onsubmit: (e) => {
          e.preventDefault();
          done(input.value.trim() || 'Phone');
        },
      },
      h('p', null, 'Its name in the list on the TV:'),
      input,
      h('button.big', { type: 'submit', autofocus: true }, 'Pair this phone'),
    );
  });
  if (!name) return;
  const nonce = toText(random(16));
  try {
    const res = await fetch('/m', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(pairRequest(secret, kept.id, nonce, name)),
      signal: AbortSignal.timeout(ANSWER_MS),
    });
    if (res.status === 403)
      return toast('This code is used up or too old. Scan the new one on the TV.', true);
    const a = await res.json();
    if (a.e === 'full') return toast('Six phones are paired already. End one at the desk.', true);
    const got = pairAnswer(secret, kept.id, nonce, a);
    if (!got) return toast(WHY.strange, true);
    kept.name = name;
    kept.tvs = kept.tvs.filter((t) => t.url !== HERE);
    kept.tvs.push({ url: HERE, ...got, counter: 0, offset: a.t - Date.now(), name: a.w });
    kept.shown = got.session;
    keep();
    toast('Paired');
    await look(current());
    draw(true);
    void askPin();
  } catch {
    toast(WHY.offline, true);
  }
}
const guess = () =>
  /iPhone/.test(navigator.userAgent)
    ? 'iPhone'
    : /Android/.test(navigator.userAgent)
      ? 'Android phone'
      : 'Phone';

/** A pairing that another TV's page brought along: taken only when that TV answers to it. */
async function takeOver(text) {
  let tv;
  try {
    const p = JSON.parse(new TextDecoder().decode(toBytes(text)));
    const url = new URL(p.url);
    if (url.protocol !== 'http:' || !ADDRESS.test(url.host) || toBytes(p.keys).length !== 128)
      return;
    tv = {
      url: url.origin,
      session: String(p.session),
      keys: p.keys,
      counter: Number(p.counter),
      offset: Number(p.offset),
      name: String(p.name).slice(0, 40),
      until: Number(p.until),
    };
  } catch {
    return;
  }
  const yes = await sheet(`Add ${tv.name} to this list?`, (done) => [
    h('p', null, `The TV at ${new URL(tv.url).host}.`),
    button('big', 'Add it', () => done(true)),
  ]);
  if (!yes) return;
  await look(tv);
  if (liveOf(tv).state !== 'ok')
    return toast('That TV does not know this phone. Scan its code again.', true);
  kept.tvs = [...kept.tvs.filter((t) => t.url !== tv.url), tv];
  kept.shown = tv.session;
  keep();
  draw(true);
}

// ---------------------------------------------------------------- begin

$('stop').addEventListener('click', () => {
  closeSheet?.(null);
  if (liveOf(current()).view?.emergency) void run({ do: 'resume' }, 'It goes on');
  else void run({ do: 'emergency' }, 'Everything is stopped');
});
document.addEventListener(
  'click',
  (e) => {
    // One command at a time; the stop is never held up.
    if (!document.body.hasAttribute('data-sending') || e.target.closest?.('#stop')) return;
    if (!e.target.closest?.('button')) return;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);

/** The secrets in the address leave it, and the history, at once. */
function fromAddress() {
  const [, what, value] = /^#(c|add)=([\w-]+)$/.exec(location.hash) ?? [];
  if (!what) return;
  history.replaceState(null, '', location.pathname);
  void (what === 'c' ? pair(value) : takeOver(value));
}
addEventListener('hashchange', fromAddress);

kept.tvs = kept.tvs.filter((t) => t.until > Date.now());
keep();
draw(true);
fromAddress();

async function follow() {
  for (;;) {
    const tv = current();
    if (tv && !document.hidden) {
      await look(tv);
      draw();
    }
    await new Promise((r) => setTimeout(r, ASK_EVERY));
  }
}
void follow();
setInterval(() => {
  if (document.hidden) return;
  for (const tv of kept.tvs) if (tv !== current()) void look(tv).then(() => draw());
}, OTHERS_EVERY);
setInterval(() => current() && clocks(), 250);
document.addEventListener('visibilitychange', () => {
  const tv = current();
  if (!document.hidden && tv) void look(tv).then(() => draw());
});
