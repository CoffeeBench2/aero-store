// Runs on every page: the first-visit store policy and the supporters strip.
import { el } from './dom.js?v=48529fb625';
import { SUPPORTERS_URL, SNOW } from './config.js?v=48529fb625';
import { parseSupporters } from './validate.js?v=48529fb625';
import { startParticles } from './particles.js?v=48529fb625';
import { startSnow } from './snow.js?v=48529fb625';
import { showBill } from './bill.js?v=48529fb625';
import { showDoom, previews } from './doom.js?v=48529fb625';
import { showPacks } from './packs.js?v=48529fb625';
import { showBasket } from './basket-ui.js?v=48529fb625';
import { pauseUnseen } from './unseen.js?v=48529fb625';

const POLICY_KEY = 'aero-store-policy';
const POLICY_VERSION = '3';

function policyDialog() {
  const ok = el('button', { type: 'button', autofocus: true }, 'Got it');
  const d = el('dialog', { class: 'policy', 'aria-labelledby': 'policy-h' },
    el('h2', { id: 'policy-h' }, 'Before you buy'),
    el('ul', {},
      el('li', {}, 'Ranks and packs are cosmetic. Coffee Beans buy cosmetics and extra land claims. Nothing here makes you hit harder.'),
      el('li', {}, "The store is for premium (paid) Minecraft accounts only. Offline accounts can't buy here."),
      el('li', {}, 'Monthly ranks are subscriptions. They renew every month until you cancel on Tebex. After you cancel you keep the rank until the month you paid for runs out.'),
      el('li', {}, "Changing rank? Cancel the old one yourself. Tebex won't do it for you, and you'd pay for both."),
      el('li', {}, 'Everything you buy goes to the name you type, so check the spelling.'),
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

/** Owner preview only (?preview=supporters): sample heads, named after the players in our store renders. */
function sampleSupporters() {
  const skins = [['#6b4226', '#c89b74'], ['#e2b45a', '#f1c9a0'], ['#2b1d12', '#8d5a3b'], ['#b5452f', '#e0b089'],
    ['#3a3a3a', '#d8a47f'], ['#7a4a2a', '#a8714f'], ['#c8922e', '#f0d0b0'], ['#4b2e1e', '#6f4e37']];
  const names = ['Sunny', 'Kai', 'Zuri', 'Makena', 'Steve', 'Alex', 'Noor', 'Ari'];
  return names.map((name, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d');
    const [hair, skin] = skins[i];
    g.fillStyle = skin; g.fillRect(0, 0, 8, 8);
    g.fillStyle = hair; g.fillRect(0, 0, 8, 2); g.fillRect(0, 2, 1, 2); g.fillRect(7, 2, 1, 2);
    g.fillStyle = '#fff'; g.fillRect(1, 4, 2, 1); g.fillRect(5, 4, 2, 1);
    g.fillStyle = '#3b2a5a'; g.fillRect(2, 4, 1, 1); g.fillRect(5, 4, 1, 1);
    g.fillStyle = '#8a4a3a'; g.fillRect(3, 6, 2, 1);
    return { name, face: c.toDataURL('image/png') };
  });
}

async function setupSupporters() {
  const box = document.getElementById('supporters');
  if (!box) return;
  let list = [];
  if (!SUPPORTERS_URL.includes('<')) {
    try {
      const r = await fetch(SUPPORTERS_URL, { cache: 'no-store', credentials: 'omit' });
      if (r.ok) list = parseSupporters(await r.json());
    } catch { /* no list right now */ }
  }
  if (list.length < 3 && previews().has('supporters')) list = sampleSupporters();   // owner preview only
  if (list.length < 3) return;
  const face = (s) => el('li', {}, el('img', { src: s.face, alt: '', width: 32, height: 32, loading: 'lazy' }), el('span', {}, s.name));
  // two copies back to back so the loop has no seam; the second copy is hidden from screen readers
  const track = box.querySelector('.track');
  track.append(el('ul', {}, list.map(face)), el('ul', { 'aria-hidden': 'true' }, list.map(face)));
  box.hidden = false;
}

/** The workshop clips load and play only while they're on screen. A phone that blocks autoplay keeps the still picture. */
function setupShelf() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new IntersectionObserver((es) => {
    for (const e of es) { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }
  }, { rootMargin: '120px' });
  document.querySelectorAll('video.spin').forEach((v) => { v.muted = true; seen.observe(v); });
}

setupPolicy();
setupShelf();
setupSupporters();
showBill();
showDoom();
showBasket();
showPacks(previews().has('packs'));
startParticles();
if (SNOW) startSnow();
pauseUnseen('.belt, .bill-tank, .spin-cog, .cog-spin, .limited-tag');
