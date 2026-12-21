import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.Node = class {};
globalThis.document = { createElement: () => ({ setAttribute() {}, append() {} }), createTextNode: (t) => t };
const { el } = await import('../js/dom.js');
test('event-handler and style attributes are refused', () => {
  assert.throws(() => el('a', { onclick: 'x' }));
  assert.throws(() => el('a', { style: 'x' }));
  assert.doesNotThrow(() => el('a', { href: 'https://x', class: 'b' }, 'hi'));
});
