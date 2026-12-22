import test from 'node:test';
import assert from 'node:assert/strict';
import { letters } from '../js/doom-logo.js';

test('letters are the runs of inked columns', () => {
  const row = [0, 255, 255, 0, 0, 90, 10, 255];
  const px = new Uint8ClampedArray(row.length * 2 * 4);
  row.forEach((a, x) => { px[(row.length + x) * 4 + 3] = a; });      // ink only in the second row
  assert.deepEqual(letters(px, row.length, 2), [[1, 3], [5, 6], [7, 8]]);
});
