import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onShow, PACKS } from '../js/packs.js';

const winter = { id: 11, kind: 'pack', pack: 'winter', price: 7.99, currency: 'USD' };

test('a pack shows only while Tebex lists it', () => {
  assert.deepEqual(onShow([], false), []);
  assert.deepEqual(onShow([{ id: 1, kind: 'beans', beans: 100 }], false), []);
  const list = onShow([winter], false);
  assert.deepEqual(list.map((p) => [p.key, p.live.id]), [['winter', 11]]);
});

test('preview shows every pack but gives the missing ones nothing to buy', () => {
  const list = onShow([winter], true);
  assert.deepEqual(list.map((p) => p.key), Object.keys(PACKS));
  assert.equal(list.find((p) => p.key === 'starter').live, null);
});
