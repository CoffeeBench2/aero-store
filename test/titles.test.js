import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TITLES, frame, at, titleText, subscriberColours } from '../js/titles.js';

test('at() matches the server rounding', () => {
  assert.equal(at([0xff55ff, 0x9b4dff], 0), 0xff55ff);
  assert.equal(at([0xff55ff, 0x9b4dff], 1), 0x9b4dff);
  assert.equal(at([0x000000, 0xffffff], 0.5), 0x808080);   // Math.round(127.5) = 128 like Java's
});

test('Admiral slides a mirrored gradient over 3 s', () => {
  const a = frame(TITLES.ADMIRAL, 0);
  assert.equal(a.length, titleText(TITLES.ADMIRAL).length);
  assert.equal(a[0], 0xff55ff);                             // u = 0 -> first stop
  assert.deepEqual(frame(TITLES.ADMIRAL, 3000), a);         // one full cycle later: same frame
  assert.notDeepEqual(frame(TITLES.ADMIRAL, 750), a);
});

test('Emperor alternates white/red per letter and fades to the swap in half a cycle', () => {
  const e0 = frame(TITLES.EMPEROR, 0), e1 = frame(TITLES.EMPEROR, 1500);
  assert.deepEqual(e0.slice(0, 2), [0xffffff, 0xffffff]);   // symbol + space stay white
  assert.equal(e0[2], 0xffffff); assert.equal(e0[3], 0xff5555);
  assert.equal(frame(TITLES.EMPEROR, 750)[2], 0xffaaaa);    // halfway
  assert.equal(e1[2], 0xff5555); assert.equal(e1[3], 0xffffff);
});

test('lower ranks show their flat colour, Admiral/Emperor animate', () => {
  assert.ok(subscriberColours(TITLES.CAPTAIN, 999).every((c) => c === 0x55ffff));
  assert.deepEqual(subscriberColours(TITLES.ADMIRAL, 500), frame(TITLES.ADMIRAL, 500));
});
