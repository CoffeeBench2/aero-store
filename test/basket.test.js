import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, MAX_BEANS, parseBasket, withAdded, withQty, priced } from '../js/basket.js';

const DECKHAND = 7769907, CAPTAIN = 7769912, PASS = 7899215, B100 = 7769915, DOOM = 7896960;
const ids = (b) => b.items.map((i) => [i.id, i.qty]);

test('bean packs count up to the limit, DOOM goes in once', () => {
  let b = EMPTY;
  for (let i = 0; i < MAX_BEANS + 3; i++) b = withAdded(b, B100);
  b = withAdded(withAdded(b, DOOM), DOOM);
  assert.deepEqual(ids(b), [[B100, MAX_BEANS], [DOOM, 1]]);
  assert.deepEqual(ids(EMPTY), [], 'the empty basket is never changed');
});

test('only one rank, monthly or pass: the new one takes its place', () => {
  let b = withAdded(withAdded(EMPTY, DECKHAND, 'OREANT'), B100);
  b = withAdded(b, CAPTAIN, 'Notch');
  assert.deepEqual(ids(b), [[B100, 1], [CAPTAIN, 1]]);
  assert.equal(b.name, 'Notch');
  assert.deepEqual(ids(withAdded(b, PASS)), [[B100, 1], [PASS, 1]]);
});

test('a rank keeps the player it was picked for', () => {
  const b = withAdded(withAdded(EMPTY, DECKHAND, 'OREANT'), B100, 'Notch');
  assert.equal(b.name, 'OREANT');
  assert.equal(withAdded(withAdded(EMPTY, B100, 'OREANT'), DOOM, 'Notch').name, 'Notch');
  assert.equal(withAdded(withAdded(EMPTY, B100, 'OREANT'), DOOM, 'x').name, 'OREANT');
});

test('taking out and changing the number', () => {
  const b = withAdded(withAdded(EMPTY, B100), DOOM);
  assert.deepEqual(ids(withQty(b, B100, 0)), [[DOOM, 1]]);
  assert.deepEqual(ids(withQty(b, B100, 99)), [[B100, MAX_BEANS], [DOOM, 1]]);
  assert.deepEqual(ids(withQty(b, DOOM, 2)), [[B100, 1], [DOOM, 1]]);
});

test('a broken or edited saved basket never gets through', () => {
  for (const t of [null, '', 'x', '[]', '{}', '{"items":5}', 'null']) assert.deepEqual(parseBasket(t), EMPTY);
  const b = parseBasket(JSON.stringify({ name: '<b>', items: [{ id: 5, qty: 1 }, { id: B100, qty: 900 }, { id: B100, qty: 1 }, { id: DOOM, qty: -1 },
    { id: DECKHAND, qty: 7 }, { id: CAPTAIN, qty: 1 }, { id: 'toString', qty: 1 }, null] }));
  assert.deepEqual([b.name, ids(b)], ['', [[B100, MAX_BEANS], [DECKHAND, 1]]]);
  const good = withAdded(EMPTY, B100, 'OREANT');
  assert.deepEqual(parseBasket(JSON.stringify(good)), good);
});

test('prices and names come from Tebex; what is off sale is left out', () => {
  const b = withAdded(withAdded(withAdded(withAdded(EMPTY, B100), B100), B100), DOOM);
  const p = priced(b, [{ id: B100, name: '☕ 100 Coffee Beans', price: 0.99, currency: 'USD', kind: 'beans' }]);
  assert.deepEqual([p.count, p.total, p.lines[0].title, p.gone], [3, 2.97, '100 Coffee Beans', [DOOM]]);
});
