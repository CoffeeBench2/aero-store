// Pure input/output checks. Everything from the network or the user is untrusted.
const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const RANKS = new Set(['DECKHAND', 'NAVIGATOR', 'CAPTAIN', 'ADMIRAL', 'EMPEROR']);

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

/** ranks.json -> Map(lowercase name -> RANK). Drops anything that does not match the schema exactly. */
export function parseRanks(json) {
  const out = new Map();
  if (!json || typeof json !== 'object' || json.v !== 1) return out;
  const p = json.players;
  if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
  for (const [name, rank] of Object.entries(p)) {
    if (name === '__proto__' || !NAME_RE.test(name) || name !== name.toLowerCase()) continue;
    if (typeof rank === 'string' && RANKS.has(rank)) out.set(name, rank);
  }
  return out;
}
