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
    return { ok: true, status: 200, json: async () => ({ data: { links: { checkout: 'https://checkout.tebex.io/checkout/abc123' } } }) };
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
    : { ok: true, status: 200, json: async () => ({ data: { links: { checkout: 'https://evil.com/' } } }) };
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
