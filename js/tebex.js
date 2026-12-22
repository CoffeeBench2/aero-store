import { HEADLESS, TOKEN, SITE_URL, PACKAGES } from './config.js?v=9981b2bd53';
import { isValidName, safeCheckoutUrl } from './validate.js?v=9981b2bd53';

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

/** Creates a basket for this player, adds one package, returns the Tebex checkout URL (allowlisted). */
export async function startCheckout(fetchFn, name, packageId) {
  if (!isValidName(name)) throw new Error('Enter your Minecraft name (3-16 letters, numbers or _).');
  if (!Object.hasOwn(PACKAGES, packageId)) throw new Error('Unknown package.');
  let basket;
  try {
    basket = await call(fetchFn, `${HEADLESS}/accounts/${TOKEN}/baskets`,
      { complete_url: SITE_URL, cancel_url: SITE_URL, complete_auto_redirect: true, username: name.trim() });
  } catch (e) {
    if (/invalid username/i.test(e.message)) {
      throw new Error(`There's no premium Minecraft account called ${name.trim()}. Check the spelling. Offline accounts can't buy here.`);
    }
    throw e;
  }
  const ident = basket && basket.data && basket.data.ident;
  if (typeof ident !== 'string' || !IDENT_RE.test(ident)) throw new Error('Tebex did not create a basket.');
  const added = await call(fetchFn, `${HEADLESS}/baskets/${ident}/packages`, { package_id: packageId, quantity: 1 });
  const url = safeCheckoutUrl(added && added.data && added.data.links && added.data.links.checkout);
  if (!url) throw new Error('Tebex sent an unexpected checkout link, so we stopped.');
  return url;
}
