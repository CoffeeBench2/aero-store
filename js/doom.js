// The limited DOOM pack: a tab (home tile + menu link) and its own page, doom.html.
// Shown only while Tebex sells package 7896960, or for the owner with ?preview=doom (buying switched off).
import { isValidName } from './validate.js?v=2cc8cfd93a';
import { money, livePackages, goToCheckout } from './shared.js?v=2cc8cfd93a';
import { addButton } from './basket-ui.js?v=2cc8cfd93a';
import { startDoomPreview, ambientAura } from './doom-preview.js?v=2cc8cfd93a';
import { animateLogo } from './doom-logo.js?v=0';
import { timeLeft } from './limited.js?v=2cc8cfd93a';
import { mountModel } from './model3d.js?v=2cc8cfd93a';

export function previews() {
  const p = new URLSearchParams(location.search).get('preview') || '';
  return new Set(p.split(',').filter((x) => ['doom', 'supporters', 'packs'].includes(x)));
}

/** Keep ?preview=... on links between our pages while previewing. */
function carryPreview(list) {
  if (!list.size) return;
  const q = `preview=${[...list].join(',')}`;
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (href === './' || /^[a-z]+\.html$/.test(href)) a.setAttribute('href', `${href}?${q}`);
  }
}

function tickTags() {
  const text = `Limited time · ${timeLeft()}`;
  for (const t of document.querySelectorAll('.limited-tag')) t.textContent = text;
}

export async function showDoom() {
  const preview = previews();
  carryPreview(preview);
  let pack;
  try {
    pack = (await livePackages()).find((p) => p.kind === 'limited' && p.limited === 'doom');
  } catch { /* store unreachable */ }
  const previewing = !pack && preview.has('doom');
  if (!pack && !previewing) return;

  for (const el of document.querySelectorAll('.doom-link')) el.hidden = false;
  for (const logo of document.querySelectorAll('img.doom-logo')) animateLogo(logo).catch(() => {});   // a failure keeps the picture
  tickTags();
  setInterval(tickTags, 60000);
  const tile = document.querySelector('.door-doom');
  if (tile) {
    const head = tile.querySelector('.doom-head');
    if (head) mountModel(head).catch(() => head.remove());
    ambientAura(tile, 3);
  }
  const page = document.getElementById('doom');
  if (!page) return;
  page.hidden = false;
  ambientAura(page, 4);
  document.getElementById('doom-off')?.remove();
  const pv = page.querySelector('.doom-preview');
  if (pv) startDoomPreview(pv).catch(() => pv.remove());

  const go = document.getElementById('doom-go'), err = document.getElementById('doom-error'), name = document.getElementById('doom-name');
  if (previewing) {
    document.getElementById('doom-price').textContent = '$39.99';
    go.disabled = true;
    go.textContent = 'Coming soon';
    return;
  }
  document.getElementById('doom-price').textContent = money(pack);
  go.after(addButton(pack, () => name.value));
  go.addEventListener('click', () => {
    if (!isValidName(name.value)) {
      err.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
      name.focus();
      return;
    }
    goToCheckout(go, err, name.value, pack.id);
  });
}
