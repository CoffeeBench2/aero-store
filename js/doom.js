// The limited DOOM pack on the home page. Hidden unless Tebex is actually selling it (the package is enabled).
import { loadPackages } from './tebex.js';
import { isValidName } from './validate.js';
import { money, goToCheckout } from './shared.js';

export async function showDoom() {
  const box = document.getElementById('doom');
  if (!box) return;
  let pack;
  try {
    pack = (await loadPackages(fetch.bind(window))).find((p) => p.kind === 'limited' && p.limited === 'doom');
  } catch { /* store unreachable */ }
  if (!pack) {
    // ?preview=doom shows the section before Tebex sells it, with buying switched off
    if (new URLSearchParams(location.search).get('preview') !== 'doom') return;
    document.getElementById('doom-price').textContent = '$39.99';
    const go = document.getElementById('doom-go');
    go.disabled = true;
    go.textContent = 'Coming soon';
    box.hidden = false;
    return;
  }
  document.getElementById('doom-price').textContent = money(pack);
  const go = document.getElementById('doom-go'), err = document.getElementById('doom-error'), name = document.getElementById('doom-name');
  go.addEventListener('click', () => {
    if (!isValidName(name.value)) {
      err.textContent = 'Type your Minecraft name first (3 to 16 letters, numbers or _).';
      name.focus();
      return;
    }
    goToCheckout(go, err, name.value, pack.id);
  });
  box.hidden = false;
}
