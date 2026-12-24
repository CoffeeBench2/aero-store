// What is in the basket. No page and no network here, so all of it is tested (test/basket.test.js).
import { PACKAGES } from './config.js?v=2cc8cfd93a';
import { isValidName } from './validate.js?v=2cc8cfd93a';

export const MAX_BEANS = 5;      // of the same bean pack; everything else goes in once
export const EMPTY = Object.freeze({ name: '', items: Object.freeze([]) });

const kind = (id) => (Object.hasOwn(PACKAGES, id) ? PACKAGES[id].kind : null);
/** Monthly ranks and rank passes: one per basket, because each one depends on the rank the player has now. */
export const isRank = (id) => kind(id) === 'rank' || kind(id) === 'pass';
export const maxOf = (id) => (kind(id) === 'beans' ? MAX_BEANS : 1);
export const rankIn = (basket) => basket.items.find((i) => isRank(i.id));

/** The saved text -> a basket. Anything that isn't ours is dropped. */
export function parseBasket(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return EMPTY; }
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return EMPTY;
  const items = [];
  for (const i of raw.items) {
    if (!i || !Number.isInteger(i.id) || !Number.isInteger(i.qty) || i.qty < 1 || !kind(i.id)) continue;
    if (items.some((x) => x.id === i.id || (isRank(x.id) && isRank(i.id)))) continue;
    items.push({ id: i.id, qty: Math.min(i.qty, maxOf(i.id)) });
  }
  return { name: isValidName(raw.name) ? raw.name.trim() : '', items };
}

/** Puts one more in. A rank takes the place of the rank that was there and brings the name its questions were about. */
export function withAdded(basket, id, name = '') {
  if (!kind(id)) return basket;
  const typed = isValidName(name) ? name.trim() : '';
  if (isRank(id)) return { name: typed || basket.name, items: [...basket.items.filter((i) => !isRank(i.id)), { id, qty: 1 }] };
  const has = basket.items.find((i) => i.id === id);
  const items = has ? basket.items.map((i) => (i === has ? { id, qty: Math.min(i.qty + 1, maxOf(id)) } : i)) : [...basket.items, { id, qty: 1 }];
  return { name: rankIn(basket) ? basket.name : typed || basket.name, items };
}

/** 0 takes the item out. */
export function withQty(basket, id, qty) {
  return { ...basket, items: basket.items.flatMap((i) => (i.id !== id ? [i] : qty > 0 ? [{ id, qty: Math.min(qty, maxOf(id)) }] : [])) };
}

/** The basket with today's Tebex names and prices. `gone` = no longer on sale. */
export function priced(basket, packages) {
  const lines = [], gone = [];
  for (const i of basket.items) {
    const p = packages.find((x) => x.id === i.id);
    if (p) lines.push({ ...i, pack: p, title: p.name.replace(/^[^\p{L}\p{N}]+/u, ''), sum: p.price * i.qty }); else gone.push(i.id);
  }
  return { lines, gone, count: lines.reduce((n, l) => n + l.qty, 0), total: Math.round(lines.reduce((n, l) => n + l.sum, 0) * 100) / 100 };
}
