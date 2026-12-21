import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidName, normaliseName, safeCheckoutUrl, parseRanks } from '../js/validate.js';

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

test('ranks.json: schema enforced, junk dropped', () => {
  const r = parseRanks({ v: 1, updated: '2026-12-21T00:00:00Z',
    players: { oreant: 'EMPEROR', bob: 'admiral', '<img>': 'CAPTAIN', eve: 'GOD', ann: 7 } });
  assert.deepEqual(r, new Map([['oreant', 'EMPEROR']]));
  assert.equal(parseRanks(null).size, 0);
  assert.equal(parseRanks({ v: 2, players: { a_b: 'CAPTAIN' } }).size, 0);
  assert.equal(parseRanks({ v: 1, players: [] }).size, 0);
  assert.equal(parseRanks({ v: 1, players: { ['__proto__']: 'CAPTAIN' } }).size, 0);
});
