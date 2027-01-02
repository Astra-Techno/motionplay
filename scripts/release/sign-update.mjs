#!/usr/bin/env node
// Writes and signs the update news of the sold app: update.json and update.json.sig, which the app
// checks before it offers an update (android/.../UpdateNews.java). Plain Node, no dependencies.
//
//   node scripts/release/sign-update.mjs --apk motionplay-commercial.apk --app <app id> \
//     --channel beta|stable --version-code 525600 --build 1798800000 --url https://github.com/... \
//     [--min-build 0] [--days 90] [--notes "What is new"] [--out .] [--key private-key.pem]
//
// The key (ECDSA P-256, PEM) comes from --key or, in a workflow, from the environment variable
// MOTIONPLAY_UPDATE_KEY. It is never printed. How to make it: docs/commercial-edition/
// DEPLOYMENT_GUIDE.md.
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHANNELS = ['beta', 'stable'];

/** The exact bytes that are signed, and that the app gets. */
export function updateNews(apk, options) {
  const { app, channel, versionCode, build, url, minBuild = 0, days = 90, notes = '' } = options;
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(app ?? ''))
    throw new Error('--app is no app id');
  if (app.endsWith('.debug')) throw new Error('--app is a test app: it gets no signed updates');
  if (!CHANNELS.includes(channel)) throw new Error('--channel is beta or stable');
  for (const [name, n] of Object.entries({ versionCode, build, days }))
    if (!Number.isSafeInteger(n) || n <= 0)
      throw new Error(`${name} must be a whole number above 0`);
  if (!Number.isSafeInteger(minBuild) || minBuild < 0)
    throw new Error('minBuild must be 0 or more');
  if (!url?.startsWith('https://')) throw new Error('--url must start with https://');
  if (notes.length > 1000) throw new Error('--notes is too long');
  const news = {
    schema: 1,
    app,
    channel,
    versionCode,
    build,
    minBuild,
    size: apk.length,
    sha256: createHash('sha256').update(apk).digest('hex'),
    url,
    issuedAt: now,
    expiresAt: now + days * 86_400,
    notes,
  };
  return Buffer.from(JSON.stringify(news, null, 2) + '\n');
}

/** ECDSA P-256 with SHA-256, DER: what Java's SHA256withECDSA reads. */
export function signNews(bytes, privateKeyPem) {
  const key = createPrivateKey(privateKeyPem);
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
    throw new Error('the key must be an ECDSA P-256 key');
  const signature = sign('sha256', bytes, key);
  if (!verify('sha256', bytes, createPublicKey(key), signature)) throw new Error('signing failed');
  return signature;
}

function main() {
  const args = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--') || argv[i + 1] === undefined)
      throw new Error(`what is ${argv[i]}?`);
    args[argv[i].slice(2)] = argv[i + 1];
  }
  const pem = args.key ? readFileSync(args.key, 'utf8') : process.env.MOTIONPLAY_UPDATE_KEY;
  if (!pem) throw new Error('no key: give --key or MOTIONPLAY_UPDATE_KEY');
  const bytes = updateNews(readFileSync(args.apk), {
    app: args.app,
    channel: args.channel,
    versionCode: Number(args['version-code']),
    build: Number(args.build),
    url: args.url,
    minBuild: Number(args['min-build'] ?? 0),
    days: Number(args.days ?? 90),
    notes: args.notes ?? '',
  });
  const out = args.out ?? '.';
  writeFileSync(path.join(out, 'update.json'), bytes);
  writeFileSync(path.join(out, 'update.json.sig'), signNews(bytes, pem));
  console.log(bytes.toString());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(`sign-update: ${err.message}`);
    process.exit(1);
  }
}
