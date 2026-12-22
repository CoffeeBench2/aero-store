import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidName, normaliseName, safeCheckoutUrl } from '../js/validate.js';

test('names: Java rules only', () => {
  for (const ok of ['abc', 'OREANT', 'Mr_Coffee_Bench1', 'a'.repeat(16)]) assert.equal(isValidName(ok), true, ok);
  for (const bad of ['', 'ab', 'a'.repeat(17), 'has space', 'x<script>', 'é_name', null, undefined, 42])
    assert.equal(isValidName(bad), false, String(bad));
  assert.equal(normaliseName('  OREANT '), 'oreant');
});

test('checkout url: https tebex hosts only', () => {
  assert.equal(safeCheckoutUrl('https://checkout.tebex.io/checkout/abc'), 'https://checkout.tebex.io/checkout/abc');
  assert.equal(safeCheckoutUrl('https://pay.tebex.io/x'), 'https://pay.tebex.io/x');
  for (const bad of ['http://checkout.tebex.io/x', 'https://tebex.io.evil.com/x', 'https://evil.com/?tebex.io',
    'javascript:alert(1)', 'https://eviltebex.io/x', '//checkout.tebex.io/x', '', null])
    assert.equal(safeCheckoutUrl(bad), null, String(bad));
});

import { parseSupporters } from '../js/validate.js';
test('supporters.json: names + png data faces only', () => {
  const face = 'data:image/png;base64,iVBORw0KGgo=';
  const r = parseSupporters({ v: 1, supporters: [
    { name: 'OREANT', face }, { name: 'bad name', face }, { name: 'Evil', face: 'https://evil.com/x.png' },
    { name: 'Svg', face: 'data:image/svg+xml;base64,PHN2Zz4=' }, { name: 'Big', face: face + 'A'.repeat(5000) }, null] });
  assert.deepEqual(r, [{ name: 'OREANT', face }]);
  assert.deepEqual(parseSupporters({ v: 2, supporters: [{ name: 'abc', face }] }), []);
  assert.deepEqual(parseSupporters(null), []);
});

import { parseBill } from '../js/validate.js';
test('server-bill.json is checked before drawing', () => {
  assert.deepEqual(parseBill({ month: '2026-12', current: '77.23', target: '100.00', currency: 'USD', percent: 77 }),
    { year: 2026, month: 12, current: 77.23, target: 100, currency: 'USD', percent: 77 });
  assert.equal(parseBill({ month: '2026-12', current: '150', target: '100', currency: 'USD' }).percent, 100);
  for (const bad of [null, {}, { month: '2026-13', current: '1', target: '2', currency: 'USD' },
    { month: '2026-12', current: '<b>', target: '2', currency: 'USD' }, { month: '2026-12', current: '1', target: '0', currency: 'USD' },
    { month: '2026-12', current: '1', target: '2', currency: 'EUR' }])
    assert.equal(parseBill(bad), null, JSON.stringify(bad));
});

test('DOOM countdown text', async () => {
  const { timeLeft } = await import('../js/limited.js');
  const end = Date.UTC(2027, 0, 31, 23, 59);
  assert.equal(timeLeft(end - 40 * 86400000 - 1000), '40 days left');
  assert.equal(timeLeft(end - 86400000 - 1), '1 day left');
  assert.equal(timeLeft(end - 5 * 3600000 - 1), '5 hours left');
  assert.equal(timeLeft(end + 1), 'ending now');
});

test('the month-end call shows only in the last ten days of the month being paid', async () => {
  const { daysLeft } = await import('../js/bill.js');
  const dec = { year: 2026, month: 12 };
  assert.equal(daysLeft(dec, Date.UTC(2026, 11, 21, 12)), 0);
  assert.equal(daysLeft(dec, Date.UTC(2026, 11, 22, 12)), 10);
  assert.equal(daysLeft(dec, Date.UTC(2026, 11, 31, 23)), 1);
  assert.equal(daysLeft(dec, Date.UTC(2027, 0, 1, 1)), 0);
  assert.equal(daysLeft({ year: 2027, month: 2 }, Date.UTC(2027, 1, 28, 1)), 1);
});
