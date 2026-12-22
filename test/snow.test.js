import { test } from 'node:test';
import assert from 'node:assert/strict';
import { javaRandom, columnSeed, columns, offset, flakeSheet } from '../js/snow.js';

test('column randoms match Java', () => {
  // printed by java.util.Random with the game's seed for these blocks
  for (const [x, z, a, b, c, d] of [
    [100, 101, 0.5282892979940481, -0.06684924, 0.2981662925876004, -0.74559444],
    [95, 108, 0.431311253150633, 0.7677224, 0.4102185916840113, -0.07490316],
    [-7, 3, 0.5203805493447532, -1.1193293, 7.247568699960683e-4, 0.45220047]]) {
    const r = javaRandom(columnSeed(x, z));
    assert.equal(r.nextDouble(), a);
    assert.ok(Math.abs(r.nextGaussian() - b) < 1e-6);
    assert.equal(r.nextDouble(), c);
    assert.ok(Math.abs(r.nextGaussian() - d) < 1e-6);
  }
});

test('sheets slide one length down in 512 ticks, without a jump at the wrap', () => {
  const c = { u0: 0, uDrift: 0, v0: 0, vDrift: 0 };
  assert.equal(offset(c, 256)[1], -0.5);
  const gap = offset(c, 512)[1] - offset(c, 511.999)[1];
  assert.ok(Math.abs(gap - Math.round(gap)) < 1e-4);
});

test('sheets fade with distance like the game and face the player', () => {
  const all = columns(100.3, 100.2, 10);
  assert.ok(all.every((c) => c.alpha > 0.1 && c.alpha <= 0.8 && Math.abs(Math.hypot(c.hx, c.hz) - 0.5) < 1e-9));
  assert.ok(all.length > 180 && all.length < 231);
});

test('the flake sheet has the game\'s 129 white texels', () => {
  assert.equal(flakeSheet().filter((v) => v === 255).length, 20 + 11 * 4 + 7 * 5 + 6 * 5);
});
