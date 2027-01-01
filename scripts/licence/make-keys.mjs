#!/usr/bin/env node
// Makes the key pair that signs licences. Once, on the owner's own computer.
//
//   node scripts/licence/make-keys.mjs --out /path/outside/the/repository/licence-key.pem
//
// With MOTIONPLAY_LICENCE_PASSPHRASE in the environment the file is locked with that passphrase.
// Prints the public half, which goes into the app's build (licenceKeys). Explained in
// docs/commercial-edition/LICENSING_GUIDE.md.
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { isMain, keyId, main, outsideRepo, publicText, readArgs } from './lib.mjs';

export function makeKeys(out, passphrase) {
  const place = outsideRepo(out, 'The private key');
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pem = privateKey.export({
    type: 'pkcs8',
    format: 'pem',
    ...(passphrase ? { cipher: 'aes-256-cbc', passphrase } : {}),
  });
  // wx: never over a key that is there, which would be lost for good.
  writeFileSync(place, pem, { flag: 'wx', mode: 0o600 });
  const text = publicText(createPublicKey(privateKey));
  return { place, text, id: keyId(Buffer.from(text, 'base64')) };
}

if (isMain(import.meta.url))
  main(() => {
    const { out } = readArgs(process.argv.slice(2), ['out']);
    if (!out) throw new Error('Say where: --out /path/outside/the/repository/licence-key.pem');
    const passphrase = process.env.MOTIONPLAY_LICENCE_PASSPHRASE;
    let made;
    try {
      made = makeKeys(out, passphrase);
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      throw new Error(`There is a file at ${out} already. A key is never written over.`, {
        cause: e,
      });
    }
    console.log(`Private key: ${made.place}${passphrase ? ' (locked with your passphrase)' : ''}`);
    console.log('  Nobody else may see this file. Keep two copies on USB sticks in two places.');
    console.log(`Key id:      ${made.id}`);
    console.log('Public key, for the build (not a secret):');
    console.log(made.text);
  });
