// When the DOOM pack comes off the store, and the countdown text for its Limited time tag. Pure.
export const ENDS = Date.UTC(2027, 0, 31, 23, 59);     // Tebex "Remove From Webstore After" (package 7896960)

/** "40 days left", "1 day left", "5 hours left" until the pack comes off the store. */
export function timeLeft(now = Date.now()) {
  const ms = ENDS - now;
  if (ms <= 0) return 'ending now';
  const days = Math.floor(ms / 86400000);
  if (days >= 1) return `${days} ${days === 1 ? 'day' : 'days'} left`;
  const hours = Math.max(1, Math.floor(ms / 3600000));
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} left`;
}

