// This month's server bill as a Create fluid tank filling with coffee. Falls back to the published picture.
import { el } from './dom.js?v=bbc0342cc2';
import { BILL_JSON, UPGRADE_USD } from './config.js?v=bbc0342cc2';
import { parseBill } from './validate.js?v=bbc0342cc2';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const usd = (n) => '$' + n.toFixed(2).replace(/\.00$/, '');

/** Days left (today included) once the month being paid is in its last ten, else 0. */
export function daysLeft(bill, now = Date.now()) {
  const days = Math.ceil((Date.UTC(bill.year, bill.month, 1) - now) / 86400000);
  return days >= 1 && days <= 10 ? days : 0;
}

/** One brass tank with its plate, filling from empty once it scrolls into view. */
function tank(label, current, target, doneText) {
  const percent = Math.max(0, Math.min(100, Math.floor((current / target) * 100)));
  const done = current >= target;
  const fluid = el('span', { class: 'fluid' }, el('span', { class: 'surface' }),
    ...Array.from({ length: 9 }, (_, i) => el('span', { class: `bubble b${i}` })));
  const ticks = el('span', { class: 'ticks' }, ...[25, 50, 75].map((p) => el('span', { class: `tick t${p}` })));
  const frame = el('div', { class: 'tank-frame' + (done ? ' full' : '') },
    el('span', { class: 'bolt l' }), el('span', { class: 'bolt r' }),
    el('div', { class: 'tank-glass', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100,
      'aria-valuenow': percent, 'aria-label': `${label}: ${usd(current)} of ${usd(target)}` }, fluid, ticks, el('span', { class: 'shine' })));
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    fluid.style.setProperty('--level', `${percent}%`);
    o.disconnect();
  }, { threshold: 0.4 }).observe(frame);
  return [frame, el('p', { class: 'tank-plate' },
    el('strong', {}, `${label}: ${usd(current)} of ${usd(target)}`), el('span', {}, done ? ` ${doneText}` : ` (${percent}%)`))];
}

export async function showBill() {
  const box = document.getElementById('bill');
  if (!box) return;
  let bill = null;
  try {
    const r = await fetch(BILL_JSON, { cache: 'no-store', credentials: 'omit' });
    if (r.ok) bill = parseBill(await r.json());
  } catch { /* keep the picture */ }
  if (!bill) return;

  const month = MONTHS[bill.month - 1], days = daysLeft(bill), missing = bill.target - bill.current;
  box.replaceChildren(
    ...tank(month, bill.current, bill.target, 'covered. Thank you!'),
    ...(days && missing > 0 ? [el('p', { class: 'last-call' },
      el('strong', {}, `${days === 1 ? 'Last day' : days + ' days left'}, ${usd(missing)} to go.`),
      ' These are desperate times for MrCoffeeBench to keep the server running. Filling this up would be the greatest help you can give, even with a small contribution.')] : []),
    el('h3', {}, 'And if we fill this one too'),
    el('p', {}, `Reach ${usd(UPGRADE_USD)} before ${month} ends and we WILL upgrade the server.`),
    ...tank('Server upgrade', bill.current, UPGRADE_USD, 'reached. The upgrade is happening. Thank you!'));
}
