export const RANK_ORDER = ['DECKHAND', 'NAVIGATOR', 'CAPTAIN', 'ADMIRAL', 'EMPEROR'];

/**
 * current: a RANK, null (no rank), or 'UNKNOWN_HAS_RANK' (lookup failed but the player said they have one).
 * The cancel step is required whenever the player may already be paying for a rank that this buy doesn't stop.
 * pass: a one-off pass (90 days) instead of the monthly rank. On the same rank it adds its days at the end.
 * 'lifetime': the rank for good. The server keeps it apart from paid time, so nothing is converted.
 */
export function decide(current, target, pass = false) {
  const t = RANK_ORDER.indexOf(target);
  if (t < 0) throw new Error('unknown target rank');
  if (current === null) return { state: 'new', needsCancel: false };
  if (pass === 'lifetime') {
    return { state: RANK_ORDER.indexOf(current) > t ? 'lifetime-under' : 'lifetime', needsCancel: true };
  }
  if (current === 'UNKNOWN_HAS_RANK') return { state: 'switch', needsCancel: true };
  const c = RANK_ORDER.indexOf(current);
  if (c < 0) return { state: 'switch', needsCancel: true };
  if (c === t) return pass ? { state: 'extend', needsCancel: true } : { state: 'same', needsCancel: false };
  return { state: t > c ? 'upgrade' : 'downgrade', needsCancel: true };
}
