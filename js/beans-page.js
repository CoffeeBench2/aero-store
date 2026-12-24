import { isValidName } from './validate.js?v=626f256364';
import { el } from './dom.js?v=626f256364';
import { money, livePackages, loadPerks, goToCheckout, STORE_DOWN } from './shared.js?v=626f256364';
import { addButton } from './basket-ui.js?v=626f256364';
import { TITLES_LIVE } from './config.js?v=626f256364';

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-US');

let bestRate = 1;

/** A Create-style fluid tank: how full it is = beans per dollar compared with the best pack. */
function gauge(p) {
  const rate = p.beans / p.price;
  const fill = el('span', { class: 'fill' });
  fill.style.setProperty('--level', `${Math.round((rate / bestRate) * 100)}%`);
  return el('div', { class: 'gauge' },
    el('span', { class: 'tank', role: 'img', 'aria-label': `${Math.round(rate)} beans per dollar` }, fill),
    el('span', { class: 'rate' }, `${fmt.format(Math.round(rate))} beans per $1`));
}

function card(p) {
  const buy = el('button', { type: 'button' }, `Buy ${fmt.format(p.beans)} beans`);
  buy.addEventListener('click', async () => {
    const name = $('who-name').value;
    const err = $('bean-error');
    if (!isValidName(name)) {
      err.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
      $('who-name').focus();
      return;
    }
    await goToCheckout(buy, err, name, p.id);
    if (err.textContent) err.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  return el('article', { class: 'panel card' },
    el('img', { src: `img/beans-${p.beans}.webp`, alt: '', width: 560, height: 420, loading: 'lazy' }),
    el('div', { class: 'body' },
      el('h3', {}, `${fmt.format(p.beans)} Coffee Beans`),
      el('p', { class: 'price' }, money(p)),
      gauge(p),
      buy, addButton(p, () => $('who-name').value)));
}

function spend(groups) {
  $('spend').replaceChildren(...groups.map((g) => el('div', {},
    el('h3', {}, g.kind),
    el('p', {}, `${g.what} ${g.from === g.to ? fmt.format(g.from) : `${fmt.format(g.from)} to ${fmt.format(g.to)}`} beans.`),
    g.examples.length ? el('p', { class: 'note' }, `Like ${g.examples.join(', ')}.`) : '')));
}

async function init() {
  loadPerks().then((p) => spend((Array.isArray(p.beansBuy) ? p.beansBuy : []).filter((g) => TITLES_LIVE || g.kind !== 'Rank titles'))).catch(() => {});
  const cards = $('bean-cards');
  try {
    const packs = (await livePackages()).filter((p) => p.kind === 'beans').sort((a, b) => a.beans - b.beans);
    if (!packs.length) throw new Error('no packs');
    bestRate = Math.max(...packs.map((p) => p.beans / p.price));
    cards.replaceChildren(...packs.map(card));
  } catch {
    cards.replaceChildren(el('p', { class: 'panel error' }, STORE_DOWN));
  }
}

init();
