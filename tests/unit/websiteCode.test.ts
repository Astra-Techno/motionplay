import { create } from 'qrcode';
import { expect, test } from 'vitest';
import app from '../../website/contracts/app.json';
import { codeOf, rows, size } from '../../website/src/lib/appCode';

test('the drawn code is the one of the short address', () => {
  expect(codeOf).toBe(`https://${app.short}`);
  const { modules } = create(codeOf, { errorCorrectionLevel: 'M' });
  expect(size).toBe(modules.size);
  const bits = rows.flatMap((r) => [...Number.parseInt(r, 16).toString(2).padStart(size, '0')]);
  expect(bits.map(Number)).toEqual([...modules.data].map(Number));
});
