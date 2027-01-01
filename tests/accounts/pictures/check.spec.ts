import { expect, test } from '@playwright/test';
import { layoutFaults } from '../helpers/layout';

/** The check that looks at every picture, in the browser itself: does it see real faults, and only those? */
const page = (body: string) =>
  `<!doctype html><style>
    body { margin: 20px; width: 400px; font: 16px/1.5 sans-serif }
    .short { width: 60px; overflow: hidden; white-space: nowrap }
  </style>${body}`;
const inside = '<div><p>The first line inside</p><p>The second line inside</p></div>';
const next = '<p>What follows on the page</p><p>And one line more</p>';

test('a closed part of a page lies over nothing, an open one pushes the rest down', async ({
  page: at,
}) => {
  for (const open of ['', 'open']) {
    await at.setContent(page(`<details ${open}><summary>More</summary>${inside}</details>${next}`));
    expect(await layoutFaults(at, { fixed: false })).toEqual([]);
  }
});

test('words that do lie on other words are seen: on the page, on a heading, in an open part', async ({
  page: at,
}) => {
  // Each line is 24 high, and a paragraph keeps 16 free below it.
  for (const [body, fault] of [
    [
      '<p>One line</p><p style="margin-top: -40px">Another</p>',
      'text on text: p "One line" and p "Another"',
    ],
    [
      `<details><summary>More</summary>${inside}</details><p style="margin-top: -24px">Next</p>`,
      'text on text: summary "More" and p "Next"',
    ],
    [
      '<details open><summary>More</summary><p>Inside</p></details><p style="margin-top: -40px">Next</p>',
      'text on text: p "Inside" and p "Next"',
    ],
  ] as const) {
    await at.setContent(page(body));
    expect(await layoutFaults(at, { fixed: false })).toEqual([fault]);
  }
});

test('words that are cut off are seen', async ({ page: at }) => {
  await at.setContent(page('<p class="short">Far more than the room</p>'));
  expect(await layoutFaults(at, { fixed: false })).toEqual([
    expect.stringMatching(/^text wider than its box by \d+: p\.short/),
  ]);
});
