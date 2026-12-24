// The game's particle sprites, tinted ONCE into one sheet. Tinting every speck on every frame (draw, multiply, mask,
// copy) stalled the browser: 80% of the DOOM page's time. Drawing from a sheet that never changes is one cheap copy.
const S = 8, STAR = 8;                 // sprite size; columns 0-7 are generic_0..7, column 8 is the villager glint
const rows = [];                       // one [r, g, b] per row of the sheet
let sheet = null;

export const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Reserves n rows made by make(i) -> [r, g, b]. Call while a module loads, before the first blit. Returns the first row. */
export function reserve(n, make) {
  const first = rows.length;
  for (let i = 0; i < n; i++) rows.push(make(i).map(Math.round));
  return first;
}

/** Vanilla dust varies its colour per speck: (0.8..1 per channel) x (0.6..1 overall). */
export const dustShade = ([r, g, b]) => {
  const k = Math.random() * 0.4 + 0.6;
  return [r, g, b].map((c) => (Math.random() * 0.2 + 0.8) * c * k);
};

function build() {
  const mask = document.createElement('canvas');
  mask.width = S * 9; mask.height = S;
  const m = mask.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const r = 0.5 + i * 0.5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4);
      // ragged like the game's own sprites: whole discs look like bubbles once there are hundreds of them
      if (d <= r && (i < 2 || (x * 7 + y * 13 + x * y * 5 + i * 3) % 9 > 3)) { m.fillStyle = d > r - 1 && i > 1 ? '#c8c8c8' : '#fff'; m.fillRect(i * S + x, y, 1, 1); }
    }
  }
  m.fillStyle = '#fff';
  m.fillRect(STAR * S + 3, 0, 1, 7); m.fillRect(STAR * S, 3, 7, 1); m.fillRect(STAR * S + 2, 2, 3, 3);   // a thin four-pointed star

  sheet = document.createElement('canvas');
  sheet.width = mask.width; sheet.height = rows.length * S;
  const g = sheet.getContext('2d');
  rows.forEach((_, i) => g.drawImage(mask, 0, i * S));
  g.globalCompositeOperation = 'multiply';
  rows.forEach((c, i) => { g.fillStyle = `rgb(${c.join(',')})`; g.fillRect(0, i * S, sheet.width, S); });
  g.globalCompositeOperation = 'destination-in';
  const keep = document.createElement('canvas');
  keep.width = sheet.width; keep.height = sheet.height;
  const kg = keep.getContext('2d');
  rows.forEach((_, i) => kg.drawImage(mask, 0, i * S));
  g.drawImage(keep, 0, 0);
}

/** Draws sprite column (0-7, or STAR) of a row, centred on x,y, size px wide. */
export function blit(ctx, row, column, x, y, size) {
  if (!sheet) build();
  ctx.drawImage(sheet, column * S, row * S, S, S, x - size / 2, y - size / 2, size, size);
}
export { STAR };
