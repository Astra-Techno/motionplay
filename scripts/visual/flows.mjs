/** The screens, in the order somebody meets them. Each flow opens the app and walks through them. */

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---- What every flow needs
const PLAYERS = {
  'motionplay.players.v1': {
    players: ['fox', 'peacock', 'rocket'].map((avatar, i) => ({
      ...{
        id: `l-seed${i}`,
        name: ['Disco Peacock', 'Maari', 'Turbo Mango'][i],
        avatar,
        age: 'kids',
      },
      style: {
        ...{ level: null, noJump: false, noSquat: false, seated: false, slower: false },
        ...{ biggerTargets: false, longerWindows: false, hand: 'auto', calmEffects: false },
      },
      sound: { on: true, voice: 1 },
    })),
    ...{ now: { kind: 'local', id: 'l-seed1' }, guest: null, account: {}, lastIn: {} },
  },
  'motionplay.recent.v1': ['brain-jump', 'cricket', 'skybound'],
};
const game = (id, more = '') => `/play/${id}?source=webcam&renderer=webgl&e2e=1${more}`;
const click = (ui, id) =>
  ui.page.evaluate((id) => document.querySelector(`[data-testid="${id}"]`).click(), id);
const there = (ui, id, timeout = 60_000) => ui.id(id).first().waitFor({ timeout });
const gone = (ui, id, timeout = 60_000) =>
  ui.id(id).first().waitFor({ state: 'detached', timeout });
const crowd = (ui, player) =>
  ui.page.evaluate((p) => Object.assign(window.__crowd.player, p), player);
const STANDS = { x: 0.5, size: 0.2, does: 'stand' };
const phase = (ui, wanted, timeout = 60_000) =>
  ui.page.waitForFunction(
    (wanted) => wanted.includes(document.querySelector('.playground')?.dataset.session),
    wanted.split('|'),
    { timeout, polling: 200 },
  );
const ready = (ui) =>
  ui.page.waitForFunction(
    () => window.__mpBody?.state === 'running' && document.querySelector('.game-cover') === null,
    null,
    { timeout: 120_000, polling: 200 },
  );
const phaseNow = (ui) =>
  ui.page.evaluate(() => document.querySelector('.playground')?.dataset.session);
/** An arm goes up until the round begins; it counts only once it was down. */
async function begin(ui) {
  for (const end = Date.now() + 90_000; Date.now() < end;) {
    await crowd(ui, STANDS);
    await sleep(900);
    await crowd(ui, { does: 'hand' });
    for (let i = 0; i < 14; i++) {
      if (/countdown|playing/.test(await phaseNow(ui))) {
        await crowd(ui, STANDS);
        return phase(ui, 'playing', 30_000);
      }
      await sleep(300);
    }
  }
  throw new Error('no round began');
}

// ---- A game from its title to its result
const GAMES = {
  cricket: {},
  'wall-volley': {},
  skybound: {},
  'ring-rivals': {},
  'dance-twin': {},
  // Its answers are places: a step to each of them, and a hand up.
  'brain-jump': { places: [0.28, 0.5, 0.72] },
  'motion-warriors': {
    async before(ui) {
      await there(ui, 'mw-mode-quick');
      await ui.snap('1a-home');
      await click(ui, 'mw-mode-quick');
      await there(ui, 'mw-begin');
      await ui.snap('1b-fighters');
      await click(ui, 'mw-begin');
      await sleep(800);
    },
  },
};
const playGame = (id, { before, places }) => ({
  about: `${id}: title, menu, playing, paused, lost, result`,
  async run(open) {
    const ui = await open();
    await ui.go(game(id));
    await ready(ui);
    await crowd(ui, { x: -1 });
    await sleep(1500);
    await ui.snap('0-nobody', { sizes: ['app', 'tall'], tamil: 'all' });
    await crowd(ui, STANDS);
    await sleep(2500);
    if (before) await before(ui);
    await ui.snap('1-title');
    await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
    await ui.snap('2-menu');
    await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
    await begin(ui);
    for (const does of ['punch', 'jump', 'punch']) {
      await crowd(ui, { does });
      await sleep(1500);
    }
    await ui.snap('3-playing', { settle: 300 });
    if ((await phaseNow(ui)) !== 'playing') await begin(ui);
    await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
    await phase(ui, 'paused', 20_000);
    await ui.snap('4-paused-menu');
    await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
    await phase(ui, 'playing', 30_000).catch(() => begin(ui));
    await crowd(ui, { x: -1 });
    await phase(ui, 'paused', 60_000);
    await sleep(1500);
    await ui.snap('5-player-lost');
    // To the end, with somebody who moves.
    await crowd(ui, STANDS);
    const moves = ['punch', 'jump', 'stand', 'squat', 'punch', 'hand'];
    for (let i = 0, end = Date.now() + 420_000; Date.now() < end; i++) {
      const now = await phaseNow(ui);
      if (now === 'finished') break;
      if (now === 'paused' || now === 'ready') await begin(ui).catch(() => undefined);
      if (places) {
        await crowd(ui, { does: 'stand', x: places[i % places.length] });
        await sleep(1300);
        await crowd(ui, { does: 'hand' });
        await sleep(2200);
        continue;
      }
      await crowd(ui, { does: moves[i % moves.length] });
      await sleep(900);
    }
    await crowd(ui, STANDS);
    await phase(ui, 'finished', 1000);
    await sleep(2500);
    await ui.snap('6-result');
  },
});

// ---- The studio
const at = (id, minutes, pricePaise) => ({
  ...{
    id,
    name: minutes === 1 ? '1 minute' : `${minutes} minutes`,
    minutes,
    pricePaise,
    demo: false,
    active: true,
  },
});
const studioKeep = (studio = {}) => ({
  'motionplay.studio.v1': {
    ...{ on: true, studioName: 'Marina Motion Studio', stationId: 'test-station' },
    packages: [at('m1', 1, 5000), at('m10', 10, 25000), at('m20', 20, 45000), at('m30', 30, 60000)],
    games: ['cricket', 'dance-twin', 'skybound', 'wall-volley'],
    ...studio,
  },
  'motionplay.exhibition.v1': { on: true, mode: 'studio', demoSeconds: 0, showPrices: true },
});
const order = async (ui, command) => {
  const answer = await ui.page.evaluate(
    async ({ file, command }) =>
      (await import(file)).desk().run(command, { role: 'owner', name: 'Test' }),
    { file: ui.kit('venue/controller.ts'), command },
  );
  if (!answer.ok) throw new Error(`the desk said no to ${command.do}: ${answer.why}`);
};
const pay = { how: 'paid', method: 'cash', reference: '' };
const stage = (ui, now, timeout = 60_000) =>
  ui.page.waitForFunction(
    (now) => document.querySelector('[data-testid=studio]')?.dataset.stage === now,
    now,
    { timeout, polling: 200 },
  );
const notes = (ui) =>
  ui.page.evaluate(async (file) => {
    const { noteBoard } = await import(file);
    const round = { game: 'cricket', mode: 'six', level: 'easy', ended: 'done' };
    const week = Date.now() - 24 * 3600_000;
    for (const [alias, score] of [
      ...[
        ['Blue Kite', 24],
        ['Maari', 21],
        ['Turbo Mango', 18],
        ['', 12],
        ['Ravi', 9],
      ],
    ])
      noteBoard({ ...round, score }, alias, Date.now());
    noteBoard({ ...round, score: 30 }, 'Green Deer', week);
  }, ui.kit('venue/boards.ts'));

// ---- The desk
const OWNER = '480261';
async function pin(ui, digits) {
  await there(ui, 'pin-pad');
  await ui.page.keyboard.type(digits);
  await click(ui, 'pin-ok');
}
const fill = async (ui, id, text) => {
  await ui.id(id).fill(text);
  await ui.id(id).press('Enter');
};

// ---- The list
export const flows = {
  home: {
    about: 'the menu with each kind of shelf, players, how hard, goals',
    async run(open) {
      const ui = await open({ app: false, keep: PLAYERS });
      await ui.go('/');
      await there(ui, 'play-button');
      await seedGoals(ui);
      await ui.page.reload();
      await there(ui, 'play-button');
      const kinds = await ui.page.evaluate(() =>
        [...document.querySelectorAll('.kind')].map((b) => b.dataset.testid),
      );
      for (const kind of kinds) {
        await click(ui, kind);
        await sleep(700);
        await ui.snap(`1-${kind}`);
      }
      await click(ui, 'hardness');
      await there(ui, 'easier-done');
      await ui.snap('2-how-hard');
      await ui.go('/players');
      await there(ui, 'play-as-guest');
      await ui.snap('3-players');
      await click(ui, 'player-add');
      await sleep(400);
      await ui.snap('4-new-player');
      await click(ui, 'age-seniors');
      await sleep(400);
      await ui.snap('4-new-player-senior');
      await ui.go('/progress');
      await sleep(1000);
      await ui.snap('5-goals-today');
      for (const tab of ['games', 'extras', 'numbers']) {
        await click(ui, `goals-tab-${tab}`);
        await sleep(400);
        await ui.snap(`5-goals-${tab}`);
      }
      const first = await open({ app: false });
      await first.go('/');
      await there(first, 'play-button');
      await first.snap('0-first-visit');
      await first.go('/play/no-such-game');
      await sleep(800);
      await first.snap('9-no-such-page');
    },
  },
  settings: {
    about: 'the three pages of the settings, licence, update, operator’s phone',
    async run(open) {
      const ui = await open();
      await ui.go('/settings');
      await there(ui, 'settings-done');
      const tabs = await ui.page.evaluate(() =>
        [...document.querySelectorAll('[data-testid^=settings-tab-]')].map((b) => b.dataset.testid),
      );
      for (const tab of tabs) {
        await click(ui, tab);
        await sleep(400);
        await ui.snap(tab.slice('settings-'.length));
      }
      await ui.go('/update');
      await there(ui, 'update');
      await ui.snap('update');
    },
  },
  licence: {
    about: 'the licence page: demo, over, valid',
    async run(open) {
      for (const [name, state] of [
        ['1-demo', { state: 'demo', until: Date.now() + 9 * 86_400_000 }],
        ['2-over', { state: 'ended', until: Date.now() - 86_400_000 }],
        [
          '3-valid',
          {
            ...{ state: 'ok', until: Date.now() + 200 * 86_400_000, number: 'MP-2027-0001' },
            ...{ kind: 'studio', holder: 'Marina Motion Studio', stations: 1 },
            features: ['studio_sessions', 'billing', 'queue'],
            games: ['cricket', 'skybound'],
          },
        ],
      ]) {
        const ui = await open({ before: [[licenceOf, state]] });
        if (name === '1-demo') {
          await ui.go('/');
          await there(ui, 'demo-sign');
          await there(ui, 'play-button');
          await sleep(800);
          await ui.snap('0-home-with-demo', { sizes: ['app', 'tall'] });
        }
        await ui.go('/licence');
        await there(ui, 'licence-title');
        await sleep(500);
        await ui.snap(name);
      }
    },
  },
  setup: {
    about: 'camera choice, the code for the phone, the phone’s camera page',
    async run(open) {
      const ui = await open({ app: false });
      await ui.go('/play/setup?game=cricket&change=1');
      await there(ui, 'card-webcam');
      await ui.snap('1-camera-choice');
      await click(ui, 'card-phone');
      await there(ui, 'local-test');
      await ui.snap('2-phone-local');
      await click(ui, 'local-test');
      await there(ui, 'qr');
      await ui.snap('3-phone-code');
      const link = (await ui.id('camera-url').textContent()).trim();
      const phone = await open({ app: false });
      await phone.page.goto(link);
      await sleep(7000);
      await phone.snap('5-phone-page', { sizes: ['phone', 'tall'] });
      await there(ui, 'playground').catch(() => undefined);

      const none = await open({
        app: false,
        before: [() => (navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]))],
      });
      await none.go('/play/setup?game=cricket&change=1');
      await there(none, 'no-webcam');
      await none.snap('4-no-camera');
      await none.go('/camera');
      await sleep(600);
      await none.snap('6-phone-page-no-link', { sizes: ['phone', 'tall'] });
      const denied = await open({
        app: false,
        before: [
          () =>
            (navigator.mediaDevices.getUserMedia = () =>
              Promise.reject(new DOMException('stubbed', 'NotAllowedError'))),
        ],
      });
      await ui.go('/play/setup?game=cricket&change=1');
      await there(ui, 'card-phone');
      await click(ui, 'card-phone');
      await there(ui, 'local-test');
      await click(ui, 'local-test');
      await there(ui, 'camera-url');
      await denied.page.goto((await ui.id('camera-url').textContent()).trim());
      await sleep(3000);
      await denied.snap('7-phone-page-denied', { sizes: ['phone', 'tall'] });
    },
  },
  calibration: {
    about: 'the instruction of the camera in each of its states, and the warm-up',
    async run(open) {
      const ui = await open();
      await ui.go(game('cricket'));
      await ready(ui);
      const sizes = ['app', 'tv', 'tablet', 'tall', 'phone'];
      for (const [name, player] of [
        ['1-nobody', { x: -1 }],
        ['2-at-the-side', { x: 0.84 }],
        ['3-too-far', { x: 0.5, size: 0.07 }],
        ['4-too-close', { x: 0.5, size: 0.42 }],
        ['5-ready', STANDS],
      ]) {
        await crowd(ui, { ...STANDS, ...player });
        await sleep(3500);
        await ui.snap(name, { sizes });
      }
      await ui.page.evaluate(() => {
        const dark = { t: 'health', camera: 30, model: 20, dark: true, hot: 0, phone: false };
        setInterval(() => window.__tell({ ...dark, paused: false }), 400);
      });
      await sleep(2500);
      await ui.snap('6-dark', { sizes });
      if (await ui.id('warm-up').count()) {
        await click(ui, 'warm-up');
        await sleep(900);
        await ui.snap('7-warm-up', { sizes: ['app', 'tall'] });
      }
    },
  },
  hands: {
    about: 'the cursor in the air with its ring, on the menu and in a game, and the large menu',
    async run(open) {
      const ui = await open({ app: false, keep: PLAYERS });
      await ui.go('/?e2e=1');
      await there(ui, 'play-button');
      await ui.page.waitForFunction(() => '__mpHands' in window);
      await ui.page.evaluate(() => window.__mpHands.used('webcam'));
      await ui.page.evaluate(() => window.__mpHands.toggle());
      await ui.page.waitForFunction(() => window.__mpHands.state === 'on', null, {
        timeout: 120_000,
      });
      await ui.page.evaluate(madeUpHand);
      const point = (selector) => ui.page.evaluate((s) => void (window.__at = s), selector);
      const hold = (selector) => ({
        // The hand goes to the same button wherever it is now, and the ring is half full.
        async again() {
          await point(null);
          await sleep(900);
          await point(selector);
          await sleep(1100);
        },
      });
      await sleep(1500);
      await ui.snap('1-menu', {
        sizes: ['app', 'tv', 'tall'],
        ...hold('[data-testid=play-button]'),
      });
      await ui.go(game('ring-rivals'));
      await phase(ui, 'ready');
      await ready(ui);
      await ui.page.evaluate(madeUpHand);
      await sleep(1500);
      await ui.snap('2-game-start', { sizes: ['app', 'tv'], ...hold('[data-testid=ring-start]') });
      await point('[data-testid=ring-start]');
      await phase(ui, 'playing', 90_000);
      await point(null);
      await sleep(1000);
      // The forearms crossed in front of the chest: the sign for a pause.
      await point('crossed');
      await ui.page.locator('.hud.board').waitFor();
      await point(null);
      await ui.snap('3-large-menu');
      await ui.snap('4-large-menu-cursor', {
        sizes: ['app', 'tv'],
        ...hold('[data-testid=menu-go-on]'),
      });
    },
  },
  ...Object.fromEntries(Object.entries(GAMES).map(([id, more]) => [id, playGame(id, more)])),
  'paint-your-world': {
    about: 'Paint Your World: its screens, a painting, paused, the end',
    async run(open) {
      const ui = await open({
        app: false,
        keep: { 'paintworld.settings.v1': { tutorialSeen: true, reachSeen: true } },
      });
      await ui.go('/play/paint-your-world?source=keyboard&renderer=webgl&e2e=1');
      await there(ui, 'pw-start');
      await ui.snap('1-title');
      for (const screen of ['settings', 'gallery']) {
        await click(ui, `pw-${screen}`);
        await there(ui, `pw-${screen}-screen`);
        await ui.snap(`2-${screen}`);
        await ui.go('/play/paint-your-world?source=keyboard&renderer=webgl&e2e=1');
        await there(ui, 'pw-start');
      }
      await click(ui, 'pw-start');
      await there(ui, 'pw-modes');
      await ui.snap('3-modes');
      await click(ui, 'pw-mode-free');
      await there(ui, 'pw-create');
      const { mouse } = ui.page;
      for (let n = 0; n < 4; n++) {
        await mouse.move(120, 90 + n * 50);
        await mouse.down();
        for (let i = 1; i <= 14; i++) {
          await mouse.move(120 + i * 28, 90 + n * 50 + 40 * Math.sin(i / 2 + n));
          await sleep(40);
        }
        await mouse.up();
      }
      await ui.snap('4-painting');
      await click(ui, 'pw-menu');
      await there(ui, 'pw-tools');
      await ui.snap('5-tools');
      for (const tool of ['brush', 'colour', 'save']) {
        await click(ui, `pw-tool-${tool}`);
        await there(ui, `pw-panel-${tool}`);
        await ui.snap(`6-${tool}`);
      }
    },
  },
  keyboard: {
    about: 'the titles with the keys of a computer',
    async run(open) {
      const ui = await open({ app: false });
      for (const id of [
        'cricket',
        'wall-volley',
        'skybound',
        'ring-rivals',
        'dance-twin',
        'brain-jump',
      ]) {
        await ui.go(`/play/${id}?source=keyboard&renderer=webgl`);
        await ui.page.locator('[data-testid$="-start"]').first().waitFor();
        await sleep(1500);
        await ui.snap(id, { sizes: ['tv', 'desktop', 'tall'] });
      }
      await ui.page.keyboard.press('Enter');
      await phase(ui, 'playing');
      await ui.page.keyboard.press('p');
      await phase(ui, 'paused');
      await ui.snap('paused', { sizes: ['tv', 'desktop', 'tall'] });
    },
  },
  party: {
    about: 'Skybound’s party: next player, its settings, the leaderboard; Dance Twin’s studio',
    async run(open) {
      const ui = await open({
        app: false,
        keep: {
          'skybound.party.v1': {
            entries: [
              'Anu',
              'Ravi',
              'Meena',
              'Karthik',
              'Divya',
              'Arun',
              'Priya',
              'Selvam',
              'Lakshmi',
              'Vijay',
            ].map((name, i) => ({
              ...{ id: i + 1, name, score: 900 - i * 70, metres: 400 - i * 20, coins: 40 - i },
              at: Date.now() - 600_000 + i,
            })),
            ...{ rounds: 10, feedbackUrl: '', nextId: 11, photos: false },
          },
        },
      });
      await ui.go('/play/skybound?source=keyboard&renderer=webgl');
      await ui.page.locator('[data-testid=sky-party], [data-testid=party-title]').first().waitFor();
      if (await ui.id('sky-party').count()) await click(ui, 'sky-party');
      await there(ui, 'party-board');
      await ui.snap('1-leaderboard');
      await click(ui, 'party-settings');
      await there(ui, 'party-close');
      await ui.snap('2-settings');
      await ui.go('/play/dance-twin?source=keyboard&renderer=webgl');
      await there(ui, 'dt-studio');
      await click(ui, 'dt-studio');
      await there(ui, 'st-record');
      await ui.snap('3-dance-studio');
    },
  },
  switching: {
    about: 'another player, several people, who is playing',
    async run(open) {
      const ui = await open();
      await ui.go(game('cricket'));
      await ready(ui);
      await crowd(ui, STANDS);
      await sleep(2000);
      await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
      await click(ui, 'change-player');
      await sleep(1200);
      const sizes = ['app', 'tv', 'tablet', 'tall', 'phone'];
      await ui.snap('1-change-player', { sizes });
      await sleep(4000);
      await begin(ui);
      // The player goes and somebody else stands there, to the side.
      await ui.page.evaluate(() => {
        window.__crowd.others = [{ x: 0.15, size: 0.17, step: 0, does: 'stand' }];
        window.__crowd.player.x = -1;
      });
      await phase(ui, 'paused');
      await sleep(3000);
      await ui.snap('2-somebody-else', { sizes });
      const lab = await open();
      await lab.go('/lab/two');
      await sleep(1500);
      await lab.snap('3-two-players-test', { sizes });
    },
  },
  studio: {
    about: 'the studio on the big screen: its slides, a session, its time, a stop, the thank-you',
    async run(open) {
      const ui = await open({ keep: studioKeep({ dayChallengeOn: true }) });
      await ui.go(game('cricket'));
      await ready(ui);
      await notes(ui);
      await ui.page.reload();
      await ready(ui);
      await crowd(ui, { x: -1 });
      const seconds = (n) => ui.page.evaluate((n) => window.__seconds(n), n);
      const slide = (name) =>
        ui.page.waitForFunction(
          (name) =>
            (document.querySelector('[data-testid=attract-slide]')?.dataset.slide ?? 'game') ===
            name,
          name,
          { timeout: 20_000 },
        );
      await there(ui, 'attract-game');
      await ui.snap('0-show');
      for (const name of ['studio', 'today', 'best', 'how', 'safe']) {
        for (let i = 0; i < 80; i++) {
          const now = await ui.page.evaluate(
            () => document.querySelector('[data-testid=attract-slide]')?.dataset.slide,
          );
          if (now === name) break;
          await seconds(1);
          await sleep(60);
        }
        await slide(name);
        await sleep(900);
        await ui.snap(`1-slide-${name}`);
      }
      await order(ui, { do: 'queue_add', alias: 'Ravi', packageId: 'm1' });
      await order(ui, {
        ...{ do: 'start', packageId: 'm1', alias: 'Anu', greeting: 'Happy birthday, Anu!', pay },
      });
      await stage(ui, 'welcome');
      await sleep(800);
      await ui.snap('2-welcome', { sizes: ['app', 'tv', 'tall', 'phone'] });
      // The welcome goes on by itself after a while.
      if (await ui.id('studio-begin').count()) await click(ui, 'studio-begin');
      await stage(ui, 'choose');
      await sleep(700);
      await ui.snap('3-choose');
      if (await ui.id('choose-cricket').count()) await click(ui, 'choose-cricket');
      await stage(ui, 'play');
      await ready(ui);
      await crowd(ui, STANDS);
      await sleep(1500);
      await ui.snap('4-title-with-time');
      await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
      await ui.snap('4-menu');
      await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
      await begin(ui);
      await sleep(1000);
      await ui.snap('5-playing', { sizes: ['app', 'tv', 'tall', 'phone'] });
      await ui.page.evaluate(async (file) => {
        (await import(file)).desk().run({ do: 'pause' }, { role: 'owner', name: 'Test' });
      }, ui.kit('venue/controller.ts'));
      await there(ui, 'studio-paused');
      await ui.snap('6-paused-by-staff');
      await order(ui, { do: 'resume' });
      await order(ui, { do: 'emergency' });
      await there(ui, 'studio-emergency');
      await ui.snap('7-stopped');
      await order(ui, { do: 'resume' });
      // The time runs out in a round, which goes on to its own end.
      for (const end = Date.now() + 300_000; Date.now() < end;) {
        const now = await ui.page.evaluate(() => [
          document.querySelector('.playground')?.dataset.session,
          document.querySelector('[data-testid=time-left]')?.dataset.level,
          document.querySelector('[data-testid=studio]')?.dataset.stage,
        ]);
        if (now[1] === 'over' || now[2] === 'done') break;
        if (now[0] !== 'playing') await begin(ui).catch(() => undefined);
        await crowd(ui, { does: 'punch' });
        await sleep(1000);
      }
      await ui.snap('8-time-is-over', { sizes: ['app', 'tv', 'tall', 'phone'] });
      await stage(ui, 'done', 200_000);
      await sleep(900);
      await ui.snap('9-thank-you');
    },
  },
  desk: {
    about:
      'the desk: first PIN, prices, now, start, queue, money, receipt, numbers, checks, staff, lock',
    async run(open) {
      const ui = await open({ app: false });
      const { page } = ui;
      await ui.go('/desk');
      await there(ui, 'pin-pad');
      await ui.snap('01-first-run');
      await pin(ui, OWNER);
      await sleep(300);
      await pin(ui, OWNER);
      await there(ui, 'now-nobody');
      await ui.snap('02-no-prices');
      await click(ui, 'tab-settings');
      await there(ui, 'price-m10');
      for (const [id, price] of [
        ['price-m10', '150'],
        ['price-m20', '250.50'],
        ['price-m30', '350'],
        ['studio-name', 'Marina Motion Studio'],
        ['upi-id', 'test.studio@bank'],
      ])
        await fill(ui, id, price);
      await page.evaluate(() =>
        [...document.querySelectorAll('[data-testid=studio-on] button')]
          .find((b) => b.textContent.trim() === 'On')
          .click(),
      );
      await sleep(600);
      const scroll = (id) =>
        page.evaluate(
          (id) =>
            document.querySelector(`[data-testid="${id}"]`).scrollIntoView({ block: 'start' }),
          id,
        );
      await scroll('settings-mode');
      await ui.snap('03-settings', { again: () => scroll('settings-mode') });
      for (const id of ['upi-id', 'settings-privacy', 'staff'])
        await ui.snap(`03-settings-${id}`, { again: () => scroll(id) });
      await click(ui, 'staff-add');
      await ui.id('staff-name').fill('Ravi');
      await ui.snap('04-staff');
      await ui.id('staff-name').blur();
      await pin(ui, '7391');
      await sleep(500);
      await click(ui, 'tab-queue');
      for (const name of ['Red Kite', 'Green Deer']) {
        await ui.id('queue-alias').fill(name);
        await click(ui, 'queue-add');
        await sleep(400);
      }
      await ui.snap('05-queue');
      await click(ui, 'tab-now');
      await sleep(400);
      await ui.snap('06-free');
      await click(ui, 'now-start');
      await there(ui, 'start-dialog');
      await sleep(400);
      await ui.snap('07-start');
      await click(ui, 'package-m20');
      await ui.id('start-alias').fill('Blue Kite');
      await click(ui, 'pay-upi');
      await there(ui, 'upi-qr');
      await ui.snap('08-start-upi');
      await click(ui, 'start-go');
      await there(ui, 'now-session');
      await sleep(500);
      await ui.snap('09-session');
      await click(ui, 'now-extend');
      await there(ui, 'extend-dialog');
      await ui.snap('10-more-time');
      await click(ui, 'ask-close');
      await click(ui, 'now-end');
      await there(ui, 'end-dialog');
      await ui.snap('11-end');
      await click(ui, 'ask-close');
      await click(ui, 'now-stop');
      await there(ui, 'now-emergency');
      await ui.snap('12-stopped');
      await click(ui, 'emergency-over');
      await gone(ui, 'now-emergency');
      await click(ui, 'now-end');
      await click(ui, 'end-left');
      await there(ui, 'now-nobody');
      await click(ui, 'tab-money');
      await there(ui, 'money-tiles');
      await ui.snap('13-money');
      await click(ui, 'money-open');
      await there(ui, 'receipt');
      await ui.snap('14-receipt');
      await click(ui, 'charge-refund');
      await there(ui, 'refund-amount');
      await ui.snap('15-refund');
      await page.keyboard.press('Escape');
      await sleep(300);
      if (await ui.id('ask-close').count()) await click(ui, 'ask-close');
      await click(ui, 'tab-numbers');
      await there(ui, 'numbers-tiles');
      await ui.snap('16-numbers');
      await click(ui, 'tab-checks');
      await there(ui, 'checks-verify');
      await ui.snap('17-checks');
      await click(ui, 'desk-lock');
      await there(ui, 'pin-pad');
      await ui.snap('18-locked');
      await pin(ui, '9042');
      await there(ui, 'door-trouble');
      await ui.snap('19-wrong-pin');
    },
  },
  console: {
    about: 'the page on the operator’s phone',
    async run(open) {
      const { playDesk, startTv } = await import('../../tests/unit/helpers/consoleTv.mjs');
      const desk = playDesk();
      const tv = await startTv({ desk: desk.answer });
      try {
        // The page allows no style of anybody else; the contrast is measured with one.
        const ui = await open({ app: false, device: { bypassCSP: true } });
        const o = { sizes: ['tall', 'phone', 'tablet'], langs: ['en'], plain: true };
        const press = (name) =>
          ui.page.getByRole('button', { name, exact: typeof name === 'string' }).click();
        const PIN = ui.page.getByRole('textbox', { name: 'PIN' });
        await ui.page.setViewportSize({ width: 390, height: 844 });
        await ui.page.goto(tv.codeUrl());
        await ui.page.getByLabel('Name of this phone').fill('Anu’s phone');
        await ui.snap('1-pair', o);
        await press('Pair this phone');
        await PIN.waitFor();
        await ui.snap('2-pin', o);
        await PIN.fill('4711');
        await ui.page.keyboard.press('Enter');
        await ui.page.getByRole('heading', { name: 'Free' }).waitFor();
        await ui.snap('3-free', o);
        await press('Start a session');
        await sleep(400);
        await ui.snap('4-packages', o);
        await press(/^20 minutes/);
        await ui.page.getByRole('textbox', { name: 'Nickname' }).fill('Kavi');
        await press('Next');
        await sleep(300);
        await ui.snap('5-pay', o);
        await press('UPI');
        await ui.page.getByRole('heading', { name: 'Kavi' }).waitFor();
        await ui.snap('6-session', o);
        await ui.page.locator('#stop').click();
        await ui.page.getByText('Everything is stopped').first().waitFor();
        await ui.snap('7-stopped', o);
        tv.trouble = 'offline';
        await ui.page.locator('.trouble').waitFor();
        await ui.snap('8-no-answer', o);
      } finally {
        await tv.close();
      }
    },
  },
  exhibition: {
    about: 'the hall: its settings, its numbers, the strip, goodbye, held',
    async run(open) {
      const show = {
        on: true,
        eventName: 'Chennai Play Expo',
        demoSeconds: 0,
        sessionMinutes: 0.02,
      };
      const hall = { 'motionplay.exhibition.v1': { ...show, games: ['cricket', 'brain-jump'] } };
      const ui = await open({ keep: hall });
      await ui.go('/exhibition');
      await there(ui, 'exhibition-start');
      await ui.snap('1-settings');
      await click(ui, 'tab-numbers');
      await sleep(300);
      await ui.snap('2-numbers');
      await ui.go(game('cricket'));
      await ready(ui);
      await crowd(ui, { x: -1 });
      await sleep(1500);
      await ui.snap('3-nobody');
      await crowd(ui, STANDS);
      await sleep(2000);
      await ui.snap('4-title');
      await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
      await ui.snap('4-menu');
      await ui.page.locator('.hud-toggle').evaluate((el) => el.click());
      await ui.page.keyboard.press('p');
      await there(ui, 'show-held');
      await ui.snap('6-held');
      const over = await open({
        keep: {
          ...hall,
          'motionplay.playClock.v1': {
            ...{ running: true, budgetMs: 1000, playedMs: 1000, overMs: 0, session: 1 },
            at: Date.now() + 20_000,
          },
        },
      });
      await over.go(game('cricket'));
      await ready(over);
      await there(over, 'goodbye');
      await over.snap('5-goodbye');
    },
  },
  trouble: {
    about:
      'no camera, a camera that stopped, a phone that is gone, a game or a picture that failed',
    async run(open) {
      const sizes = ['app', 'tv', 'tablet', 'tall', 'phone'];
      const deny = (name) => [
        (name) =>
          (navigator.mediaDevices.getUserMedia = () =>
            Promise.reject(new DOMException('stubbed', name))),
        name,
      ];
      for (const [name, error] of [
        ['1-not-allowed', 'NotAllowedError'],
        ['2-no-camera', 'NotFoundError'],
      ]) {
        const ui = await open({ app: false, before: [deny(error)] });
        await ui.go(game('cricket'));
        await there(ui, 'status-error');
        await sleep(600);
        await ui.snap(name, { sizes });
      }
      // The app's own camera fails, and a TV without its phone.
      const app = await open();
      await app.page.addInitScript(() => (window.__crowd.camera = false));
      await app.go(game('cricket'));
      await sleep(3000);
      await app.snap('3-camera-starting', { sizes });
      await app.page.evaluate(() => window.__crowd.cameraGoes(true));
      await sleep(1500);
      await app.snap('4-camera-failed', { sizes });

      const stops = await open();
      await stops.go(game('cricket'));
      await ready(stops);
      await crowd(stops, STANDS);
      await begin(stops);
      await stops.page.evaluate(() => window.__crowd.cameraGoes(false));
      await phase(stops, 'paused');
      await sleep(2500);
      await stops.snap('5-camera-silent', { sizes });
      const tv = await open({ before: [aTv] });
      await tv.go(game('cricket'));
      await sleep(4000);
      await tv.snap('6-tv-without-phone', { sizes });

      const plug = await open({ app: false, before: [plugOf] });
      await plug.go('/play/cricket?source=webcam&renderer=webgl');
      await there(plug, 'cricket-start');
      await plug.page.evaluate(() => window.__unplug());
      await there(plug, 'camera-trouble');
      await plug.snap('7-camera-stopped', { sizes });

      const game404 = await open();
      await game404.page.route(/games\/cricket\/game\.ts/, (r) => r.abort());
      await game404.go(game('cricket'));
      await there(game404, 'status-error');
      await game404.snap('8-game-not-loaded', { sizes });
      const dark = await open({ before: [noPicture] });
      await dark.go(game('cricket'));
      await there(dark, 'status-error');
      await dark.snap('9-no-3d-picture', { sizes });
    },
  },
  phonelink: {
    about: 'a paired phone that is lost in the middle of a game',
    async run(open) {
      const ui = await open({ app: false });
      await ui.go('/play/setup?game=cricket');
      await there(ui, 'card-phone');
      await click(ui, 'card-phone');
      await there(ui, 'local-test');
      await click(ui, 'local-test');
      await there(ui, 'camera-url');
      const phone = await open({ app: false });
      await phone.page.goto((await ui.id('camera-url').textContent()).trim());
      await there(ui, 'playground');
      await ui.page.waitForFunction(
        () => document.querySelector('.playground')?.dataset.phone === 'live',
      );
      await sleep(5000);
      await phone.page.goto('about:blank');
      await there(ui, 'phone-down');
      await sleep(1500);
      await ui.snap('1-phone-lost');
    },
  },
};

/** Rounds of a made-up player, so that the goals have something to show. */
async function seedGoals(ui) {
  await ui.page.evaluate(async (file) => {
    const { noteReport } = await import(file);
    const r = (game, mode, level, ended, score, seconds, stats) =>
      noteReport({ game, mode, level, ended, score, seconds, stats });
    const sky = { metres: 212, coins: 22, clears: 9, stumbles: 1, walls: 3, rushes: 0 };
    r('skybound', 'easy', 'easy', 'done', 300, 95, sky);
    await new Promise((d) => setTimeout(d, 1500));
    r('skybound', 'easy', 'easy', 'done', 380, 120, { ...sky, metres: 431, coins: 31 });
    r('cricket', 'six', 'easy', 'done', 11, 70, {
      ...{ balls: 6, runs: 11, fours: 1, sixes: 0, perfect: 2, missed: 1 },
    });
    r('dance-twin', 'sunshine', 'easy', 'done', 3, 90, { stars: 3, moves: 8, joined: 7 });
    r('brain-jump', 'mixed', 'easy', 'done', 4, 130, {
      questions: 5,
      answered: 5,
      firstTry: 4,
      helped: 1,
    });
    await new Promise((d) => setTimeout(d, 800));
  }, ui.kit('game/report.ts'));
}

// ---- Run in the page before the app
function licenceOf(state) {
  const listeners = [];
  const app = window.MotionPlayNative;
  const [add, post] = [app.addEventListener, app.postMessage];
  app.addEventListener = (type, l) => (listeners.push(l), add(type, l));
  app.postMessage = (raw) => {
    if (JSON.parse(raw).t === 'licence')
      listeners.forEach((l) =>
        l({ data: JSON.stringify({ t: 'licence', code: 'K7QM-2XRP-9FHT-W3LC', ...state }) }),
      );
    post(raw);
  };
}
function aTv() {
  const app = window.MotionPlayNative;
  const post = app.postMessage;
  app.postMessage = (raw) => {
    const { t } = JSON.parse(raw);
    if (t === 'linkState' || t === 'start')
      window.__tell({
        ...{ t: 'link', state: 'waiting', qr: 'https://movenwow.com/app', address: '192.168.1.20' },
      });
    else post(raw);
  };
}
function plugOf() {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  const tracks = [];
  let plugged = true;
  navigator.mediaDevices.getUserMedia = async (c) => {
    if (!plugged) throw new DOMException('stubbed', 'NotFoundError');
    const stream = await real(c);
    tracks.push(...stream.getVideoTracks());
    return stream;
  };
  window.__unplug = () => {
    plugged = false;
    tracks.at(-1).stop();
    tracks.at(-1).dispatchEvent(new Event('ended'));
  };
}
function noPicture() {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    return /webgl|webgpu/.test(kind) ? null : real.call(this, kind, ...rest);
  };
}
/** A player whose right hand goes to whatever `window.__at` names, and hangs when it names nothing. */
function madeUpHand() {
  const box = { left: -0.3, right: 0.9, top: -0.34, bottom: 0.32 };
  const at = ([x, y]) => ({ x: 640 + x * 165, y: 300 + y * 165, visible: true });
  setInterval(() => {
    const crossed = window.__at === 'crossed';
    let right = crossed ? [-0.16, 0] : [0.42, 0.98];
    const to =
      window.__at && !crossed && document.querySelector(window.__at)?.getBoundingClientRect();
    if (to)
      right = [
        box.left + ((to.left + to.width / 2) / innerWidth) * (box.right - box.left),
        box.top + ((to.top + to.height / 2) / innerHeight) * (box.bottom - box.top),
      ];
    const body = {
      ...{ timestampMs: performance.now(), hint: 'ok', readyProgress: 1, sideways: 0 },
      ...{ confidence: 1, raised: null, placement: null },
      joints: Object.fromEntries(
        Object.entries({
          ...{ nose: [0, -0.42], leftShoulder: [-0.36, 0], rightShoulder: [0.36, 0] },
          ...{
            leftElbow: crossed ? [-0.3, 0.42] : [-0.4, 0.5],
            rightElbow: crossed ? [0.3, 0.42] : [0.4, 0.5],
          },
          ...{ leftWrist: crossed ? [0.16, -0.02] : [-0.42, 0.98] },
          ...{ rightWrist: right, leftHip: [-0.22, 1], rightHip: [0.22, 1], leftKnee: [-0.2, 1.8] },
          ...{ rightKnee: [0.2, 1.8], leftAnkle: [-0.2, 2.5], rightAnkle: [0.2, 2.5] },
        }).map(([name, place]) => [name, at(place)]),
      ),
    };
    window.__mpBody?.setBody(body);
    window.__mpHands?.setBody(body);
  }, 50);
}
