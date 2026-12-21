// The rank titles players wear next to their names, ported from auth store/Titles (1.15.64). Pure, unit-tested.
// Admiral and Emperor subscribers get the animated title; the other ranks show their tag in the rank colour.
export const CYCLE_MS = 3000;

export const TITLES = Object.freeze({
  DECKHAND:  { symbol: '\u2693', word: 'DECKHAND',  legacy: 0xaaaaaa, stops: [0x7a7a7a, 0xe6e6e6], animated: false },
  NAVIGATOR: { symbol: '\u2708', word: 'NAVIGATOR', legacy: 0xffaa00, stops: [0xff9a00, 0xffe070], animated: false },
  CAPTAIN:   { symbol: '\u2699', word: 'CAPTAIN',   legacy: 0x55ffff, stops: [0x55ffff, 0x3d7bff], animated: false },
  ADMIRAL:   { symbol: '\u265b', word: 'ADMIRAL',   legacy: 0xff55ff, stops: [0xff55ff, 0x9b4dff], animated: true },
  EMPEROR:   { symbol: '\u2654', word: 'EMPEROR',   legacy: 0xffffff, stops: [0xffffff, 0xff5555], animated: true, emperor: true },
});

export const titleText = (t) => `${t.symbol} ${t.word}`;

/** Titles.at: linear across the stops, rounded per channel like the server. */
export function at(stops, m) {
  if (stops.length === 1) return stops[0];
  const x = Math.max(0, Math.min(1, m)) * (stops.length - 1);
  const a = Math.min(Math.floor(x), stops.length - 2), f = x - a;
  const c0 = stops[a], c1 = stops[a + 1];
  const ch = (s) => Math.round(((c0 >> s) & 255) + (((c1 >> s) & 255) - ((c0 >> s) & 255)) * f);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Titles.frame(Title, now): one colour per character of "SYMBOL WORD". */
export function frame(t, nowMs) {
  const text = titleText(t), n = text.length;
  const phase = (((nowMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS) / CYCLE_MS;
  const out = [];
  if (t.emperor) {
    const flip = phase < 0.5 ? 0 : 1;
    for (let i = 0; i < n; i++) out.push(i < 2 ? 0xffffff : t.stops[(i + flip) % 2]);
    return out;
  }
  for (let i = 0; i < n; i++) {
    let u = (i / Math.max(1, n - 1)) * 0.6 + phase;     // 60% of the gradient visible at once
    u -= Math.floor(u);
    out.push(at(t.stops, u < 0.5 ? u * 2 : (1 - u) * 2));   // mirrored, no seam
  }
  return out;
}

/** What a monthly subscriber shows: animated for Admiral/Emperor, the flat rank colour otherwise. */
export function subscriberColours(t, nowMs) {
  return t.animated ? frame(t, nowMs) : Array(titleText(t).length).fill(t.legacy);
}
