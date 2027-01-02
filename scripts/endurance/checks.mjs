/** What the endurance run holds against the desk: its clock every second, and its list at the end. */

/**
 * Looks at the paid time once a second in the players' window, also over reloads: it may never go
 * back, never run faster than a real clock, and never be more than was bought.
 */
export async function watchClock(context, venue) {
  await context.addInitScript((venue) => {
    if (location.pathname.startsWith('/desk')) return;
    const KEY = '__clock';
    const was = JSON.parse(sessionStorage.getItem(KEY) ?? '{"bad":[]}');
    const keep = () => sessionStorage.setItem(KEY, JSON.stringify(was));
    const bad = (what) => {
      if (was.bad.length < 20) was.bad.push(what);
    };
    let desk = null;
    let clock = null;
    setInterval(async () => {
      if (!document.querySelector('.playground')) return;
      try {
        desk ??= (await import(`${venue}/controller.ts`)).desk();
        clock ??= (await import(`${venue}/playClock.ts`)).studioClock();
      } catch {
        return; // the page is on its way out
      }
      const s = desk.session();
      const at = Date.now();
      // The clock itself: what the desk shows of it comes a second later, or more on a busy computer.
      if (!s || clock.owner !== s.id) was.id = null;
      else {
        const ms = Math.round(clock.clock.playedMs);
        if (was.id === s.id) {
          const more = ms - was.ms;
          // Up to two seconds can be lost with the page; they are the player's.
          if (more < (was.fresh ? -2100 : 0)) bad(`paid time went back: ${was.ms} -> ${ms} ms`);
          if (more > at - was.at + 1500)
            bad(`${more} ms were counted in ${at - was.at} ms of real time`);
        }
        Object.assign(was, { id: s.id, ms, at, fresh: false });
      }
      keep();
    }, 1000);
    was.fresh = true;
  }, venue);
}

/** The list of events against the state, and against itself. */
export const checkLedger = (page, venue) =>
  page.evaluate(async (venue) => {
    const [{ desk }, { replay }, { takings }] = await Promise.all([
      import(`${venue}/controller.ts`),
      import(`${venue}/ledger.ts`),
      import(`${venue}/numbers.ts`),
    ]);
    const d = desk();
    await d.settled();
    const problems = [];
    const span = { from: 0, to: Date.now() + 86_400_000 };
    const entries = await d.entries(span.from, span.to);
    const events = entries.flatMap((e) => e.events);
    const again = replay(events, d.settings.stationId);
    const now = d.state.value;
    const text = (v) => JSON.stringify(v);
    const [a, b] = [takings(now, span), takings(again, span)];
    if (text(a) !== text(b)) problems.push(`the takings differ: ${text(a)} and ${text(b)}`);

    // The sums once more, straight from the events.
    const due = new Map();
    const sums = { inPaise: 0, backPaise: 0 };
    const receipts = [];
    for (const e of events) {
      if (e.kind === 'charge_made') due.set(e.charge.id, e.charge.duePaise);
      if (e.kind === 'payment_confirmed') {
        sums.inPaise += due.get(e.chargeId);
        receipts.push(e.receipt);
      }
      if (e.kind === 'refunded') sums.backPaise += e.paise;
    }
    if (sums.inPaise !== a.inPaise || sums.backPaise !== a.backPaise)
      problems.push(`the events say ${text(sums)}, the takings ${a.inPaise} and ${a.backPaise}`);
    const numbers = receipts.map((r) => Number(r.split('-').at(-1)));
    if (numbers.some((n, i) => n !== i + 1)) problems.push('the receipts have a gap or a double');
    const ids = events.map((e) => e.id);
    if (new Set(ids).size !== ids.length) problems.push('an event is there twice');

    const sessions = [...now.sessions.values()];
    for (const s of sessions) {
      const other = again.sessions.get(s.id);
      if (!other || other.playedMs !== s.playedMs || other.state !== s.state)
        problems.push(`a session differs: ${text(s)} and ${text(other)}`);
      if (s.budgetMs !== null && s.playedMs > s.budgetMs)
        problems.push(`more was taken than was bought: ${s.playedMs} of ${s.budgetMs} ms`);
      if (s.state !== 'ended') problems.push(`a session never ended: ${s.state}`);
    }
    if (now.currentId !== null) problems.push('somebody still has the station');
    const wrong = await d.verify();
    if (wrong !== null) problems.push(`entry ${wrong} does not follow from the one before`);
    if (d.trouble.value) problems.push(`the desk says "${d.trouble.value}"`);
    return {
      problems: problems.slice(0, 20),
      sums: { ...sums, sessions: sessions.length, events: events.length, entries: entries.length },
    };
  }, venue);
