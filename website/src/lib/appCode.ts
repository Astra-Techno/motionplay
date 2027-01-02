/**
 * The QR code of https://movenwow.com/app, drawn once with the library the app uses for its own codes, so that no page
 * has to load that library. One row is one hexadecimal number. tests/unit/websiteCode.test.ts compares the two.
 */
export const codeOf = 'https://movenwow.com/app';
export const size = 25;
export const rows = [
  '1fddf7f',
  '1044441',
  '174a45d',
  '175dd5d',
  '175965d',
  '1051141',
  '1fd557f',
  '001d400',
  '11751f9',
  '15a371a',
  '1ec966c',
  '1d15476',
  '0ef66ef',
  '1729792',
  '0153e3c',
  '060e4f6',
  '19e11fc',
  '0018f10',
  '1fd4150',
  '104951e',
  '17571fc',
  '174d9e7',
  '17420ca',
  '104e23e',
  '1fd82c7',
] as const;
/** Every dark field as a small square of an SVG path. */
export const codePath = rows
  .flatMap((row, y) =>
    [...Number.parseInt(row, 16).toString(2).padStart(size, '0')].map((on, x) =>
      on === '1' ? `M${x} ${y}h1v1h-1z` : '',
    ),
  )
  .join('');
