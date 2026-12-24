// Live DOOM preview, like the in-game /shop preview: a player in the DOOM skin, the DOOM title and name sliding
// through the same greens as the server, and the aura:doom particles.
// Ported 1:1 from the game code:
//   auth  store/Titles.frame(stops, length, now): 3 s cycle, per-letter phase offset 0.6, ping-pong across the stops
//   Core  cosmetics/ParticleFx "aura:doom": rune ring of 6 dust points (0.75 out, turning at 0.06 rad/tick),
//         rising green flame (35%), two motes orbiting at hand height every 2nd tick, the odd happy-villager spark
//   auth  cosmetics/fx/FxPatterns "aura:doom" and "trail:doom" (1.15.88): what the server draws on top, for everyone
//         shortcut: the sorcery swirls and lost souls are left out, they need sprites the sheet does not have
//   vanilla DustParticle / Particle maths for how each dust moves, grows in, shrinks and dies (20 ticks a second)
import { chain, rotate, scale, translate } from './mcmodel.js?v=0';
import { loadPlayer } from './player.js?v=0';
import { STAR, rgb, reserve, dustShade, blit } from './dust.js?v=626f256364';

export const DOOM_STOPS = [0x0b6e0b, 0x39ff14, 0xa8ff60];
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
  if (el.childElementCount !== text.length || el.dataset.text !== text) {
    // U+FE0E asks for the plain text glyph, so the skull is coloured by the gradient like in game, not a colour emoji
    el.replaceChildren(...[...text].map((ch) => { const s = document.createElement('span'); s.textContent = ch === '☠' ? '☠︎' : ch; return s; }));
    el.dataset.text = text;
  }
  const cols = frame(DOOM_STOPS, text.length, now);
  [...el.children].forEach((s, i) => { s.style.color = `#${cols[i].toString(16).padStart(6, '0')}`; });
}

// ---- vanilla particles, in 3D ----
const rand = Math.random;
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const SHADES = 8;
const GREEN = 0x39ff14, DARK = 0x0b6e0b, LIME = 0xa8ff60, BLACK = 0x050805, GLOW = 0.85;
const dustRows = new Map([GREEN, DARK, LIME, BLACK].map((c) => [c, reserve(SHADES, () => dustShade(rgb(c)))]));
const glintRow = reserve(1, () => [95, 255, 95]), scrapeRow = reserve(1, () => [92, 190, 160]);
const smokeRow = reserve(4, (i) => [22 + i * 12, 22 + i * 12, 22 + i * 12]);
class Dust {
  constructor(x, y, z, xa, ya, za, colour, scale) {
    this.x = this.xo = x; this.y = this.yo = y; this.z = this.zo = z;
    let xd = xa + (rand() * 2 - 1) * 0.4, yd = ya + (rand() * 2 - 1) * 0.4, zd = za + (rand() * 2 - 1) * 0.4;
    const f = (rand() + rand() + 1) * 0.15, d = Math.hypot(xd, yd, zd) || 1;
    this.xd = (xd / d) * f * 0.4 * 0.1; this.yd = ((yd / d) * f * 0.4 + 0.1) * 0.1; this.zd = (zd / d) * f * 0.4 * 0.1;
    this.base = dustRows.get(colour) + Math.floor(rand() * SHADES);
    this.quad = 0.1 * (rand() * 0.5 + 0.5) * 2 * 0.75 * scale;
    this.life = Math.max(1, Math.floor(Math.floor(8 / (rand() * 0.8 + 0.2)) * scale));
    this.age = 0; this.friction = 0.96;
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
  row() { return this.base; }
}
class Spark extends Dust {          // happy_villager (SuspendedTownParticle): a green glint that hangs in the air
  constructor(x, y, z) {
    super(x, y, z, 0, 0, 0, GREEN, 1);
    this.xd = this.yd = this.zd = 0;
    this.quad = 0.1 * (rand() * 0.5 + 0.5) * 2 * (rand() * 0.6 + 0.5);
    this.life = Math.floor(20 / (rand() * 0.8 + 0.2));
    this.base = glintRow;
  }
  size() { return this.quad; }
  frame() { return STAR; }
}

class Smoke extends Dust {          // large_smoke: dark, rises on its own
  constructor(x, y, z) {
    super(x, y, z, 0, 0, 0, BLACK, 2);
    this.xd = this.zd = 0; this.yd = 0.02;
    this.base = smokeRow + Math.floor(rand() * 4);
  }
  tick() { this.yd += 0.004; return super.tick(); }
}

// One server packet: n particles, scattered (gaussian) around a point.
const burst = (parts, n, make, x, y, z, dx, dy, dz) => {
  for (let i = 0; i < n; i++) parts.push(make(x + gauss() * dx, y + gauss() * dy, z + gauss() * dz));
};
const glow = (x, y, z) => new Dust(x, y, z, 0, 0, 0, GREEN, GLOW);
const smoke = (x, y, z) => new Smoke(x, y, z);
const spark = (x, y, z) => new Spark(x, y, z);
const scrape = (x, y, z) => { const p = new Spark(x, y, z); p.base = scrapeRow; return p; };

// ---- server FxPatterns "aura:doom", every 4 ticks: rune circle, two flames walking round it, sparks, smoke ----
function serverAura(t, parts) {
  if (t % 4) return;
  const n = t / 4, ns = n % 2 === 0;
  for (const k of [-1, 1]) {
    burst(parts, 24, glow, ns ? 0 : 1.5 * k, 0.05, ns ? 1.5 * k : 0, ns ? 0.42 : 0, 0, ns ? 0 : 0.42);
    const a = (Math.PI / 4) * (n % 8) * 3 + (k > 0 ? Math.PI : 0);
    burst(parts, 40, glow, Math.cos(a) * 1.4, 0.55, Math.sin(a) * 1.4, 0.07, 0.4, 0.07);
  }
  if (n % 4 === 0) burst(parts, 8, spark, 0, 0.7, 0, 0.8, 0.4, 0.8);
  else if (n % 4 === 2) burst(parts, 10, scrape, 0, 0.7, 0, 0.7, 0.45, 0.7);
  else if (n % 4 === 1) burst(parts, 4, smoke, 0, 0.05, 0, 0.8, 0, 0.8);
}

// ---- server FxPatterns "trail:doom", every 2 ticks, 0.35 behind him: a flame under each foot, glow, sparks, smoke ----
function serverTrail(t, parts) {
  if (t % 2) return;
  const step = t / 2, foot = step % 2 ? 1 : -1, back = -0.35;
  burst(parts, 30, glow, 0.4 * foot, 0.4, back, 0.07, 0.32, 0.07);
  burst(parts, 14, glow, 0, 0.04, back, 0.4, 0, 0.4);
  burst(parts, 5, scrape, 0, 0.35, back, 0.4, 0.3, 0.4);
  if (step % 2 === 0) burst(parts, 2, smoke, 0, 0.15, back, 0.15, 0.05, 0.15);
}

// ---- Core ParticleFx "aura:doom", one game tick (density 1, third person) ----
function auraTick(t, parts) {
  const spin = t * 0.06;
  if (rand() < 0.8) {
    const k = t % 6, a = spin + k * (Math.PI / 3);
    parts.push(new Dust(Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75, 0, 0, 0, k % 2 === 0 ? GREEN : DARK, 0.7));
  }
  if (rand() < 0.35) {
    const a = rand() * Math.PI * 2, rr = 0.35 + rand() * 0.25;
    parts.push(new Dust(Math.cos(a) * rr, 0.1 + rand() * 0.4, Math.sin(a) * rr, 0, 0.04, 0, rand() < 0.5 ? LIME : GREEN, 0.5));
  }
  if (t % 2 === 0) {
    for (let i = 0; i < 2; i++) {
      const a = -spin * 2 + i * Math.PI;
      parts.push(new Dust(Math.cos(a) * 0.55, H * 0.55, Math.sin(a) * 0.55, 0, 0, 0, GREEN, 0.55));
    }
  }
  if (rand() < 0.02) parts.push(new Spark((rand() - 0.5) * 0.8, H * 0.6, (rand() - 0.5) * 0.8));
}

// ---- the walking player: he walks on the spot of the canvas, the world (and the dust he leaves in it) moves past ----
const WALK = 4.317 / 20;                           // vanilla walking speed, blocks a tick
const SWING = Math.min(1, WALK * 4);               // WalkAnimationState: how hard the limbs swing at that speed
const PITCH = 12;                                  // degrees the camera looks down
const DRIFT = 0.012;                               // idle turntable, degrees per ms

export async function startDoomPreview(root) {
  const view = root.querySelector('.doom-view'), canvas = view.querySelector('canvas');
  const plate = view.querySelector('.plate'), title = root.querySelector('.plate-title'), nameEl = root.querySelector('.plate-name');
  const input = document.getElementById('doom-name');
  const drawPlayer = await loadPlayer('data/models/aero/entity/player_wide.json', 'img/textures/aero/entity/doom_skin.png');
  const g = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const fit = () => {
    dpr = Math.min(2, devicePixelRatio || 1); W = view.clientWidth; H = view.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  };
  fit();
  new ResizeObserver(fit).observe(view);

  // aim is where the camera should point, yaw follows it a little behind, so a drag feels smooth and glides out
  let aim = 125, yaw = aim, speed = DRIFT, drag = null, lastInput = -1e9;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: e.timeStamp }; speed = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const d = (e.clientX - drag.x) * 0.6;
    aim += d;
    speed = Math.max(-0.4, Math.min(0.4, d / Math.max(4, e.timeStamp - drag.t)));
    drag = { x: e.clientX, t: e.timeStamp };
  });
  const drop = () => { drag = null; lastInput = performance.now(); };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  let t = 0, acc = 0, prev = 0, parts = [], painted = -1e9;
  // One game tick at player position z (he walks towards +z). Dust is left where it was made, like in the world.
  const tick = () => {
    const z = ++t * WALK, made = [];
    auraTick(t, made); serverAura(t, made); serverTrail(t, made);
    for (const p of made) { p.z += z; p.zo += z; }
    parts = parts.concat(made).filter((p) => p.tick());
  };

  const draw = (now) => {
    const pt = acc / TICK_MS, walked = (t - 1 + pt) * WALK;
    const unit = H / 52;                                          // px per model unit: he fits under the name plate, the circle on the floor
    // keep the trail in shot: the player stands off centre, away from where it streams
    const m0 = chain(scale(unit, -unit, unit), rotate('x', PITCH), rotate('y', yaw), translate(-8, 0, -8));
    const shift = m0[8] / unit * Math.min(W * 0.2, 130);
    const m = chain(translate(W / 2 + shift, H - 50, 0), m0);
    const at = (x, y, z) => { const ux = 8 + x * 16, uy = y * 16, uz = 8 + z * 16; return [0, 1, 2].map((i) => m[i] * ux + m[4 + i] * uy + m[8 + i] * uz + m[12 + i]); };

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const [fx, fy, feet] = at(0, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.38)';                              // the round shadow under every entity
    g.beginPath(); g.ellipse(fx, fy, 8 * unit, 8 * unit * Math.sin((PITCH * Math.PI) / 180), 0, 0, Math.PI * 2); g.fill();

    g.imageSmoothingEnabled = false;
    const front = [];
    const speck = (p, x, y) => { const px = p.size(pt) * 32 * unit; if (px >= 0.5) blit(g, p.row(pt), p.frame(), x, y, px); };
    for (const p of parts) {
      const [x, y, z] = at(p.xo + (p.x - p.xo) * pt, p.yo + (p.y - p.yo) * pt, p.zo + (p.z - p.zo) * pt - walked);
      if (z >= feet) front.push([p, x, y]); else speck(p, x, y);
    }
    drawPlayer(g, m, { swing: (t + pt) * SWING, amount: SWING, age: t + pt });
    for (const f of front) speck(...f);

    plate.style.transform = `translateX(${shift.toFixed(2)}px)`;
    if (now - painted >= 33) {
      painted = now;
      paint(title, '\u2620 DOOM', now);                          // Titles DOOM text, 6 characters like the server
      paint(nameEl, (input && input.value.trim()) || 'Doombringer', now);
    }
  };

  for (let i = 0; i < 40; i++) tick();                            // start with the trail already behind him
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(0); return; }
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = prev ? Math.min(100, now - prev) : 0;
    prev = now;
    if (!visible) return;
    for (acc += dt; acc >= TICK_MS; acc -= TICK_MS) tick();
    if (!drag) {
      const rest = now - lastInput > 1500 ? DRIFT : 0;            // let go: it glides to a stop, then drifts round again
      speed += (rest - speed) * (1 - Math.exp(-dt / 350));
      aim += speed * dt;
    }
    yaw += (aim - yaw) * (1 - Math.exp(-dt / 60));
    draw(now);
  };
  requestAnimationFrame(loop);
}

// ---- ambient DOOM magic around a panel or tile: green, dark green and black dust rising off its edges ----
const MAGIC = [[GREEN, 0.45], [DARK, 0.35], [BLACK, 0.2]];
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
  let parts = [], acc = 0, prev = 0, visible = true, W = 0, Hh = 0, dpr = 1;
  const size = () => {
    dpr = Math.min(1.5, devicePixelRatio || 1);        // enough for the dust to glide between pixels
    W = host.clientWidth + PAD * 2; Hh = host.clientHeight + PAD * 2;
    c.width = Math.round(W * dpr); c.height = Math.round(Hh * dpr);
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
    requestAnimationFrame(loop);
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
        blit(ctx, p.row(pt), p.frame(), x, y, px);
      }
    }
  };
  requestAnimationFrame(loop);
}
