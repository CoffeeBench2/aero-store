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
