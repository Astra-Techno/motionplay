#!/usr/bin/env node
// Makes a licence and signs it, by hand and offline. Explained, with every case, in
// docs/commercial-edition/LICENSING_GUIDE.md.
//
//   a new one   node scripts/licence/issue.mjs --key KEY.pem --kind studio --holder "Name of the studio" \
//                 --device K7QM-2XRP-9FHT-W3LC --until 2028-01-01
//   longer      node scripts/licence/issue.mjs --key KEY.pem --renew MP-2027-0001 --until 2029-01-01
//   other TV    node scripts/licence/issue.mjs --key KEY.pem --move MP-2027-0001 --device NEWC-ODEX-XXXX-XXXX
//
// Also: --from DAY, --until DAY|none, --lease-days N (it stops N days from now unless renewed),
// --grace-days N, --devices A,B, --stations N, --features a,b, --games all|a,b, --number X,
// --register FILE (default: licences.jsonl beside the key), --out FILE, --qr FILE.svg
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DAY,
  FEATURES,
  KINDS,
  PREFIX,
  addToRegister,
  dayToSeconds,
  isMain,
  main,
  outsideRepo,
  readArgs,
  readDeviceCode,
  readPrivateKey,
  readRegister,
  registerOf,
  seal,
  showDay,
} from './lib.mjs';

const KNOWN =
  'key kind holder device devices until from lease-days grace-days stations features games number register out qr renew move'.split(
    ' ',
  );
/** How long a code that fits on a screen may be and still be read by a phone from a step away. */
export const MOST_QR_CHARS = 1200;

const GAMES_DIR = fileURLToPath(new URL('../../apps/web/src/games', import.meta.url));
const list = (text) =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function whole(text, name, least) {
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n < least)
    throw new Error(`--${name} must be a whole number from ${least} on.`);
  return n;
}

function features(text) {
  const wanted = list(text);
  const strange = wanted.find((f) => !FEATURES.names.includes(f));
  if (strange) throw new Error(`There is no feature "${strange}". ${FEATURES.names.join(', ')}`);
  return wanted;
}

function games(text) {
  if (text === 'all') return 'all';
  const known = existsSync(GAMES_DIR) ? readdirSync(GAMES_DIR) : null;
  const wanted = list(text);
  const strange = known && wanted.find((g) => !known.includes(g));
  if (strange) throw new Error(`There is no game "${strange}". ${known.join(', ')}`);
  return wanted;
}

function nextNumber(entries, now) {
  const year = new Date((now + 5.5 * 3600) * 1000).getUTCFullYear();
  const used = entries
    .map((e) => new RegExp(`^MP-${year}-(\\d+)$`).exec(e.licence?.licence ?? '')?.[1])
    .filter(Boolean)
    .map(Number);
  return `MP-${year}-${String(Math.max(0, ...used) + 1).padStart(4, '0')}`;
}

/** The newest licence with that number. */
function find(entries, number) {
  const entry = entries.filter((e) => e.licence?.licence === number).at(-1);
  if (!entry) throw new Error(`There is no licence ${number} in the register.`);
  if (entries.some((e) => e.withdrawn?.includes(number)))
    throw new Error(`Licence ${number} was taken back.`);
  return entry.licence;
}

/** The licence as it will be signed, from what was asked for and the register. Pure. */
export function makeLicence(args, entries, now) {
  if (args.renew && args.move) throw new Error('Either --renew or --move, not both.');
  const before = args.renew || args.move ? find(entries, args.renew ?? args.move) : null;
  const newDevice = args.device ?? args.devices;
  if (args.move && !newDevice) throw new Error('--move needs --device with the new code.');
  const kind = args.kind ?? before?.kind;
  if (!KINDS.includes(kind)) throw new Error(`--kind is one of ${KINDS.join(', ')}.`);
  const holder = args.holder ?? before?.holder;
  if (!holder || holder.length > 120) throw new Error('--holder is the name of the customer.');
  const devices = newDevice
    ? list(newDevice).map(readDeviceCode)
    : (before?.devices ?? (before ? [before.device] : []));
  if (!devices.length) throw new Error('--device is the code on the "Licence" page of the TV.');
  if (new Set(devices).size !== devices.length) throw new Error('A device code is there twice.');
  const stations = args.stations
    ? whole(args.stations, 'stations', 1)
    : Math.max(before?.stations ?? 1, devices.length);
  if (stations < devices.length)
    throw new Error(`${devices.length} devices do not fit into ${stations} stations.`);

  if (!args.until && !before) throw new Error('Say how long: --until 2028-01-01, or --until none.');
  if (args.renew && !args.until && !args['lease-days'])
    throw new Error('--renew needs a new --until or --lease-days.');
  const notBefore = args.from ? dayToSeconds(args.from, '--from') : (before?.notBefore ?? now);
  const until =
    args.until === undefined
      ? before.until
      : args.until === 'none'
        ? null
        : dayToSeconds(args.until, '--until');
  const leaseUntil =
    args['lease-days'] === undefined
      ? null
      : now + whole(args['lease-days'], 'lease-days', 1) * DAY;
  if (until !== null && (until <= now || until <= notBefore))
    throw new Error('--until is over already, or before --from.');
  if (before?.leaseUntil && leaseUntil === null)
    throw new Error('This one has a lease: say --lease-days again, such as --lease-days 30.');
  const graceDays = args['grace-days']
    ? whole(args['grace-days'], 'grace-days', 0)
    : (before?.offlineGraceDays ?? (kind === 'demo' || kind === 'event' ? 0 : 7));
  return {
    v: 1,
    licence: args.renew ?? args.number ?? nextNumber(entries, now),
    kind,
    holder,
    ...(devices.length === 1 ? { device: devices[0] } : { devices }),
    stations,
    features: args.features ? features(args.features) : (before?.features ?? FEATURES.kinds[kind]),
    games: args.games ? games(args.games) : (before?.games ?? 'all'),
    issuedAt: now,
    notBefore,
    until,
    leaseUntil,
    offlineGraceDays: graceDays,
    ...(args.move ? { replaces: args.move } : {}),
  };
}

export function describe(l) {
  const end = [l.until, l.leaseUntil].filter((t) => t !== null);
  return [
    `Licence  ${l.licence} (${l.kind}) for ${l.holder}`,
    `Device   ${(l.devices ?? [l.device]).join(', ')} (${l.stations} station${l.stations === 1 ? '' : 's'})`,
    `From     ${showDay(l.notBefore)}`,
    `Until    ${showDay(end.length ? Math.min(...end) : null)}${l.leaseUntil ? ' (lease: renew it before then)' : ''}, then ${l.offlineGraceDays} days of grace`,
    `Games    ${l.games === 'all' ? 'all' : l.games.join(', ')}`,
    `Allows   ${l.features.join(', ')}`,
    ...(l.replaces ? [`Instead  of ${l.replaces}`] : []),
  ].join('\n');
}

async function writeQr(text, file) {
  if (text.length > MOST_QR_CHARS) {
    console.error('Too long for a QR code: send the text instead.');
    return;
  }
  const { toString } = await import('qrcode'); // in the repository's own packages
  writeFileSync(
    outsideRepo(file, 'The QR code'),
    await toString(text, { type: 'svg', errorCorrectionLevel: 'L' }),
  );
  console.error(`QR code: ${path.resolve(file)}`);
}

if (isMain(import.meta.url))
  main(async () => {
    const args = readArgs(process.argv.slice(2), KNOWN);
    if (!args.key) throw new Error('--key is the path of the private key, outside the repository.');
    const key = readPrivateKey(args.key);
    const register = registerOf(args);
    const now = Math.floor(Date.now() / 1000);
    const licence = makeLicence(args, readRegister(register), now);
    const text = seal(PREFIX, licence, key);
    addToRegister(register, { at: now, licence, text });
    console.error(describe(licence));
    if (licence.replaces) {
      console.error(
        `\n${licence.replaces} still works on the old device until its own end.` +
          ' To stop it sooner: withdraw.mjs, and load that list on the old device.',
      );
    }
    if (args.out) writeFileSync(outsideRepo(args.out, 'The licence'), text + '\n');
    if (args.qr) await writeQr(text, args.qr);
    console.error('\nThe text for the customer, all of it:\n');
    console.log(text);
  });
