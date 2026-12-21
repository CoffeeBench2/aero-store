import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveModel, resolveTexture, defaultUv, faceFrame, elementMatrix, displayMatrix, mul, normaliseId } from '../js/mcmodel.js';

const apply = (m, [x, y, z]) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

test('default uvs follow the game', () => {
  const from = [2, 3, 4], to = [10, 12, 14];
  assert.deepEqual(defaultUv('south', from, to), [2, 4, 10, 13]);
  assert.deepEqual(defaultUv('north', from, to), [6, 4, 14, 13]);
  assert.deepEqual(defaultUv('east', from, to), [2, 4, 12, 13]);
  assert.deepEqual(defaultUv('west', from, to), [4, 4, 14, 13]);
  assert.deepEqual(defaultUv('up', from, to), [2, 4, 10, 14]);
  assert.deepEqual(defaultUv('down', from, to), [2, 2, 10, 12]);
});

test('face frames: texture corner + directions land on the box surface', () => {
  const f = faceFrame('south', [0, 0, 0], [16, 16, 16]);
  assert.deepEqual(f.corner, [0, 16, 16]);
  assert.deepEqual([f.w, f.h], [16, 16]);
  const up = faceFrame('up', [0, 0, 0], [16, 8, 16]);
  assert.deepEqual(up.corner, [0, 8, 0]);
});

test('texture variables resolve through #refs; loops and gaps give null (missing texture)', () => {
  const t = { all: 'aero:block/brass', side: '#all', top: '#side', loop: '#loop', gap: '#nope' };
  assert.equal(resolveTexture('#top', t), 'aero:block/brass');
  assert.equal(resolveTexture('#loop', t), null);
  assert.equal(resolveTexture('#gap', t), null);
});

test('parents: textures merge, nearest elements win, display merges per context', async () => {
  const files = {
    'aero:block/base': { parent: 'block/block', textures: { a: 'aero:block/x', b: 'aero:block/y' }, elements: [{ from: [0, 0, 0], to: [1, 1, 1], faces: {} }] },
    'aero:block/child': { parent: 'aero:block/base', textures: { b: 'aero:block/z' }, display: { ground: { scale: [1, 1, 1] } } },
  };
  const m = await resolveModel('aero:block/child', async (id) => files[id]);
  assert.deepEqual(m.textures, { a: 'aero:block/x', b: 'aero:block/z' });
  assert.equal(m.elements.length, 1);
  assert.deepEqual(m.display.gui.rotation, [30, 225, 0]);
  assert.ok(m.display.ground);
});

test('parent loops and bad ids are refused', async () => {
  await assert.rejects(resolveModel('aero:block/a', async () => ({ parent: 'aero:block/a' })), /too deep/);
  assert.throws(() => normaliseId('../x'), /bad model id/);
  assert.equal(normaliseId('block/block'), 'minecraft:block/block');
});

test('element rotation turns about its origin; rescale stretches the other axes', () => {
  const m = elementMatrix({ origin: [8, 8, 8], axis: 'y', angle: 90 });
  assert.ok(close(apply(m, [16, 8, 8]), [8, 8, 0]));          // east edge -> north edge (right-handed about +y)
  const r = elementMatrix({ origin: [8, 8, 8], axis: 'y', angle: 45, rescale: true });
  const p = apply(r, [16, 8, 8]);
  assert.ok(Math.abs(Math.hypot(p[0] - 8, p[2] - 8) - 8 * Math.SQRT2) < 1e-9);
});

test('display: translation, XYZ rotation, scale', () => {
  const m = displayMatrix({ translation: [1, 2, 3], rotation: [0, 90, 0], scale: [2, 2, 2] });
  assert.ok(close(apply(m, [1, 0, 0]), [1, 2, 1]));
  assert.ok(close(mul(displayMatrix(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), displayMatrix()));
});
