import { isValidName } from './validate.js?v=2cc8cfd93a';
import { decide, RANK_ORDER } from './switch.js?v=2cc8cfd93a';
import { MANAGE_SUBS_URL, TITLES_LIVE } from './config.js?v=2cc8cfd93a';
import { el } from './dom.js?v=2cc8cfd93a';
import { RANK_NAMES, money, livePackages, loadPerks, goToCheckout, STORE_DOWN } from './shared.js?v=2cc8cfd93a';
import { addButton } from './basket-ui.js?v=2cc8cfd93a';
import { TITLES, titleText, subscriberColours } from './titles.js?v=2cc8cfd93a';

const $ = (id) => document.getElementById(id);
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// current: undefined = not answered, null = no rank, a RANK, or 'UNKNOWN_HAS_RANK'
// pass: the one-off pass of the same rank when the player picked that instead of monthly, else null
const state = { pack: null, pass: null, name: '', current: undefined };
const passes = new Map();    // rank -> its one-off packages, only while Tebex sells them
const span = (p) => (p.lifetime ? 'for good' : `for ${p.days} days`);

// ---- the in-game title plate on each card (Admiral and Emperor animate like the server) ----
const animated = [];
function plate(rank) {
  const t = TITLES[rank];
  // U+FE0E: draw the symbol as a plain glyph in the title colour, the way the game does, not as a colour emoji
  const spans = [...titleText(t)].map((ch, i) => el('span', {}, i === 0 ? `${ch}︎` : ch));
  const live = TITLES_LIVE && t.animated;
  const p = el('p', { class: 'rank-plate', 'aria-label': `In game: ${titleText(t)}${live ? ', animated' : ''}` }, ...spans);
  const paint = (now) => (live ? subscriberColours(t, now) : Array(spans.length).fill(t.legacy)).forEach((c, i) => { spans[i].style.color = hex(c); });
  paint(Date.now());
  if (live) animated.push(paint);
  return p;
}
function animatePlates() {
  if (!animated.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // the server times the sweep off the real clock, so Date.now() keeps the site in step with the game
  const seen = new Set();                      // only while the cards or the buy panel are on screen
  let running = false;
  const loop = () => {
    running = seen.size > 0;
    if (!running) return;
    const now = Date.now();
    for (const f of animated) f(now);
    requestAnimationFrame(loop);
  };
  const o = new IntersectionObserver((es) => {
    for (const e of es) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }
    if (seen.size && !running) loop();
  });
  o.observe($('rank-cards'));
  o.observe($('checkout'));
}

// ---- the buy panel: 1 name, 2 current rank, 3 pay ----
function explain(s, rank) {
  const cur = RANK_NAMES[state.current], r = RANK_NAMES[rank], who = state.name.trim();
  switch (s) {
    case 'new': return `${r} goes on ${who} as soon as Tebex confirms the payment.${state.pass ? (state.pass.lifetime ? ' You pay once and keep it for good.' : ` It lasts ${state.pass.days} days and doesn't renew.`) : ''}`;
    case 'same': return `${who} already has ${r}. A monthly rank renews on its own, so there's nothing to buy here.`;
    case 'extend': return `${state.pass.days} days get added to the end of the ${r} time ${who} has left.`;
    case 'lifetime': return `${r} is yours for good, starting now. ${state.current === 'UNKNOWN_HAS_RANK' ? 'If your current rank is higher, you keep that one until it runs out first.' : `Days left on your ${cur} rank aren't turned into anything, so you may want to use those up first.`}`;
    case 'lifetime-under': return `You keep ${cur} until it runs out. After that you're ${r} for good.`;
    case 'upgrade': return `${r} starts straight away. What's left of your ${cur} time gets turned into ${r} days, worked out by price.`;
    case 'downgrade': return `You keep ${cur} until it runs out, then ${r} takes over.`;
    default: return `If ${r} is higher than your current rank it starts now and your leftover days carry over. If it's lower, it starts when your current rank ends.`;
  }
}

function step(n, title, ...body) {
  return el('div', { class: 'step' }, el('h3', {}, el('span', { class: 'step-n' }, String(n)), title), ...body);
}

function renderSteps(stepTwo, stepThree) {
  stepTwo.replaceChildren();
  stepThree.replaceChildren();
  if (!isValidName(state.name)) return;

  const pick = (value, label) => {
    const b = el('button', { type: 'button', class: 'plain', 'aria-pressed': String(state.current === value) }, label);
    b.addEventListener('click', () => { state.current = value; renderSteps(stepTwo, stepThree); });
    return b;
  };
  stepTwo.append(step(2, `Which rank does ${state.name.trim()} have right now?`,
    el('p', { class: 'note' }, 'A cancelled rank counts until it runs out.'),
    el('div', { class: 'ask' }, pick(null, 'None'), ...RANK_ORDER.map((r) => pick(r, RANK_NAMES[r])), pick('UNKNOWN_HAS_RANK', 'Not sure'))));
  if (state.current === undefined) return;

  const once = passes.get(state.pack.rank) || [];
  if (once.length) {
    const way = (value, label) => {
      const b = el('button', { type: 'button', class: 'plain', 'aria-pressed': String(state.pass === value) }, label);
      b.addEventListener('click', () => { state.pass = value; renderSteps(stepTwo, stepThree); });
      return b;
    };
    stepThree.append(step(3, 'Monthly or once?',
      el('div', { class: 'ask' }, way(null, `${money(state.pack)} a month`), ...once.map((p) => way(p, `${money(p)} once ${span(p)}`)))));
  }
  const pack = state.pass || state.pack;
  const d = decide(state.current, pack.rank, state.pass?.lifetime ? 'lifetime' : Boolean(state.pass));
  const body = [el('p', {}, explain(d.state, pack.rank))];
  if (d.state !== 'same') {
    const buy = el('button', { type: 'button', class: 'pay' }, `Pay ${money(pack)} on Tebex`);
    const add = addButton(pack, () => state.name);
    const err = el('p', { class: 'error', role: 'alert' });
    if (d.needsCancel) {
      const old = state.current === 'UNKNOWN_HAS_RANK' ? 'your current rank' : `your ${RANK_NAMES[state.current]} subscription`;
      const both = state.pass ? `If it still renews, you pay for it every month on top of this.` : 'If you leave it running, you pay for both ranks every month.';
      const tick = el('input', { type: 'checkbox', id: 'cancel-tick' });
      buy.disabled = add.disabled = true;
      tick.addEventListener('change', () => { buy.disabled = add.disabled = !tick.checked; });
      body.push(el('div', { class: 'cancel' },
        el('h4', {}, 'Cancel your old rank'),
        el('p', {}, `Tebex doesn't cancel ${old} for you. ${both}`),
        el('a', { href: MANAGE_SUBS_URL, target: '_blank', rel: 'noopener noreferrer' }, 'Open your Tebex payments'),
        el('label', { for: 'cancel-tick' }, tick, el('span', {}, "My old rank doesn't renew any more, or I'll cancel it before it does."))));
    }
    buy.addEventListener('click', () => goToCheckout(buy, err, state.name.trim(), pack.id));
    body.push(el('div', { class: 'pay-row' }, buy, add), err);
  }
  stepThree.append(step(once.length ? 4 : 3, d.state === 'same' ? 'Nothing to pay' : 'Pay', ...body));
}

function openPanel(pack) {
  state.pack = pack;
  state.pass = null;
  document.querySelectorAll('.card.chosen').forEach((c) => c.classList.remove('chosen'));
  document.querySelector(`.card[data-rank="${pack.rank}"]`)?.classList.add('chosen');
  const box = $('checkout');
  const input = el('input', { type: 'text', id: 'buy-name', autocomplete: 'username', spellcheck: 'false', autocapitalize: 'none', autocorrect: 'off', enterkeyhint: 'done', maxlength: '16' });
  input.value = state.name;
  const stepTwo = el('div'), stepThree = el('div');
  input.addEventListener('input', () => {
    const before = isValidName(state.name);
    state.name = input.value;
    // only redraw when the name turns valid or invalid, or changes while valid (keeps focus in the box)
    if (before !== isValidName(state.name) || isValidName(state.name)) renderSteps(stepTwo, stepThree);
  });
  const back = el('button', { type: 'button', class: 'plain small' }, 'Pick another rank');
  back.addEventListener('click', () => {
    box.hidden = true;
    document.querySelector('.card.chosen')?.classList.remove('chosen');
    $('rank-cards').scrollIntoView({ behavior: 'smooth' });
  });
  box.replaceChildren(
    el('div', { class: 'checkout-head' }, el('div', {}, plate(pack.rank), el('h2', {}, `${RANK_NAMES[pack.rank]}, ${money(pack)} a month`)), back),
    step(1, 'Your Minecraft name', el('label', { class: 'sr-only', for: 'buy-name' }, 'Minecraft name'), input,
      el('p', { class: 'note' }, 'Premium Minecraft accounts only. Use the exact name you play with.')),
    stepTwo, stepThree);
  box.hidden = false;
  renderSteps(stepTwo, stepThree);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  input.focus({ preventScroll: true });
}

function card(p, perks) {
  const pick = el('button', { type: 'button', 'aria-label': `Choose ${RANK_NAMES[p.rank]}` }, 'Choose');
  pick.addEventListener('click', () => openPanel(p));
  return el('article', { class: 'panel card', 'data-rank': p.rank },
    el('img', { src: `img/rank-${p.rank.toLowerCase()}.webp`, alt: `${RANK_NAMES[p.rank]} rank: a player with the ${RANK_NAMES[p.rank]} nameplate`, width: 600, height: 600, loading: 'lazy' }),
    el('div', { class: 'body' },
      plate(p.rank),
      el('h3', {}, RANK_NAMES[p.rank]),
      el('p', { class: 'price' }, money(p), ' ', el('small', {}, 'a month, plus tax where it applies')),
      ...(passes.get(p.rank) || []).map((o) => el('p', { class: 'note' }, `Or ${money(o)} once ${span(o)}.`)),
      el('ul', {}, (perks[p.rank] || []).filter((t) => TITLES_LIVE || !t.startsWith('Animated ')).map((t) => el('li', {}, t))),
      pick));
}

async function init() {
  const cards = $('rank-cards');
  try {
    const [packages, perks] = await Promise.all([livePackages(), loadPerks()]);
    const ranks = packages.filter((p) => p.kind === 'rank').sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));
    if (!ranks.length) throw new Error('no ranks');
    for (const p of packages) if (p.kind === 'pass') passes.set(p.rank, [...(passes.get(p.rank) || []), p].sort((a, b) => a.price - b.price));
    if (packages.some((p) => p.lifetime)) document.querySelectorAll('.lifetime-live').forEach((e) => { e.hidden = false; });
    cards.replaceChildren(...ranks.map((p) => card(p, perks.ranks || {})));
    if (TITLES_LIVE) document.querySelectorAll('.titles-live').forEach((e) => { e.hidden = false; });
    animatePlates();
  } catch {
    cards.replaceChildren(el('p', { class: 'panel error' }, STORE_DOWN));
  }
}

init();
