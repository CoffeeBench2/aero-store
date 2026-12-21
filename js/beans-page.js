import { loadPackages } from './tebex.js';
import { isValidName } from './validate.js';
import { el } from './dom.js';
import { money, loadPerks, goToCheckout, STORE_DOWN } from './shared.js';

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-US');

function card(p) {
  const buy = el('button', { type: 'button' }, `Buy ${fmt.format(p.beans)} beans`);
  buy.addEventListener('click', () => {
    const name = $('who-name').value;
    const err = $('bean-error');
    if (!isValidName(name)) {
      err.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
      $('who-name').focus();
      return;
    }
    goToCheckout(buy, err, name, p.id);
  });
  return el('article', { class: 'panel card' },
    el('img', { src: `img/beans-${p.beans}.webp`, alt: '', width: 560, height: 420, loading: 'lazy' }),
    el('div', { class: 'body' },
      el('h3', {}, `${fmt.format(p.beans)} Coffee Beans`),
      el('p', { class: 'price' }, money(p)),
      el('p', { class: 'rate' }, `About ${fmt.format(Math.round(p.beans / p.price))} beans per dollar`),
      buy));
}

function spend(groups) {
  $('spend').replaceChildren(...groups.map((g) => el('div', {},
    el('h3', {}, g.kind),
    el('p', {}, `${g.what} ${fmt.format(g.from)} to ${fmt.format(g.to)} beans.`),
    el('p', { class: 'note' }, `Like ${g.examples.join(', ')}.`))));
}

async function init() {
  loadPerks().then((p) => spend(Array.isArray(p.beansBuy) ? p.beansBuy : [])).catch(() => {});
  const cards = $('bean-cards');
  try {
    const packs = (await loadPackages(fetch.bind(window))).filter((p) => p.kind === 'beans').sort((a, b) => a.beans - b.beans);
    if (!packs.length) throw new Error('no packs');
    cards.replaceChildren(...packs.map(card));
  } catch {
    cards.replaceChildren(el('p', { class: 'panel error' }, STORE_DOWN));
  }
}

init();
