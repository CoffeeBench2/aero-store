import { HEADLESS, TOKEN, SITE_URL, PACKAGES } from './config.js?v=626f256364';
import { isValidName, safeCheckoutUrl } from './validate.js?v=626f256364';

const IDENT_RE = /^[A-Za-z0-9-]{1,64}$/;

async function call(fetchFn, url, body) {
  const init = body === undefined ? { method: 'GET', credentials: 'omit' }
    : { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetchFn(url, init);
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    const msg = data && typeof data.detail === 'string' ? data.detail.slice(0, 200) : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

/** Live prices for our allowlisted packages only. */
export async function loadPackages(fetchFn = fetch) {
  const data = await call(fetchFn, `${HEADLESS}/accounts/${TOKEN}/categories?includePackages=1`);
  const out = [];
  for (const cat of (data && Array.isArray(data.data) ? data.data : [])) {
    for (const p of (Array.isArray(cat.packages) ? cat.packages : [])) {
      const meta = PACKAGES[p.id];
      const price = Number(p.total_price);
      if (!meta || !Number.isFinite(price) || price <= 0 || typeof p.currency !== 'string') continue;
      out.push({ id: p.id, name: String(p.name), price, currency: p.currency, ...meta });
    }
  }
  return out;
}

/**
 * Creates a Tebex basket for this player, puts the items in, returns the Tebex checkout URL (allowlisted).
 * what: one package id, or [{id, qty}]. An item Tebex refuses throws an error with its packageId.
 */
export async function startCheckout(fetchFn, name, what, completeUrl = SITE_URL) {
  const items = Array.isArray(what) ? what : [{ id: what, qty: 1 }];
  if (!isValidName(name)) throw new Error('Enter your Minecraft name (3-16 letters, numbers or _).');
  if (!items.length || items.some((i) => !Object.hasOwn(PACKAGES, i.id) || !(i.qty >= 1))) throw new Error('Unknown package.');
  let basket;
  try {
    basket = await call(fetchFn, `${HEADLESS}/accounts/${TOKEN}/baskets`,
      { complete_url: completeUrl, cancel_url: SITE_URL, complete_auto_redirect: true, username: name.trim() });
  } catch (e) {
    if (/invalid username/i.test(e.message)) {
      throw new Error(`There's no premium Minecraft account called ${name.trim()}. Check the spelling. Offline accounts can't buy here.`);
    }
    throw e;
  }
  const ident = basket && basket.data && basket.data.ident;
  if (typeof ident !== 'string' || !IDENT_RE.test(ident)) throw new Error('Tebex did not create a basket.');
  let added;
  for (const i of items) {      // one after the other: they all change the same basket
    try {
      added = await call(fetchFn, `${HEADLESS}/baskets/${ident}/packages`, { package_id: i.id, quantity: i.qty });
    } catch (e) {
      throw Object.assign(e, { packageId: i.id });
    }
  }
  // never send a player to pay for something else than the page showed
  const got = added && added.data && Array.isArray(added.data.packages) ? added.data.packages : [];
  if (got.length !== items.length || !items.every((i) => got.some((p) => p.id === i.id && p.in_basket && p.in_basket.quantity === i.qty))) {
    throw new Error("Tebex's basket doesn't match yours, so we stopped. Try again.");
  }
  const url = safeCheckoutUrl(added && added.data && added.data.links && added.data.links.checkout);
  if (!url) throw new Error('Tebex sent an unexpected checkout link, so we stopped.');
  return url;
}
