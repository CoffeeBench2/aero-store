// The basket window, its buttons, and "Add to basket". The basket lives in this browser until the player pays on Tebex.
import { el } from './dom.js?v=48529fb625';
import { isValidName } from './validate.js?v=48529fb625';
import { SITE_URL } from './config.js?v=48529fb625';
import { startCheckout } from './tebex.js?v=48529fb625';
import { money, livePackages, STORE_DOWN } from './shared.js?v=48529fb625';
import { EMPTY, parseBasket, withAdded, withQty, priced, rankIn, maxOf } from './basket.js?v=48529fb625';

const KEY = 'aero-store-basket';
const PAID = 'paid';                 // Tebex sends the player back to ./?paid=1 after a basket payment
let basket = EMPTY;
let packages = null;                 // null until Tebex answers
let ui = null;

const usd = (n) => money({ currency: packages?.[0]?.currency || 'USD', price: n });
const load = () => { try { basket = parseBasket(localStorage.getItem(KEY)); } catch { /* storage blocked: this page only */ } };
function save(next) {
  basket = next;
  try { localStorage.setItem(KEY, JSON.stringify(basket)); } catch { /* storage blocked: this page only */ }
  draw();
}

function line(l) {
  const out = el('button', { type: 'button', class: 'plain small', 'aria-label': `Take out ${l.title}` }, 'Take out');
  out.addEventListener('click', () => { save(withQty(basket, l.id, 0)); ui.title.focus(); });
  const step = (by, sign, word) => {
    const b = el('button', { type: 'button', class: 'plain small', 'aria-label': `${word} ${l.title}`, 'data-step': `${l.id}${sign}`, disabled: by < 0 ? l.qty === 1 : l.qty === maxOf(l.id) }, sign);
    b.addEventListener('click', () => {
      save(withQty(basket, l.id, l.qty + by));
      const again = ui.lines.querySelector(`[data-step="${l.id}${sign}"]`);
      (again && !again.disabled ? again : ui.title).focus();
    });
    return b;
  };
  return el('li', {},
    el('div', { class: 'what' }, el('strong', {}, l.title), l.pack.kind === 'rank' ? el('span', { class: 'note' }, 'every month until you cancel') : ''),
    maxOf(l.id) > 1 ? el('div', { class: 'qty' }, step(-1, '−', 'One less'), el('span', { 'aria-label': `${l.qty} in the basket` }, String(l.qty)), step(1, '+', 'One more')) : '',
    el('span', { class: 'sum' }, usd(l.sum)), out);
}

function draw() {
  if (!ui) return;
  const p = priced(basket, packages || []), n = packages ? p.count : basket.items.reduce((a, i) => a + i.qty, 0);
  for (const b of [ui.top, ui.pill]) b.replaceChildren('Basket', n ? el('span', { class: 'count' }, String(n)) : '');
  if (packages && n) ui.pill.append(usd(p.total));
  ui.pill.hidden = !n;
  ui.lines.replaceChildren(...p.lines.map(line));
  ui.empty.hidden = n > 0;
  ui.empty.textContent = basket.items.length && packages ? "What you picked isn't on sale any more." : 'Nothing in here yet. Pick something and press "Add to basket".';
  ui.pay.hidden = ui.sums.hidden = ui.who.hidden = !p.lines.length;
  const monthly = p.lines.find((l) => l.pack.kind === 'rank');
  ui.sums.replaceChildren(el('p', { class: 'total' }, 'To pay now ', el('strong', {}, usd(p.total)), ' ', el('small', {}, 'plus tax where it applies')),
    monthly ? el('p', { class: 'note' }, `After that only the rank renews: ${usd(monthly.sum)} a month until you cancel it on Tebex.`) : '');
  ui.pay.textContent = `Pay ${usd(p.total)} on Tebex`;
  const locked = Boolean(rankIn(basket) && basket.name);
  if (document.activeElement !== ui.name) ui.name.value = basket.name;
  ui.name.readOnly = locked;
  ui.nameNote.textContent = locked ? `Everything goes to ${basket.name}. To buy for someone else, take the rank out first: it was picked for this player.`
    : 'Everything in the basket goes to this player. Premium Minecraft accounts only.';
}

async function pay() {
  const name = ui.name.value;
  ui.error.textContent = '';
  if (!isValidName(name)) {
    ui.error.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
    ui.name.focus();
    return;
  }
  ui.pay.disabled = true;
  const { lines } = priced(basket, packages);
  try {
    location.assign(await startCheckout(fetch.bind(window), name, lines.map(({ id, qty }) => ({ id, qty })), `${SITE_URL}?${PAID}=1`));
  } catch (e) {
    const l = lines.find((x) => x.id === e?.packageId);
    ui.error.textContent = l ? `Tebex won't sell ${l.title} to ${name.trim()} right now (${e.message}). Some items are one per player. Take it out and try again.`
      : e instanceof Error ? e.message : 'Something went wrong. Try again.';
    ui.pay.disabled = false;
  }
}

function open() {
  ui.error.textContent = '';
  draw();
  ui.box.showModal();
}

function build() {
  const input = el('input', { type: 'text', id: 'basket-name', autocomplete: 'username', spellcheck: 'false', autocapitalize: 'none', autocorrect: 'off', enterkeyhint: 'done', maxlength: '16' });
  const close = el('button', { type: 'button', class: 'plain' }, 'Keep looking');
  ui = {
    top: el('button', { type: 'button', class: 'basket-top', 'aria-haspopup': 'dialog' }),
    pill: el('button', { type: 'button', class: 'basket-pill', 'aria-haspopup': 'dialog', hidden: true }),
    title: el('h2', { id: 'basket-h', tabindex: '-1' }, 'Your basket'),
    lines: el('ul', { class: 'basket-lines' }), empty: el('p', {}), sums: el('div'),
    name: input, nameNote: el('p', { class: 'note' }), error: el('p', { class: 'error', role: 'alert' }),
    pay: el('button', { type: 'button', class: 'pay' }),
  };
  ui.who = el('div', { class: 'basket-who' }, el('label', { for: 'basket-name' }, 'Minecraft name'), input, ui.nameNote);
  ui.box = el('dialog', { class: 'policy basket', 'aria-labelledby': 'basket-h' }, ui.title, ui.empty, ui.lines, ui.sums, ui.who, ui.error,
    el('div', { class: 'policy-actions' }, close, ui.pay));
  close.addEventListener('click', () => ui.box.close());
  ui.pay.addEventListener('click', pay);
  input.addEventListener('input', () => { if (isValidName(input.value) || !input.value) save({ ...basket, name: input.value.trim() }); });
  for (const b of [ui.top, ui.pill]) b.addEventListener('click', open);
  document.querySelector('header.top')?.append(ui.top);
  document.body.append(ui.pill, ui.box);
  // the floating one is only for when the one in the header has scrolled away
  new IntersectionObserver(([e]) => ui.pill.classList.toggle('away', e.isIntersecting)).observe(ui.top);
}

/** The button for one item. getName: the name typed on this page, if there is one. */
export function addButton(pack, getName = () => '') {
  const b = el('button', { type: 'button', class: 'plain' }, 'Add to basket');
  let back;
  b.addEventListener('click', () => {
    const had = basket.items.find((i) => i.id === pack.id)?.qty || 0;
    save(withAdded(basket, pack.id, getName()));
    clearTimeout(back);
    b.textContent = had >= maxOf(pack.id) ? 'Already in your basket' : 'Added';
    back = setTimeout(() => { b.textContent = 'Add to basket'; }, 1600);
  });
  return b;
}

/** Back from a finished basket payment: empty it and say thanks once. */
function thanks() {
  const q = new URLSearchParams(location.search);
  if (!q.has(PAID)) return;
  q.delete(PAID);
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  save(EMPTY);
  document.querySelector('main')?.prepend(el('section', { class: 'panel', role: 'status' }, el('h2', {}, 'Thank you!'),
    el('p', {}, 'Your order went through on Tebex. Everything you bought gets sent to the server on its own, usually within a few minutes. If something is missing, ask us on Discord.')));
}

export async function showBasket() {
  load();
  build();
  draw();
  thanks();
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); draw(); } });
  addEventListener('pageshow', () => { ui.pay.disabled = false; });      // the browser's Back button after Tebex
  try { packages = await livePackages(); } catch { ui.error.textContent = STORE_DOWN; }
  draw();
}
