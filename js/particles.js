// Cursor particles that move exactly like the game's: vanilla Particle, DustParticle and ExplodeParticle ("poof")
// maths, ticked at 20 per second and drawn between ticks the way the client interpolates.
// Moving the mouse leaves our Spilled Beans trail (coffee dust, 2 per tick); clicking makes a poof.
// Sprites follow the game's generic_0..7 sequence (a dot growing to a full blob), drawn here pixel by pixel.

import { rgb, reserve, dustShade, blit } from './dust.js?v=bbc0342cc2';

const TICK_MS = 50;
const BLOCK = 56;                    // screen pixels per block
const MAX = 400;
const SHADES = 8;
const BEANS = reserve(SHADES, () => dustShade(rgb(0x4b2e1e)));   // Spilled Beans colour (CosmeticCatalog trail:espresso)
const POOF = reserve(SHADES, () => Array(3).fill((Math.random() * 0.3 + 0.7) * 255));

const rand = Math.random;
const gauss = () => { let u = 0; while (!u) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };

class Particle {
  // Particle(level, x, y, z, xa, ya, za): random spread, normalised to a small speed, +0.1 up
  constructor(x, y, xa, ya, za, withSpeed) {
    this.x = this.xo = x; this.y = this.yo = y;
    this.age = 0; this.gravity = 0; this.friction = 0.98; this.alpha = 1;
    this.lifetime = Math.floor(4 / (rand() * 0.9 + 0.1));
    this.quadSize = 0.1 * (rand() * 0.5 + 0.5) * 2;
    if (withSpeed) {
      let xd = xa + (rand() * 2 - 1) * 0.4, yd = ya + (rand() * 2 - 1) * 0.4, zd = za + (rand() * 2 - 1) * 0.4;
      const f = (rand() + rand() + 1) * 0.15, d = Math.hypot(xd, yd, zd) || 1;
      this.xd = (xd / d) * f * 0.4; this.yd = (yd / d) * f * 0.4 + 0.1; this.zd = (zd / d) * f * 0.4;
    } else {
      this.xd = this.yd = this.zd = 0;
    }
  }
  tick() {
    this.xo = this.x; this.yo = this.y;
    if (this.age++ >= this.lifetime) return false;
    this.yd -= 0.04 * this.gravity;
    this.x += this.xd; this.y += this.yd;
    this.xd *= this.friction; this.yd *= this.friction; this.zd *= this.friction;
    return true;
  }
  size() { return this.quadSize; }
  sprite() { return Math.min(7, Math.floor((this.age * 7) / Math.max(1, this.lifetime))); }
}

class DustParticle extends Particle {
  constructor(x, y, xa, ya, za, rows, scale) {
    super(x, y, xa, ya, za, true);
    this.friction = 0.96;
    this.xd *= 0.1; this.yd *= 0.1; this.zd *= 0.1;
    this.row = rows + Math.floor(rand() * SHADES);
    this.quadSize *= 0.75 * scale;
    this.lifetime = Math.max(1, Math.floor(Math.floor(8 / (rand() * 0.8 + 0.2)) * scale));
  }
  tick() {
    const y0 = this.y, alive = super.tick();
    if (this.y === y0) { this.xd *= 1.1; this.zd *= 1.1; }          // speedUpWhenYMotionIsBlocked
    return alive;
  }
  size(pt) { return this.quadSize * Math.min(1, Math.max(0, ((this.age + pt) / this.lifetime) * 32)); }
  // dust.json lists generic_7 .. generic_0: it starts as the full blob and shrinks
  sprite() { return 7 - Math.min(7, Math.floor((this.age * 7) / Math.max(1, this.lifetime))); }
}

class PoofParticle extends Particle {
  constructor(x, y, xa, ya, za) {
    super(x, y, 0, 0, 0, false);
    this.gravity = -0.1; this.friction = 0.9;
    this.xd = xa + (rand() * 2 - 1) * 0.05; this.yd = ya + (rand() * 2 - 1) * 0.05; this.zd = za + (rand() * 2 - 1) * 0.05;
    this.row = POOF + Math.floor(rand() * SHADES);
    this.quadSize = 0.1 * (rand() * rand() * 6 + 1);
    this.lifetime = Math.floor(16 / (rand() * 0.8 + 0.2)) + 2;
  }
}

export function startParticles() {
  const canvas = document.getElementById('particles');
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(pointer: fine)').matches) { canvas.remove(); return; }
  const ctx = canvas.getContext('2d');
  let parts = [], mouse = null, last = null, acc = 0, prev = 0, running = false;
  // the loop only runs while there is something to draw: this canvas covers the whole window
  const wake = () => { if (!running) { running = true; prev = 0; requestAnimationFrame(frame); } };

  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse = { x: e.clientX / BLOCK, y: -e.clientY / BLOCK }; wake(); } });
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    const x = e.clientX / BLOCK, y = -e.clientY / BLOCK;
    // like a mob's death poof: 20 puffs with small gaussian speeds
    for (let i = 0; i < 20; i++) parts.push(new PoofParticle(x + (rand() - 0.5) * 0.3, y + (rand() - 0.5) * 0.3, gauss() * 0.02, gauss() * 0.02 + 0.03, gauss() * 0.02));
    wake();
  });
  document.addEventListener('pointerleave', () => { mouse = null; last = null; });

  const gameTick = () => {
    if (mouse && last && (mouse.x !== last.x || mouse.y !== last.y)) {
      // trail:espresso = dust(0x4B2E1E, scale 0.9), 2 per tick, spread 0.15
      for (let i = 0; i < 2; i++) {
        parts.push(new DustParticle(mouse.x + gauss() * 0.15, mouse.y + gauss() * 0.15, 0, 0, 0, BEANS, 0.9));
      }
    }
    last = mouse && { ...mouse };
    parts = parts.filter((p) => p.tick());
    if (parts.length > MAX) parts.splice(0, parts.length - MAX);
  };

  const frame = (t) => {
    acc += prev ? Math.min(250, t - prev) : 0;
    prev = t;
    while (acc >= TICK_MS) { gameTick(); acc -= TICK_MS; }
    const pt = acc / TICK_MS;                                  // partial tick, like the client's render lerp
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      const s = p.size(pt) * 2 * BLOCK;                        // quad is +-quadSize around the centre
      if (s < 0.5) continue;
      const x = (p.xo + (p.x - p.xo) * pt) * BLOCK, y = -(p.yo + (p.y - p.yo) * pt) * BLOCK;
      blit(ctx, p.row, p.sprite(), x, y, s);
    }
    const still = !mouse || (last && mouse.x === last.x && mouse.y === last.y);
    if (parts.length || !still) requestAnimationFrame(frame);
    else running = false;                                      // canvas was just cleared; sleep until the mouse moves
  };
}
