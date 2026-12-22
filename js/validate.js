// Pure input/output checks. Everything from the network or the user is untrusted.
const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;

export function isValidName(s) {
  return typeof s === 'string' && NAME_RE.test(s.trim());
}

export function normaliseName(s) {
  return s.trim().toLowerCase();
}

/** Returns the URL only if it is https and on tebex.io or a subdomain of it; otherwise null. */
export function safeCheckoutUrl(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const h = u.hostname.toLowerCase();
  return h === 'tebex.io' || h.endsWith('.tebex.io') ? u.href : null;
}

const FACE_RE = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

/** supporters.json -> [{name, face}] (max 60). Drops anything that does not match the schema exactly. */
export function parseSupporters(json) {
  if (!json || typeof json !== 'object' || json.v !== 1 || !Array.isArray(json.supporters)) return [];
  const out = [];
  for (const s of json.supporters) {
    if (!s || typeof s.name !== 'string' || !NAME_RE.test(s.name)) continue;
    if (typeof s.face !== 'string' || s.face.length > 4000 || !FACE_RE.test(s.face)) continue;
    out.push({ name: s.name, face: s.face });
    if (out.length === 60) break;
  }
  return out;
}

const MONEY_RE = /^\d{1,6}(\.\d{1,2})?$/;

/** server-bill.json -> {year, month: 1-12, current, target, percent, currency} or null if anything looks off. */
export function parseBill(json) {
  if (!json || typeof json !== 'object') return null;
  const m = /^(\d{4})-(\d{2})$/.exec(json.month);
  if (!m || +m[2] < 1 || +m[2] > 12) return null;
  if (!MONEY_RE.test(String(json.current)) || !MONEY_RE.test(String(json.target))) return null;
  if (json.currency !== 'USD') return null;
  const current = Number(json.current), target = Number(json.target);
  if (!(target > 0)) return null;
  return { year: +m[1], month: +m[2], current, target, currency: 'USD', percent: Math.max(0, Math.min(100, Math.round((current / target) * 100))) };
}
