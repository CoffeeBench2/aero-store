export const RANK_ORDER = ['DECKHAND', 'NAVIGATOR', 'CAPTAIN', 'ADMIRAL', 'EMPEROR'];

/**
 * current: a RANK, null (no rank), or 'UNKNOWN_HAS_RANK' (lookup failed but the player said they have one).
 * The cancel step is required whenever the player may already be paying for a different rank.
 */
export function decide(current, target) {
  const t = RANK_ORDER.indexOf(target);
  if (t < 0) throw new Error('unknown target rank');
  if (current === null) return { state: 'new', needsCancel: false };
  if (current === 'UNKNOWN_HAS_RANK') return { state: 'switch', needsCancel: true };
  const c = RANK_ORDER.indexOf(current);
  if (c < 0) return { state: 'switch', needsCancel: true };
  if (c === t) return { state: 'same', needsCancel: false };
  return { state: t > c ? 'upgrade' : 'downgrade', needsCancel: true };
}
