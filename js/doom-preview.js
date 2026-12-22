// Live DOOM preview, like the in-game /shop preview: a player in the DOOM skin, the DOOM title and name sliding
// through the same greens as the server, and the aura:doom particles.
// Ported 1:1 from the game code:
//   auth  store/Titles.frame(stops, length, now): 3 s cycle, per-letter phase offset 0.6, ping-pong across the stops
//   Core  cosmetics/ParticleFx "aura:doom": rune ring of 6 dust points (0.75 out, turning at 0.06 rad/tick),
//         rising green flame (35%), two motes orbiting at hand height every 2nd tick, the odd happy-villager spark
//   vanilla DustParticle / Particle maths for how each dust moves, grows in, shrinks and dies (20 ticks a second)
import { createModelView } from './model3d.js?v=a57cba68d9';

const DOOM_STOPS = [0x0b6e0b, 0x39ff14, 0xa8ff60];
const CYCLE_MS = 3000;
const H = 1.8;                     // player height in blocks
const TICK_MS = 50;

// ---- auth Titles.frame / Titles.at ----
function at(stops, m) {
  if (stops.length === 1) return stops[0];
  const x = Math.max(0, Math.min(1, m)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
  const a = stops[i], b = stops[i + 1];
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * f);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
export function frame(stops, length, nowMs) {
  const out = [];
  const phase = (((nowMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS) / CYCLE_MS;
  for (let i = 0; i < length; i++) {
    let u = (i / Math.max(1, length - 1)) * 0.6 + phase;
    u -= Math.floor(u);
    out.push(at(stops, u < 0.5 ? u * 2 : (1 - u) * 2));
  }
  return out;
}

function paint(el, text, now) {
  const cols = frame(DOOM_STOPS, text.length, now);
  if (el.childElementCount !== text.length || el.dataset.text !== text) {
    // U+FE0E asks for the plain text glyph, so the skull is coloured by the gradient like in game, not a colour emoji
    el.replaceChildren(...[...text].map((ch) => { const s = document.createElement('span'); s.textContent = ch === '☠' ? '☠︎' : ch; return s; }));
    el.dataset.text = text;
  }
  [...el.children].forEach((s, i) => { s.style.color = `#${cols[i].toString(16).padStart(6, '0')}`; });
}

// ---- vanilla particles, in 3D ----
const rand = Math.random;
class Dust {
  constructor(x, y, z, xa, ya, za, rgb, scale) {
    this.x = this.xo = x; this.y = this.yo = y; this.z = this.zo = z;
    let xd = xa + (rand() * 2 - 1) * 0.4, yd = ya + (rand() * 2 - 1) * 0.4, zd = za + (rand() * 2 - 1) * 0.4;
    const f = (rand() + rand() + 1) * 0.15, d = Math.hypot(xd, yd, zd) || 1;
    this.xd = (xd / d) * f * 0.4 * 0.1; this.yd = ((yd / d) * f * 0.4 + 0.1) * 0.1; this.zd = (zd / d) * f * 0.4 * 0.1;
    const k = rand() * 0.4 + 0.6;
    this.rgb = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255].map((c) => Math.round((rand() * 0.2 + 0.8) * c * k));
    this.quad = 0.1 * (rand() * 0.5 + 0.5) * 2 * 0.75 * scale;
    this.life = Math.max(1, Math.floor(Math.floor(8 / (rand() * 0.8 + 0.2)) * scale));
    this.age = 0; this.friction = 0.96; this.spark = false;
  }
  tick() {
    this.xo = this.x; this.yo = this.y; this.zo = this.z;
    if (this.age++ >= this.life) return false;
    this.x += this.xd; this.y += this.yd; this.z += this.zd;
    this.xd *= this.friction; this.yd *= this.friction; this.zd *= this.friction;
    return true;
  }
  size(pt) { return this.quad * Math.min(1, Math.max(0, ((this.age + pt) / this.life) * 32)); }
  frame() { return 7 - Math.min(7, Math.floor((this.age * 7) / this.life)); }   // dust: generic_7 -> generic_0
  colour() { return this.rgb; }
}
// vanilla dust_color_transition: the colour slides from one to the other over the particle's life
class FadeDust extends Dust {
  constructor(x, y, z, from, to, scale) {
    super(x, y, z, 0, 0, 0, from, scale);
    this.to = [(to >> 16) & 255, (to >> 8) & 255, to & 255];
  }
  colour(pt) {
    const f = Math.min(1, (this.age + pt) / this.life);
    return this.rgb.map((c, i) => Math.round(c + (this.to[i] - c) * f));
  }
}
class Spark extends Dust {          // happy_villager: a green glint that drifts up and fades
  constructor(x, y, z) {
    super(x, y, z, 0, 0.02, 0, 0x5fff5f, 1);
    this.xd = 0; this.zd = 0; this.yd = 0.02; this.friction = 1;
    this.quad = 0.1 * (rand() * 0.5 + 0.5) * 2; this.life = 20 + Math.floor(rand() * 20);
    this.rgb = [95, 255, 95]; this.spark = true;
  }
  size() { return this.quad; }
  frame() { return 7; }
}

// generic_0..7 sprites (white, tinted per particle)
const SPRITES = Array.from({ length: 8 }, (_, i) => {
  const c = document.createElement('canvas'); c.width = c.height = 8;
  const g = c.getContext('2d'); const r = 0.5 + i * 0.5;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4);
    if (d <= r) { g.fillStyle = d > r - 1 && i > 1 ? '#c8c8c8' : '#fff'; g.fillRect(x, y, 1, 1); }
  }
  return c;
});
const STAR = (() => {                 // a small plus-shaped glint for the villager spark
  const c = document.createElement('canvas'); c.width = c.height = 8;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.fillRect(3, 1, 2, 6); g.fillRect(1, 3, 6, 2);
  return c;
})();

// ---- Core ParticleFx "aura:doom", one game tick (density 1, third person) ----
function auraTick(t, parts) {
  const spin = t * 0.06;
  if (rand() < 0.8) {
    const k = t % 6, a = spin + k * (Math.PI / 3);
    parts.push(new Dust(Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75, 0, 0, 0, k % 2 === 0 ? 0x39ff14 : 0x0b6e0b, 0.7));
  }
  if (rand() < 0.35) {
    const a = rand() * Math.PI * 2, rr = 0.35 + rand() * 0.25;
    parts.push(new Dust(Math.cos(a) * rr, 0.1 + rand() * 0.4, Math.sin(a) * rr, 0, 0.04, 0, rand() < 0.5 ? 0xa8ff60 : 0x39ff14, 0.5));
  }
  if (t % 2 === 0) {
    for (let i = 0; i < 2; i++) {
      const a = -spin * 2 + i * Math.PI;
      parts.push(new Dust(Math.cos(a) * 0.55, H * 0.55, Math.sin(a) * 0.55, 0, 0, 0, 0x39ff14, 0.55));
    }
  }
  if (rand() < 0.02) parts.push(new Spark((rand() - 0.5) * 0.8, H * 0.6, (rand() - 0.5) * 0.8));
  // trail:doom (auth CosmeticCatalog): dust fading green -> black, 3 every 3 ticks, spread 0.2, at the heels
  if (t % 3 === 0) {
    for (let i = 0; i < 3; i++) parts.push(new FadeDust((rand() - 0.5) * 0.4, 0.1 + rand() * 0.1, (rand() - 0.5) * 0.4, 0x39ff14, 0x050805, 1.0));
  }
}

export async function startDoomPreview(root) {
  const stage = root.querySelector('.doom-stage');
  const back = root.querySelector('.doom-fx.back'), front = root.querySelector('.doom-fx.front');
  const title = root.querySelector('.plate-title'), nameEl = root.querySelector('.plate-name');
  const input = document.getElementById('doom-name');
  const view = await createModelView(stage);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = 0.42;                          // the model's display scale (player_wide.json display.gui)

  let yaw = 200, pitch = -10, dragging = null, lastInput = 0, t = 0, acc = 0, prev = 0, parts = [];
  stage.addEventListener('pointerdown', (e) => { dragging = e.clientX; lastInput = performance.now(); stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (dragging === null) return; yaw += (e.clientX - dragging) * 0.6; dragging = e.clientX; lastInput = performance.now(); });
  stage.addEventListener('pointerup', () => { dragging = null; });

  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of [back, front]) { c.width = view.size * dpr; c.height = view.size * dpr; }
  const ctxs = [back.getContext('2d'), front.getContext('2d')];
  const tint = document.createElement('canvas'); tint.width = tint.height = 8;
  const tc = tint.getContext('2d');

  const draw = (now) => {
    const m = view.matrix(yaw, pitch, 0);
    view.apply(m);
    paint(title, '☠ DOOM', now);                // Titles DOOM text, 6 characters like the server
    paint(nameEl, (input && input.value.trim()) || 'Doombringer', now);
    const pt = acc / TICK_MS;
    for (const c of ctxs) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, view.size, view.size); c.imageSmoothingEnabled = false; }
    for (const p of parts) {
      // block offsets from the feet -> model units (feet centre = 8,0,8; 16 units a block) -> screen
      const ux = 8 + (p.xo + (p.x - p.xo) * pt) * 16, uy = (p.yo + (p.y - p.yo) * pt) * 16, uz = 8 + (p.zo + (p.z - p.zo) * pt) * 16;
      const sx = m[0] * ux + m[4] * uy + m[8] * uz + m[12], sy = m[1] * ux + m[5] * uy + m[9] * uz + m[13];
      const sz = m[2] * ux + m[6] * uy + m[10] * uz + m[14];
      const px = p.size(pt) * 2 * 16 * view.U * G;
      if (px < 0.5) continue;
      tc.globalCompositeOperation = 'copy';
      tc.drawImage(p.spark ? STAR : SPRITES[p.frame()], 0, 0);
      tc.globalCompositeOperation = 'multiply';
      tc.fillStyle = `rgb(${p.colour(pt).join(',')})`;
      tc.fillRect(0, 0, 8, 8);
      tc.globalCompositeOperation = 'destination-in';
      tc.drawImage(p.spark ? STAR : SPRITES[p.frame()], 0, 0);
      ctxs[sz >= 0 ? 1 : 0].drawImage(tint, view.size / 2 + sx - px / 2, view.size / 2 + sy - px / 2, px, px);
    }
  };

  if (still) { for (let i = 0; i < 40; i++) { auraTick(i, parts); parts = parts.filter((p) => p.tick()); } draw(0); return; }
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const loop = (now) => {
    acc += prev ? Math.min(250, now - prev) : 0;
    prev = now;
    while (acc >= TICK_MS) {
      if (visible) { auraTick(t++, parts); parts = parts.filter((p) => p.tick()); }
      acc -= TICK_MS;
    }
    if (visible) {
      if (dragging === null && now - lastInput > 2500) yaw += 0.25;     // slow turntable when nobody is dragging
      draw(now);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---- ambient DOOM magic around a panel or tile: green, dark green and black dust rising off its edges ----
const MAGIC = [[0x39ff14, 0.45], [0x0b6e0b, 0.35], [0x050805, 0.2]];
const pickMagic = () => { let r = rand(); for (const [c, w] of MAGIC) { if ((r -= w) <= 0) return c; } return MAGIC[0][0]; };

/** Adds a canvas behind host's content and lets DOOM magic rise around it. perTick ~ how thick the aura is. */
export function ambientAura(host, perTick = 3) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const PX = 40;                                     // screen px per block for the dust maths
  const PAD = 18;
  const c = document.createElement('canvas');
  c.className = 'aura-fx';
  c.setAttribute('aria-hidden', 'true');
  host.prepend(c);
  const ctx = c.getContext('2d');
  const tint = document.createElement('canvas'); tint.width = tint.height = 8;
  const tc = tint.getContext('2d');
  let parts = [], acc = 0, prev = 0, visible = true, W = 0, Hh = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = host.clientWidth + PAD * 2; Hh = host.clientHeight + PAD * 2;
    c.width = W * dpr; c.height = Hh * dpr;
  };
  size();
  new ResizeObserver(size).observe(host);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
  const spawn = () => {
    for (let i = 0; i < perTick; i++) {
      // along the bottom edge and up the sides, like magic seeping off the panel
      const side = rand();
      let x, y;
      if (side < 0.5) { x = PAD + rand() * (W - PAD * 2); y = Hh - PAD + (rand() - 0.5) * 8; }
      else { x = side < 0.75 ? PAD + (rand() - 0.5) * 10 : W - PAD + (rand() - 0.5) * 10; y = PAD + rand() * (Hh - PAD * 2); }
      const black = pickMagic();
      const p = new Dust(x / PX, -y / PX, 0, 0, 0.06, 0, black, 0.8 + rand() * 0.7);
      p.life += 10;                                   // a little longer, so it drifts up past the edge
      parts.push(p);
    }
    if (rand() < 0.05) parts.push(new Spark((PAD + rand() * (W - PAD * 2)) / PX, -(PAD + rand() * (Hh - PAD * 2)) / PX, 0));
  };
  const loop = (now) => {
    acc += prev ? Math.min(250, now - prev) : 0;
    prev = now;
    while (acc >= TICK_MS) { if (visible) { spawn(); parts = parts.filter((p) => p.tick()); } acc -= TICK_MS; }
    if (visible) {
      const pt = acc / TICK_MS;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hh);
      ctx.imageSmoothingEnabled = false;
      for (const p of parts) {
        const px = p.size(pt) * 2 * PX;
        if (px < 0.5) continue;
        const x = (p.xo + (p.x - p.xo) * pt) * PX, y = -(p.yo + (p.y - p.yo) * pt) * PX;
        const img = p.spark ? STAR : SPRITES[p.frame()];
        tc.globalCompositeOperation = 'copy'; tc.drawImage(img, 0, 0);
        tc.globalCompositeOperation = 'multiply'; tc.fillStyle = `rgb(${p.rgb.join(',')})`; tc.fillRect(0, 0, 8, 8);
        tc.globalCompositeOperation = 'destination-in'; tc.drawImage(img, 0, 0);
        ctx.drawImage(tint, x - px / 2, y - px / 2, px, px);
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
