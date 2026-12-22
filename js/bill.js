// This month's server bill as a Create fluid tank filling with coffee. Falls back to the published picture.
import { el } from './dom.js?v=41f31fb831';
import { BILL_JSON } from './config.js?v=41f31fb831';
import { parseBill } from './validate.js?v=41f31fb831';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const usd = (n) => '$' + n.toFixed(2).replace(/\.00$/, '');

export async function showBill() {
  const box = document.getElementById('bill');
  if (!box) return;
  let bill = null;
  try {
    const r = await fetch(BILL_JSON, { cache: 'no-store', credentials: 'omit' });
    if (r.ok) bill = parseBill(await r.json());
  } catch { /* keep the picture */ }
  if (!bill) return;

  const fluid = el('span', { class: 'fluid' }, el('span', { class: 'surface' }),
    ...Array.from({ length: 9 }, (_, i) => el('span', { class: `bubble b${i}` })));
  const ticks = el('span', { class: 'ticks' }, ...[25, 50, 75].map((p) => el('span', { class: `tick t${p}` })));
  const tank = el('div', { class: 'tank-glass', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100,
    'aria-valuenow': bill.percent, 'aria-label': 'Server bill paid this month' }, fluid, ticks, el('span', { class: 'shine' }));
  const done = bill.percent >= 100;
  box.replaceChildren(
    el('div', { class: 'tank-frame' + (done ? ' full' : '') },
      el('span', { class: 'bolt l' }), el('span', { class: 'bolt r' }), tank),
    el('p', { class: 'tank-plate' },
      el('strong', {}, `${MONTHS[bill.month - 1]}: ${usd(bill.current)} of ${usd(bill.target)}`),
      el('span', {}, done ? ' covered. Thank you!' : ` (${bill.percent}%)`)));
  // fill up from empty once it scrolls into view
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    fluid.style.setProperty('--level', `${bill.percent}%`);
    o.disconnect();
  }, { threshold: 0.4 }).observe(box);
}
