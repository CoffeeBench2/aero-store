import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPackages, startCheckout } from '../js/tebex.js';

const json = (status, body) => async () => ({ ok: status < 300, status, json: async () => body });

test('loadPackages keeps only allowlisted ids and numeric prices', async () => {
  const body = { data: [{ packages: [
    { id: 7828595, name: 'Emperor', total_price: 28.98, currency: 'USD' },
    { id: 1, name: 'Evil', total_price: 0.01, currency: 'USD' },
    { id: 7769915, name: '100', total_price: 'NaN', currency: 'USD' }] }] };
  const out = await loadPackages(json(200, body));
  assert.deepEqual(out, [{ id: 7828595, name: 'Emperor', price: 28.98, currency: 'USD', kind: 'rank', rank: 'EMPEROR' }]);
});

test('startCheckout validates name, posts JSON body, returns safe url', async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push([url, init && JSON.parse(init.body)]);
    if (url.endsWith('/baskets')) return { ok: true, status: 200, json: async () => ({ data: { ident: 'abc123' } }) };
    return { ok: true, status: 200, json: async () => ({ data: { packages: [{ id: 7828595, in_basket: { quantity: 1 } }], links: { checkout: 'https://checkout.tebex.io/checkout/abc123' } } }) };
  };
  const url = await startCheckout(fetchFn, 'OREANT', 7828595);
  assert.equal(url, 'https://checkout.tebex.io/checkout/abc123');
  assert.equal(calls[0][1].username, 'OREANT');
  assert.ok(!calls[0][0].includes('OREANT'), 'name never in a URL');
  assert.deepEqual(calls[1][1], { package_id: 7828595, quantity: 1 });
});

test('startCheckout refuses bad name, unknown package, evil redirect, bad ident', async () => {
  await assert.rejects(startCheckout(json(200, {}), 'bad name', 7828595), /name/);
  await assert.rejects(startCheckout(json(200, {}), 'OREANT', 1), /package/);
  const evil = async (url) => url.endsWith('/baskets')
    ? { ok: true, status: 200, json: async () => ({ data: { ident: 'abc' } }) }
    : { ok: true, status: 200, json: async () => ({ data: { packages: [{ id: 7828595, in_basket: { quantity: 1 } }], links: { checkout: 'https://evil.com/' } } }) };
  await assert.rejects(startCheckout(evil, 'OREANT', 7828595), /checkout/);
  const badIdent = async () => ({ ok: true, status: 200, json: async () => ({ data: { ident: '../x' } }) });
  await assert.rejects(startCheckout(badIdent, 'OREANT', 7828595), /basket/);
});

test('Tebex error text is surfaced but never as HTML', async () => {
  const f = async (url) => url.endsWith('/baskets')
    ? { ok: true, status: 200, json: async () => ({ data: { ident: 'abc' } }) }
    : { ok: false, status: 400, json: async () => ({ detail: "The product isn't purchasable" }) };
  await assert.rejects(startCheckout(f, 'OREANT', 7828595), /isn't purchasable/);
});

test('non-premium name gets a plain explanation', async () => {
  const f = async () => ({ ok: false, status: 404, json: async () => ({ detail: 'Invalid Username provided' }) });
  await assert.rejects(startCheckout(f, 'NoSuchUser1', 7828595), /no premium Minecraft account called NoSuchUser1/);
});

/** A pretend Tebex that keeps a basket like the real one. refuse: an id it won't sell. */
function shop({ refuse, lose } = {}) {
  const packages = [], calls = [];
  const f = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push([url, body]);
    if (url.endsWith('/baskets')) return { ok: true, status: 200, json: async () => ({ data: { ident: 'abc' } }) };
    if (body.package_id === refuse) return { ok: false, status: 400, json: async () => ({ detail: "The product isn't purchasable" }) };
    if (body.package_id !== lose) packages.push({ id: body.package_id, in_basket: { quantity: body.quantity } });
    return { ok: true, status: 200, json: async () => ({ data: { packages: [...packages], links: { checkout: 'https://pay.tebex.io/abc' } } }) };
  };
  return { f, calls };
}
const three = [{ id: 7769907, qty: 1 }, { id: 7769915, qty: 3 }, { id: 7896960, qty: 1 }];

test('a basket goes to one Tebex basket with every item and its quantity', async () => {
  const { f, calls } = shop();
  assert.equal(await startCheckout(f, 'OREANT', three, 'https://x.test/?paid=1'), 'https://pay.tebex.io/abc');
  assert.equal(calls.filter(([u]) => u.endsWith('/baskets')).length, 1);
  assert.equal(calls[0][1].complete_url, 'https://x.test/?paid=1');
  assert.deepEqual(calls.slice(1).map(([, b]) => [b.package_id, b.quantity]), [[7769907, 1], [7769915, 3], [7896960, 1]]);
});

test('a refused item is named and nobody is sent to pay', async () => {
  await assert.rejects(startCheckout(shop({ refuse: 7896960 }).f, 'OREANT', three), (e) => e.packageId === 7896960 && /purchasable/.test(e.message));
});

test('stops when Tebex has something else in the basket, or the basket is empty or unknown', async () => {
  await assert.rejects(startCheckout(shop({ lose: 7769915 }).f, 'OREANT', three), /doesn't match/);
  await assert.rejects(startCheckout(shop().f, 'OREANT', []), /package/);
  await assert.rejects(startCheckout(shop().f, 'OREANT', [{ id: 5, qty: 1 }]), /package/);
});
