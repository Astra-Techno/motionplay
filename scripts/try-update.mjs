// Presses the Update button on a connected Android device or emulator, the way a player with a TV
// remote does (keys only), and checks what Android has installed afterwards. Needs adb, and the two
// apps and the text file from the android-update release page in this folder. Plain Node.
// Run by .github/workflows/update-button.yml.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const APP = 'com.astratechno.motionplay.debug';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 });
const sh = (c) => adb('shell', c);
const key = (k) => sh(`input keyevent ${k}`);
let shots = 0;
mkdirSync('shots', { recursive: true });
function shot(name) {
  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 });
  writeFileSync(`shots/${++shots}-${name}.png`, png);
  console.log(`  picture ${shots}: ${name}`);
}

/** Runs a line of JavaScript in the app's page (debug builds allow it, as chrome://inspect does). */
let socket = null;
async function page(js) {
  const pid = sh(`pidof ${APP} || true`).trim();
  if (!pid) return null;
  if (socket?.pid !== pid || socket.readyState !== 1) {
    try {
      adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      const list = await (await fetch('http://127.0.0.1:9333/json')).json();
      socket = new WebSocket(list[0].webSocketDebuggerUrl);
      await new Promise((ok, no) => {
        socket.onopen = ok;
        socket.onerror = no;
      });
      socket.pid = pid;
    } catch {
      socket = null;
      return null;
    }
  }
  const s = socket;
  return Promise.race([
    new Promise((ok) => {
      s.onmessage = (e) => ok(JSON.parse(e.data).result?.result?.value ?? null);
      s.send(
        JSON.stringify({
          id: 1,
          method: 'Runtime.evaluate',
          params: { expression: js, returnByValue: true },
        }),
      );
    }),
    wait(4000, null),
  ]);
}
const title = () => page(`document.querySelector('[data-testid=update-title]')?.textContent`);

/** The words on Android's own screens, and where they are. */
function screen() {
  try {
    sh('uiautomator dump /sdcard/ui.xml >/dev/null 2>&1');
    return adb('exec-out', 'cat', '/sdcard/ui.xml');
  } catch {
    return '';
  }
}
function tap(ui, pattern) {
  for (const node of ui.match(/<node [^>]*>/g) ?? []) {
    const text = /(?: |^)text="([^"]*)"/.exec(node)?.[1] ?? '';
    const b = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    if (!b || !pattern.test(text)) continue;
    sh(`input tap ${(+b[1] + +b[3]) / 2} ${(+b[2] + +b[4]) / 2}`);
    console.log(`  tapped "${text}"`);
    return true;
  }
  return false;
}

async function until(what, seconds, test) {
  const end = Date.now() + seconds * 1000;
  let last;
  while (Date.now() < end) {
    last = await test();
    if (last) {
      console.log(`ok  ${what}`);
      return last;
    }
    await wait(700);
  }
  shot(`failed`);
  console.log(screen().match(/text="[^"]+"/g));
  throw new Error(`not seen: ${what} (page says ${await title()})`);
}
const installed = () => {
  const path = sh(`pm path ${APP}`).trim().replace('package:', '');
  return sh(`sha256sum ${path}`).split(' ')[0];
};
/** Every way out, and only done when Android itself says so. */
async function online(on) {
  const word = on ? 'enable' : 'disable';
  sh(`svc wifi ${word}; svc data ${word}`);
  sh(`cmd connectivity airplane-mode ${on ? 'disable' : 'enable'} 2>/dev/null || true`);
  const none = () => /Active default network: none/.test(sh('dumpsys connectivity'));
  await until(on ? 'internet on' : 'internet off', 60, () => none() !== on);
}
const start = () => sh(`am start -W -n ${APP}/com.astratechno.motionplay.MainActivity`);

const promised = /sha256=(\w+)/.exec(readFileSync('motionplay-version.txt', 'utf8'))[1];
sh('settings put global window_animation_scale 0; settings put system screen_off_timeout 1800000');
sh('input keyevent 82; wm dismiss-keyguard');
// Android's own "Viewing full screen" hint, once per device, would take the keys.
sh('settings put secure immersive_mode_confirmations confirmed');
// So would "Pixel Launcher isn't responding" on a slow test computer.
sh('settings put global hide_error_dialogs 1');
console.log(adb('install', '-r', 'motionplay-update-old.apk').trim());
if (installed() === promised) throw new Error('both apps are the same');

console.log('Without internet');
await online(false);
start();
await until('the menu, with Play chosen', 90, () =>
  page(`document.activeElement?.dataset.testid === 'play-button'`),
);
await wait(4000);
if (await page(`!!document.querySelector('[data-testid=update-link]')`))
  throw new Error('a notice without internet');
shot('menu-without-internet');
await online(true);
await wait(4000);
sh(`am force-stop ${APP}`);

console.log('With internet');
start();
await until('"Update ready" in the menu', 90, () =>
  page(
    `document.querySelector('[data-testid=update-link]')?.textContent.trim() === 'Update ready'`,
  ),
);
// On a touch screen Android keeps the first arrow for itself; a TV does not.
await until('the button is one press Up', 10, async () => {
  key('DPAD_UP');
  await wait(400);
  return page(`document.activeElement?.dataset.testid === 'update-link'`);
});
shot('menu-update-ready');
key('DPAD_CENTER');
await until('the update page', 20, async () =>
  /^A new (MotionPlay|MoveNWow) is ready$/.test(await title()),
);
await wait(500);
shot('update-page');
key('DPAD_CENTER');
await until('the download', 30, async () =>
  /^Downloading (MotionPlay|MoveNWow)$/.test(await title()),
);
shot('downloading');
// Pull the plug in the middle.
await online(false);
await wait(5000);
shot('no-internet-while-downloading');
await online(true);
await until("Android's permission is asked for", 180, async () => {
  const t = await title();
  if (/broke off/.test((await page('document.body.innerText')) ?? '')) key('DPAD_CENTER');
  return t === 'Android needs your OK';
});
shot('android-needs-ok');
const before = sh(`pidof ${APP}`).trim();
key('DPAD_CENTER');
await until("Android's switch", 20, () => /Allow from this source/.test(screen()));
shot('android-switch');
tap(screen(), /Allow from this source/);
await wait(1500);
shot('android-switch-on');
key('BACK');
await until("Android's installer", 60, () => {
  const ui = screen();
  return /packageinstaller/.test(ui) && /text="(Update|Install)"/i.test(ui);
});
console.log(
  sh(`pidof ${APP} || true`).trim() === before
    ? '  the app stayed open meanwhile'
    : '  Android had stopped the app meanwhile, and it went on by itself',
);
shot('android-installer');

console.log('Saying no first');
if (!tap(screen(), /^Cancel$/i)) key('BACK');
await until('"not installed yet"', 30, async () =>
  /not installed yet/.test((await page('document.body.innerText')) ?? ''),
);
shot('said-no');
key('DPAD_CENTER');
await until("Android's installer again", 60, () =>
  /text="(Update|Install)"/i.test(/packageinstaller/.test(screen()) ? screen() : ''),
);
tap(screen(), /^(Update|Install)$/i);
await until('the new app is installed', 120, () => installed() === promised);
await wait(2500);
shot('installed');
if (/not installed/i.test(screen())) throw new Error('Android says it is not installed');
if (tap(screen(), /^Open$/i)) console.log('ok  Android offers "Open"');
else start();
await until('the new app opens at its menu', 90, () =>
  page(`!!document.querySelector('[data-testid=play-button]')`),
);
await wait(6000);
if (await page(`!!document.querySelector('[data-testid=update-link]')`))
  throw new Error('the new app calls itself old');
if ((await page('document.title')) !== 'MoveNWow') throw new Error('the new app has another name');
shot('new-app');
// The name under the icon, as Android's own list of apps has it.
sh('am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:' + APP);
await until("the app's name in Android", 30, () => /text="MoveNWow"/.test(screen()));
shot('name-in-android');

console.log('The way back');
console.log(adb('install', '-r', 'motionplay-update-old.apk').trim());
if (installed() === promised) throw new Error('the older app did not install over the new one');
console.log('ok  an older app still installs over a newer one');
process.exit(0);
