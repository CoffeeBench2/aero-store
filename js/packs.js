// The one-off packs on packs.html. A pack shows only while Tebex lists it (config.js PACKAGES), or for the owner with
// ?preview=packs (buying switched off).
import { el } from './dom.js?v=626f256364';
import { isValidName } from './validate.js?v=626f256364';
import { money, livePackages, goToCheckout } from './shared.js?v=626f256364';
import { addButton } from './basket-ui.js?v=626f256364';
import { timeLeft } from './limited.js?v=626f256364';

export const PACKS = Object.freeze({
  winter: {
    title: 'Winter pack', tile: 'Winter pack: snow trail, aura and name, until 31 January.', limited: true, plannedPrice: '$7.99',
    lead: 'Only on sale until 31 January. What you get, you keep.',
    items: ['Snowfall trail, only sold in this pack', 'Snow Globe aura: snow that falls just around you', 'Glacier name, white fading into aqua'],
  },
  starter: {
    title: 'First Flight', tile: 'First Flight: 550 Beans and a trail for your first buy.', limited: false, plannedPrice: '$4.99',
    lead: 'For your first buy. One per player, ever.',
    items: ['550 Coffee Beans to spend in /shop', 'Starfall trail: stars drift down where you walked', 'Aqua name colour'],
  },
});

/** The packs to show, in our order: the ones on sale, or in preview all of them without an id to buy. */
export function onShow(packages, previewing) {
  return Object.keys(PACKS).flatMap((key) => {
    const live = packages.find((p) => p.kind === 'pack' && p.pack === key);
    return live ? [{ key, ...PACKS[key], live }] : previewing ? [{ key, ...PACKS[key], live: null }] : [];
  });
}

function card(p, nameBox, err) {
  const buy = el('button', { type: 'button', disabled: !p.live }, p.live ? `Buy ${p.title}` : 'Coming soon');
  if (p.live) buy.addEventListener('click', async () => {
    if (!isValidName(nameBox.value)) {
      err.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
      nameBox.focus();
      return;
    }
    await goToCheckout(buy, err, nameBox.value, p.live.id);
    if (err.textContent) err.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  return el('article', { class: 'panel card', 'data-pack': p.key },
    el('img', { src: `img/pack-${p.key}.webp`, alt: `A player wearing the ${p.title}`, width: 600, height: 600, loading: 'lazy' }),
    el('div', { class: 'body' },
      el('h3', {}, p.title),
      el('p', { class: 'price' }, p.live ? money(p.live) : p.plannedPrice, ' ', el('small', {}, 'once, plus tax where it applies')),
      p.limited ? el('p', { class: 'left' }, timeLeft()) : '',
      el('p', {}, p.lead),
      el('ul', {}, p.items.map((t) => el('li', {}, t))),
      buy, p.live ? addButton(p.live, () => nameBox.value) : ''));
}

/** Runs on every page for the menu link, and fills packs.html. */
export async function showPacks(previewing) {
  let packages = [];
  try { packages = await livePackages(); } catch { /* store unreachable */ }
  const list = onShow(packages, previewing);
  if (!list.length) return;
  for (const a of document.querySelectorAll('.packs-link')) a.hidden = false;
  const tile = document.querySelector('.door-packs');
  if (tile) {
    tile.querySelector('img').src = `img/pack-${list[0].key}.webp`;
    tile.querySelector('p').textContent = list.map((p) => p.tile).join(' ');
  }
  const page = document.getElementById('packs');
  if (!page) return;
  document.getElementById('packs-off')?.remove();
  document.getElementById('pack-cards').replaceChildren(...list.map((p) => card(p, document.getElementById('who-name'), document.getElementById('pack-error'))));
  page.hidden = false;
}
