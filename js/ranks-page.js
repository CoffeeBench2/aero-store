import { loadPackages } from './tebex.js';
import { isValidName, normaliseName, parseRanks } from './validate.js';
import { decide, RANK_ORDER } from './switch.js';
import { RANKS_URL, MANAGE_SUBS_URL } from './config.js';
import { el } from './dom.js';
import { RANK_NAMES, money, loadPerks, goToCheckout, STORE_DOWN } from './shared.js';

const $ = (id) => document.getElementById(id);

// who.current: undefined = not known yet, null = no rank, a RANK, or 'UNKNOWN_HAS_RANK'
const who = { name: null, current: undefined };
let chosen = null;      // the package the player picked
let directory;          // Map from ranks.json, or null when it can't be read

async function loadDirectory() {
  if (RANKS_URL.includes('<')) return null;     // gist not set up yet
  try {
    const r = await fetch(RANKS_URL, { cache: 'no-store', credentials: 'omit' });
    return r.ok ? parseRanks(await r.json()) : null;
  } catch {
    return null;
  }
}

function showWho() {
  const out = $('who-out');
  out.replaceChildren();
  if (!who.name) return;
  if (who.current === undefined) {
    const yes = el('button', { type: 'button', class: 'plain' }, 'Yes, I have a rank');
    const no = el('button', { type: 'button', class: 'plain' }, "No, I don't");
    yes.addEventListener('click', () => { who.current = 'UNKNOWN_HAS_RANK'; refresh(); });
    no.addEventListener('click', () => { who.current = null; refresh(); });
    const q = directory ? `We can't see a rank on ${who.name}, but our list can be a few minutes behind. Do you have one right now?`
      : `We couldn't check ranks just now. Do you have one on ${who.name} right now?`;
    out.append(el('div', { class: 'ask' }, el('p', {}, q), yes, no));
    return;
  }
  const line = who.current === null ? `No rank on ${who.name}. Pick any of them.`
    : who.current === 'UNKNOWN_HAS_RANK' ? `Got it, ${who.name} has a rank already.`
    : `${who.name} is a ${RANK_NAMES[who.current]} right now.`;
  out.append(el('p', { class: 'status' }, line));
}

function explain(state, rank) {
  const cur = RANK_NAMES[who.current];
  const r = RANK_NAMES[rank];
  switch (state) {
    case 'new': return `${r} goes on ${who.name} as soon as Tebex confirms the payment.`;
    case 'same': return `${who.name} already has ${r}. It renews on its own, so there's nothing to buy here.`;
    case 'upgrade': return `${r} starts straight away. What's left of your ${cur} month gets turned into ${r} days, worked out by price.`;
    case 'downgrade': return `You keep ${cur} until it runs out, then ${r} takes over.`;
    default: return `If ${r} is higher than your current rank it starts now and your leftover days carry over. If it's lower, it starts when your current rank ends.`;
  }
}

function showCheckout() {
  const box = $('checkout');
  box.replaceChildren();
  document.querySelectorAll('.card.chosen').forEach((c) => c.classList.remove('chosen'));
  if (!chosen) { box.hidden = true; return; }
  document.querySelector(`.card[data-rank="${chosen.rank}"]`)?.classList.add('chosen');
  box.hidden = false;
  box.append(el('h2', {}, `${RANK_NAMES[chosen.rank]}, ${money(chosen)} a month`));

  if (!who.name) {
    box.append(el('p', {}, 'Type your Minecraft name in the box above first.'));
    return;
  }
  if (who.current === undefined) {
    box.append(el('p', {}, 'Answer the question above about your current rank first.'));
    return;
  }
  const d = decide(who.current, chosen.rank);
  box.append(el('p', {}, explain(d.state, chosen.rank)));
  if (d.state === 'same') return;

  const buy = el('button', { type: 'button' }, `Pay for ${RANK_NAMES[chosen.rank]} on Tebex`);
  const err = el('p', { class: 'error', role: 'alert' });
  if (d.needsCancel) {
    const old = who.current === 'UNKNOWN_HAS_RANK' ? 'your current rank' : `your ${RANK_NAMES[who.current]} subscription`;
    const tick = el('input', { type: 'checkbox', id: 'cancel-tick' });
    buy.disabled = true;
    tick.addEventListener('change', () => { buy.disabled = !tick.checked; });
    box.append(el('div', { class: 'cancel' },
      el('h3', {}, 'Cancel your old rank'),
      el('p', {}, `Tebex doesn't cancel ${old} for you. If you leave it running, you pay for both ranks every month.`),
      el('p', {}, 'Cancel it from your Tebex payments page, or use the cancel link in the email Tebex sent when you subscribed.'),
      el('a', { href: MANAGE_SUBS_URL, target: '_blank', rel: 'noopener noreferrer' }, 'Open your Tebex payments'),
      el('label', { for: 'cancel-tick' }, tick, el('span', {}, "I've cancelled my old rank, or I'll cancel it before it renews."))));
  }
  buy.addEventListener('click', () => goToCheckout(buy, err, who.name, chosen.id));
  box.append(buy, err);
}

function refresh() {
  showWho();
  showCheckout();
}

function card(p, perks) {
  const lower = p.rank.toLowerCase();
  const pick = el('button', { type: 'button' }, `Choose ${RANK_NAMES[p.rank]}`);
  pick.addEventListener('click', () => {
    chosen = p;
    refresh();
    $('checkout').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!who.name) $('who-name').focus({ preventScroll: true });
  });
  return el('article', { class: 'panel card', 'data-rank': p.rank },
    el('img', { src: `img/rank-${lower}.webp`, alt: `${RANK_NAMES[p.rank]} rank: a player with the ${RANK_NAMES[p.rank]} nameplate`, width: 600, height: 600, loading: 'lazy' }),
    el('div', { class: 'body' },
      el('h3', {}, RANK_NAMES[p.rank]),
      el('p', { class: 'price' }, money(p), ' ', el('small', {}, 'a month, plus tax where it applies')),
      el('ul', {}, (perks[p.rank] || []).map((t) => el('li', {}, t))),
      pick));
}

async function init() {
  $('who-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = $('who-name').value;
    const out = $('who-out');
    if (!isValidName(raw)) {
      who.name = null; who.current = undefined;
      out.replaceChildren(el('p', { class: 'error' }, 'That isn\'t a Minecraft name. Names are 3 to 16 letters, numbers or _.'));
      showCheckout();
      return;
    }
    who.name = raw.trim();
    if (directory === undefined) directory = await loadDirectory();
    const found = directory ? directory.get(normaliseName(raw)) : undefined;
    who.current = found ?? undefined;   // not on the list -> ask, never assume "no rank"
    refresh();
  });

  const cards = $('rank-cards');
  try {
    const [packages, perks] = await Promise.all([loadPackages(fetch.bind(window)), loadPerks()]);
    const ranks = packages.filter((p) => p.kind === 'rank')
      .sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));
    if (!ranks.length) throw new Error('no ranks');
    cards.replaceChildren(...ranks.map((p) => card(p, perks.ranks || {})));
  } catch {
    cards.replaceChildren(el('p', { class: 'panel error' }, STORE_DOWN));
  }
}

init();
