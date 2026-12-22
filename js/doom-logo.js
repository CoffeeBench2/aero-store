// The DOOM logo (img/doom-logo.webp, cut from an in-game shot) with its letters sliding through the greens like the
// title in game. The picture stays as the fallback: no canvas, reduced motion, or the picture not loading.
import { DOOM_STOPS, frame } from './doom-preview.js?v=0';

const STEP_MS = 33;

/** Where each letter starts and ends: runs of columns that hold ink, split by the empty ones. Pure, unit-tested. */
export function letters(alpha, width, height, min = 40) {
  const out = [];
  let from = -1;
  for (let x = 0; x <= width; x++) {
    let ink = false;
    for (let y = 0; x < width && y < height && !ink; y++) ink = alpha[(y * width + x) * 4 + 3] > min;
    if (ink && from < 0) from = x;
    if (!ink && from >= 0) { out.push([from, x]); from = -1; }
  }
  return out;
}

export async function animateLogo(img) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.className = img.className;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', img.alt);
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0);
  const cuts = letters(g.getImageData(0, 0, w, h).data, w, h);
  if (cuts.length !== 5) return;                                  // skull, D, O, O, M: anything else is another picture
  let last = 0, visible = true;
  const draw = (now) => {
    const cols = frame(DOOM_STOPS, 6, now);                       // "☠ DOOM": six characters, the second is the space
    g.globalCompositeOperation = 'copy';
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const fill = g.createLinearGradient(0, 0, w, 0);
    cuts.forEach(([a, b], i) => {
      const c = `#${cols[i ? i + 1 : 0].toString(16).padStart(6, '0')}`;
      const l = i ? (cuts[i - 1][1] + a) / 2 : 0, r = i < 4 ? (b + cuts[i + 1][0]) / 2 : w;
      fill.addColorStop(l / w, c);
      fill.addColorStop(r / w, c);
    });
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
  };
  draw(performance.now());
  img.replaceWith(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (!visible || now - last < STEP_MS) return;
    last = now;
    draw(now);
  };
  requestAnimationFrame(loop);
}
