// What the licence tools share: the text form, keys, the device code and the owner's register.
// Plain Node, no dependencies. The format is in docs/commercial-edition/LICENSING_GUIDE.md; the app
// reads it in android/.../Licence.java, the page in packages/game-kit/src/venue/licenceCheck.ts.
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PREFIX = 'MPLIC1';
export const WITHDRAWN_PREFIX = 'MPWDN1';
export const KINDS = ['demo', 'studio', 'school', 'event', 'gaming_centre'];
export const DAY = 86_400;
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Which feature names there are, and which each kind of licence has unless told otherwise. */
export const FEATURES = JSON.parse(
  readFileSync(path.join(REPO, 'packages/game-kit/src/venue/licenceFeatures.json'), 'utf8'),
);

/** The real place of a file that may not exist yet. */
function realPlace(file) {
  let at = path.resolve(file);
  const rest = [];
  while (!existsSync(at)) {
    rest.unshift(path.basename(at));
    at = path.dirname(at);
  }
  return path.join(realpathSync(at), ...rest);
}

/** Keys and customers' names never go into a repository: this one is public. */
export function outsideRepo(file, what) {
  const real = realPlace(file);
  const inside = (dir) => real === dir || real.startsWith(dir + path.sep);
  let inGit = inside(realpathSync(REPO));
  for (let dir = path.dirname(real); !inGit; dir = path.dirname(dir)) {
    inGit = existsSync(path.join(dir, '.git'));
    if (dir === path.dirname(dir)) break;
  }
  if (inGit) throw new Error(`${what} must not be inside a Git repository: ${file}`);
  return real;
}

const spki = (key) =>
  (key.type === 'public' ? key : createPublicKey(key)).export({ type: 'spki', format: 'der' });
export const publicText = (key) => spki(key).toString('base64');
/** The first 8 letters of the SHA-256 of the public key. */
export const keyId = (publicBytes) =>
  createHash('sha256').update(publicBytes).digest('base64url').slice(0, 8);

export function readPrivateKey(file) {
  const place = outsideRepo(file, 'The private key');
  const passphrase = process.env.MOTIONPLAY_LICENCE_PASSPHRASE;
  let key;
  try {
    key = createPrivateKey({ key: readFileSync(place), ...(passphrase ? { passphrase } : {}) });
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error(`There is no key file at ${file}`, { cause: e });
    throw new Error(
      'The key file could not be read. If it has a passphrase, put it into MOTIONPLAY_LICENCE_PASSPHRASE.',
      { cause: e },
    );
  }
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
    throw new Error('The key must be an ECDSA P-256 key (made by make-keys.mjs).');
  return key;
}

/** prefix.keyId.json.signature, the last two in base64url. */
export function seal(prefix, payload, key) {
  const bytes = Buffer.from(JSON.stringify(payload));
  const signature = sign('sha256', bytes, key);
  return [
    prefix,
    keyId(spki(key)),
    bytes.toString('base64url'),
    signature.toString('base64url'),
  ].join('.');
}

/** {prefix, id, payload, signed}: signed is null without a key to check with. */
export function open(text, publicKeys = []) {
  const [prefix, id, json, signature, more] = text.replace(/\s/g, '').split('.');
  if (![PREFIX, WITHDRAWN_PREFIX].includes(prefix) || !signature || more !== undefined)
    throw new Error('This is no licence text.');
  const bytes = Buffer.from(json, 'base64url');
  const key = publicKeys.map((k) => Buffer.from(k, 'base64')).find((k) => keyId(k) === id);
  const signed = key
    ? verify(
        'sha256',
        bytes,
        createPublicKey({ key, format: 'der', type: 'spki' }),
        Buffer.from(signature, 'base64url'),
      )
    : null;
  return { prefix, id, payload: JSON.parse(bytes.toString()), signed };
}

// ---------------------------------------------------------------- the device code

const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function check(letters) {
  let sum = 0;
  for (let i = 0; i < 14; i++) sum += (i + 1) * LETTERS.indexOf(letters[i]);
  sum %= 1021;
  return LETTERS[sum >> 5] + LETTERS[sum & 31];
}
const grouped = (s) => s.match(/.{4}/g).join('-');

/** A device's code from its public key, as the device shows it. */
export function deviceCode(publicBytes) {
  const hash = createHash('sha256').update(publicBytes).digest();
  let bits = 0n;
  for (const b of hash.subarray(0, 10)) bits = (bits << 8n) | BigInt(b);
  let s = '';
  for (let i = 0; i < 14; i++) s += LETTERS[Number((bits >> BigInt(75 - 5 * i)) & 31n)];
  return grouped(s + check(s));
}

/** As it is written, from what somebody typed or read out; an error says what is wrong. */
export function readDeviceCode(typed) {
  const s = typed.toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== 16) throw new Error(`"${typed}" has ${s.length} letters, a device code has 16.`);
  const strange = [...s].find((c) => !LETTERS.includes(c));
  if (strange) throw new Error(`"${strange}" is in no device code (there is no 0, 1, I or O).`);
  if (check(s) !== s.slice(14)) throw new Error(`"${typed}" has a wrong letter: read it again.`);
  return grouped(s);
}

// ---------------------------------------------------------------- the register

/** Every licence ever made, one JSON line each. It has customers' names: outside every repository. */
export const registerOf = (args) =>
  outsideRepo(
    args.register ?? path.join(path.dirname(args.key ?? '.'), 'licences.jsonl'),
    'The register',
  );

export function readRegister(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l));
}

export const addToRegister = (file, entry) =>
  appendFileSync(file, JSON.stringify(entry) + '\n', { mode: 0o600 });

// ---------------------------------------------------------------- the command line

/** --name value pairs; a name that is not in `known` is a typing mistake. */
export function readArgs(argv, known) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i]?.replace(/^--/, '');
    if (!argv[i]?.startsWith('--') || !known.includes(name))
      throw new Error(`I do not know "${argv[i]}". Known: ${known.map((k) => `--${k}`).join(' ')}`);
    if (argv[i + 1] === undefined) throw new Error(`--${name} needs a value.`);
    args[name] = argv[i + 1];
  }
  return args;
}

/** Runs a command and says in one line what went wrong. */
export function main(run) {
  Promise.resolve()
    .then(run)
    .catch((e) => {
      console.error(`Not done: ${e.message}`);
      process.exitCode = 1;
    });
}

export const isMain = (url) =>
  process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(url);

/** "2027-04-01" is that day's start in India, where the studios are. */
export function dayToSeconds(day, name) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) throw new Error(`${name} must look like 2027-04-01.`);
  const ms = Date.parse(`${day}T00:00:00+05:30`);
  if (Number.isNaN(ms)) throw new Error(`There is no day ${day}.`);
  return ms / 1000;
}

export const showDay = (seconds) =>
  seconds === null || seconds === undefined
    ? 'no end'
    : new Date(seconds * 1000).toLocaleString('en-GB', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
