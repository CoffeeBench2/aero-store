// Cursor particles that move exactly like the game's: vanilla Particle, DustParticle and ExplodeParticle ("poof")
// maths, ticked at 20 per second and drawn between ticks the way the client interpolates.
// Moving the mouse leaves our Spilled Beans trail (coffee dust, 2 per tick); clicking makes a poof.
// Sprites follow the game's generic_0..7 sequence (a dot growing to a full blob), drawn here pixel by pixel.

const TICK_MS = 50;
const BLOCK = 56;                    // screen pixels per block
const MAX = 400;
const BEANS = [0x4b / 255, 0x2e / 255, 0x1e / 255];   // Spilled Beans colour (CosmeticCatalog trail:espresso)

// generic_0 (1 px dot) .. generic_7 (full 8x8 blob), white, so colour can tint them like the game does
const SPRITES = Array.from({ length: 8 }, (_, i) => {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  const r = 0.5 + i * 0.5;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4);
    if (d <= r) {
      const edge = d > r - 1 && i > 1;
      g.fillStyle = edge ? 'rgb(200,200,200)' : '#fff';
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
});

const rand = Math.random;
const gauss = () => { let u = 0; while (!u) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };

class Particle {
  // Particle(level, x, y, z, xa, ya, za): random spread, normalised to a small speed, +0.1 up
  constructor(x, y, xa, ya, za, withSpeed) {
    this.x = this.xo = x; this.y = this.yo = y;
    this.age = 0; this.gravity = 0; this.friction = 0.98; this.alpha = 1;
    this.lifetime = Math.floor(4 / (rand() * 0.9 + 0.1));
    this.quadSize = 0.1 * (rand() * 0.5 + 0.5) * 2;
    this.r = this.g = this.b = 1;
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
  sprite() { return SPRITES[Math.min(7, Math.floor((this.age * 7) / Math.max(1, this.lifetime)))]; }
}

class DustParticle extends Particle {
  constructor(x, y, xa, ya, za, [cr, cg, cb], scale) {
    super(x, y, xa, ya, za, true);
    this.friction = 0.96;
    this.xd *= 0.1; this.yd *= 0.1; this.zd *= 0.1;
    const f = rand() * 0.4 + 0.6;
    this.r = (rand() * 0.2 + 0.8) * cr * f; this.g = (rand() * 0.2 + 0.8) * cg * f; this.b = (rand() * 0.2 + 0.8) * cb * f;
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
  sprite() { return SPRITES[7 - Math.min(7, Math.floor((this.age * 7) / Math.max(1, this.lifetime)))]; }
}

class PoofParticle extends Particle {
  constructor(x, y, xa, ya, za) {
    super(x, y, 0, 0, 0, false);
    this.gravity = -0.1; this.friction = 0.9;
    this.xd = xa + (rand() * 2 - 1) * 0.05; this.yd = ya + (rand() * 2 - 1) * 0.05; this.zd = za + (rand() * 2 - 1) * 0.05;
    const f = rand() * 0.3 + 0.7;
    this.r = this.g = this.b = f;
    this.quadSize = 0.1 * (rand() * rand() * 6 + 1);
    this.lifetime = Math.floor(16 / (rand() * 0.8 + 0.2)) + 2;
  }
}

export function startParticles() {
  const canvas = document.getElementById('particles');
  if (!canvas) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(pointer: fine)').matches) { canvas.remove(); return; }
  const ctx = canvas.getContext('2d');
  const tint = document.createElement('canvas');
  tint.width = tint.height = 8;
  const tctx = tint.getContext('2d');
  let parts = [], mouse = null, last = null, acc = 0, prev = 0;

  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };
  resize();
  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = { x: e.clientX / BLOCK, y: -e.clientY / BLOCK }; });
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    const x = e.clientX / BLOCK, y = -e.clientY / BLOCK;
    // like a mob's death poof: 20 puffs with small gaussian speeds
    for (let i = 0; i < 20; i++) parts.push(new PoofParticle(x + (rand() - 0.5) * 0.3, y + (rand() - 0.5) * 0.3, gauss() * 0.02, gauss() * 0.02 + 0.03, gauss() * 0.02));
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
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(p.sprite(), 0, 0);
      tctx.globalCompositeOperation = 'multiply';
      tctx.fillStyle = `rgb(${(p.r * 255) | 0},${(p.g * 255) | 0},${(p.b * 255) | 0})`;
      tctx.fillRect(0, 0, 8, 8);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(p.sprite(), 0, 0);
      ctx.drawImage(tint, x - s / 2, y - s / 2, s, s);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
