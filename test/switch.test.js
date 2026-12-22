import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../js/switch.js';

test('states', () => {
  assert.deepEqual(decide(null, 'CAPTAIN'), { state: 'new', needsCancel: false });
  assert.deepEqual(decide('CAPTAIN', 'CAPTAIN'), { state: 'same', needsCancel: false });
  assert.deepEqual(decide('ADMIRAL', 'EMPEROR'), { state: 'upgrade', needsCancel: true });
  assert.deepEqual(decide('ADMIRAL', 'DECKHAND'), { state: 'downgrade', needsCancel: true });
});

test('unknown lookup but player says they have a rank -> still asks to cancel', () => {
  assert.deepEqual(decide('UNKNOWN_HAS_RANK', 'EMPEROR'), { state: 'switch', needsCancel: true });
});

test('bad target throws', () => {
  assert.throws(() => decide(null, 'GOD'));
});

test('a 90-day pass on the same rank adds days, everything else stays the same', () => {
  assert.deepEqual(decide('CAPTAIN', 'CAPTAIN', true), { state: 'extend', needsCancel: true });
  assert.deepEqual(decide(null, 'CAPTAIN', true), { state: 'new', needsCancel: false });
  for (const [a, b] of [['NAVIGATOR', 'CAPTAIN'], ['ADMIRAL', 'NAVIGATOR'], ['UNKNOWN_HAS_RANK', 'CAPTAIN']]) {
    assert.deepEqual(decide(a, b, true), decide(a, b));
  }
});
