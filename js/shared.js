import { loadPackages, startCheckout } from './tebex.js?v=c1276f6440';

export const RANK_NAMES = Object.freeze({
  DECKHAND: 'Deckhand', NAVIGATOR: 'Navigator', CAPTAIN: 'Captain', ADMIRAL: 'Admiral', EMPEROR: 'Emperor',
});

export function money(p) {
  return (p.currency === 'USD' ? '$' : p.currency + ' ') + p.price.toFixed(2);
}

let packages;
/** What Tebex sells right now. Every part of a page shares the one request. */
export function livePackages() {
  return (packages ??= loadPackages(fetch.bind(window)));
}

export async function loadPerks() {
  const r = await fetch('data/perks.json', { credentials: 'omit' });
  if (!r.ok) throw new Error('perks');
  return r.json();
}

/** Disables the button while Tebex builds the basket, then leaves for checkout. Errors show as plain text. */
export async function goToCheckout(button, errorEl, name, packageId) {
  button.disabled = true;
  errorEl.textContent = '';
  try {
    location.assign(await startCheckout(fetch.bind(window), name, packageId));
  } catch (e) {
    errorEl.textContent = e instanceof Error ? e.message : 'Something went wrong. Try again.';
    button.disabled = false;
  }
}

export const STORE_DOWN = "The store can't reach Tebex right now. Try again in a minute.";
