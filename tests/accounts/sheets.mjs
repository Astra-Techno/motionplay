#!/usr/bin/env node
// After the pictures: the same ones on small sheets, reports/accounts/pictures-small/<walk>-<number>.jpg
//   node tests/accounts/sheets.mjs
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { OUT } from './addresses.ts';
import { SHEET_WIDTH, planSheets, sheetPage } from './helpers/sheets.ts';

const from = new URL('pictures/', OUT);
const to = new URL('pictures-small/', OUT);
if (!existsSync(from)) {
  console.log('No pictures were taken.');
  process.exit(0);
}
const pictures = readdirSync(from)
  .filter((f) => f.endsWith('.png'))
  .map((file) => {
    const at = new URL(file, from);
    // A PNG says its size in its first bytes.
    const head = readFileSync(at).subarray(0, 24);
    const taken = statSync(at).mtimeMs;
    return { file, width: head.readUInt32BE(16), height: head.readUInt32BE(20), taken };
  })
  .sort((a, b) => a.taken - b.taken);
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });

const sheets = planSheets(pictures);
const browser = await chromium.launch();
const html = new URL('sheet.html', to);
for (const sheet of sheets) {
  const page = await browser.newPage({ viewport: { width: SHEET_WIDTH, height: sheet.height } });
  writeFileSync(html, sheetPage(sheet, from.href));
  await page.goto(html.href); // waits for every picture
  const broken = await page.evaluate(
    () => [...document.images].filter((i) => !i.naturalWidth).length,
  );
  if (broken) throw new Error(`${broken} pictures of ${sheet.name} did not load`);
  await page.screenshot({
    path: fileURLToPath(new URL(sheet.name, to)),
    type: 'jpeg',
    quality: 70,
  });
  await page.close();
}
// The screens somebody wants to look at closely, each as a picture of its own.
const CLOSE =
  /^(app-(phone|tv1080)|website-(phone|desktop)|dashboard-(desktop|phone))-.*(home-guest|home-player|sign-in|google-pretended|email-wrong|otp|otp-wrong|players|player-edit|account|devices|privacy|usage.*|overview|customers|customer|games|game|figures|feedback.*|cohorts|app-settings|news)(-end)?\.png$/;
for (const p of pictures.filter((p) => CLOSE.test(p.file))) {
  const page = await browser.newPage({ viewport: { width: p.width, height: p.height } });
  writeFileSync(
    html,
    `<style>body{margin:0}img{display:block}</style><img src="${new URL(p.file, from).href}">`,
  );
  await page.goto(html.href);
  await page.screenshot({
    path: fileURLToPath(new URL(`one-${p.file.replace('.png', '.jpg')}`, to)),
    type: 'jpeg',
    quality: 75,
  });
  await page.close();
}
rmSync(html);
await browser.close();
console.log(`${pictures.length} pictures on ${sheets.length} sheets`);
