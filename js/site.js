// Runs on every page: the first-visit store policy and the supporters strip.
import { el } from './dom.js';
import { SUPPORTERS_URL } from './config.js';
import { parseSupporters } from './validate.js';
import { startParticles } from './particles.js';
import { showBill } from './bill.js';
import { showDoom } from './doom.js';

const POLICY_KEY = 'aero-store-policy';
const POLICY_VERSION = '2';

function policyDialog() {
  const ok = el('button', { type: 'button', autofocus: true }, 'Got it');
  const d = el('dialog', { class: 'policy', 'aria-labelledby': 'policy-h' },
    el('h2', { id: 'policy-h' }, 'Before you buy'),
    el('ul', {},
      el('li', {}, 'Everything here is cosmetic. Nothing you buy makes you stronger in game.'),
      el('li', {}, "The store is for premium (paid) Minecraft accounts only. Offline accounts can't buy here."),
      el('li', {}, 'Ranks are monthly subscriptions. They renew every month until you cancel on Tebex. After you cancel you keep the rank until the month you paid for runs out.'),
      el('li', {}, "Changing rank? Cancel the old one yourself. Tebex won't do it for you, and you'd pay for both."),
      el('li', {}, 'Coffee Beans are one-off and go to the name you type, so check the spelling.'),
      el('li', {}, 'Tebex runs the checkout and handles receipts and refunds under ',
        el('a', { href: 'https://checkout.tebex.io/terms', target: '_blank', rel: 'noopener noreferrer' }, 'their terms'), '.'),
      el('li', {}, 'If you dispute or charge back a payment, what you bought comes off your account.'),
      el('li', {}, 'Under 18? Ask a parent or guardian before you buy anything.'),
      el('li', {}, 'Server rules apply to everyone. A rank doesn\'t put you above them.')),
    el('div', { class: 'policy-actions' }, ok));
  ok.addEventListener('click', () => {
    try { localStorage.setItem(POLICY_KEY, POLICY_VERSION); } catch { /* private mode: ask again next time */ }
    d.close();
  });
  document.body.append(d);
  return d;
}

function setupPolicy() {
  const d = policyDialog();
  const link = el('button', { type: 'button', class: 'linkish' }, 'Store policy');
  link.addEventListener('click', () => d.showModal());
  document.querySelector('footer nav')?.prepend(link);
  let seen = null;
  try { seen = localStorage.getItem(POLICY_KEY); } catch { /* storage blocked */ }
  if (seen !== POLICY_VERSION) d.showModal();
}

async function setupSupporters() {
  const box = document.getElementById('supporters');
  if (!box || SUPPORTERS_URL.includes('<')) return;     // list not published yet: keep the strip hidden
  let list = [];
  try {
    const r = await fetch(SUPPORTERS_URL, { cache: 'no-store', credentials: 'omit' });
    if (r.ok) list = parseSupporters(await r.json());
  } catch { return; }
  if (list.length < 3) return;
  const face = (s) => el('li', {}, el('img', { src: s.face, alt: '', width: 32, height: 32, loading: 'lazy' }), el('span', {}, s.name));
  // two copies back to back so the loop has no seam; the second copy is hidden from screen readers
  const track = box.querySelector('.track');
  track.append(el('ul', {}, list.map(face)), el('ul', { 'aria-hidden': 'true' }, list.map(face)));
  box.hidden = false;
}

setupPolicy();
setupSupporters();
showBill();
showDoom();
startParticles();
