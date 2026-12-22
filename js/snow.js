// Snowfall drawn the way the game draws it: LevelRenderer.renderSnowAndRain from 1.21.1, same maths, seen by a player
// looking straight ahead at 70 FOV. Every block column within 10 blocks (5 on phones, the game's Fast graphics) is one
// upright sheet of flakes turned to the player. The sheets slide down 4 blocks in 25.6 s, each with its own drift.
// The flake sheet is ours: the same four flake shapes in the same numbers as the game's, in our own places.

export const TEX_W = 64, TEX_H = 256;        // 64 texels = 1 block, like the game's sheet
const EYE = 0.62, FOV = 70, NEAR = 0.05;
const MAX_PIXELS = 2.1e6;                    // about 1080p; bigger windows are scaled up

/** java.util.Random, which the game seeds per column: nextDouble and nextGaussian. */
export function javaRandom(seed) {
  const MASK = (1n << 48n) - 1n, MUL = 0x5DEECE66Dn;
  let s = (BigInt(seed) ^ MUL) & MASK, spare = null;
  const next = (bits) => { s = (s * MUL + 11n) & MASK; return Number(s >> BigInt(48 - bits)); };
  const nextDouble = () => (next(26) * 2 ** 27 + next(27)) * 2 ** -53;
  const nextGaussian = () => {
    if (spare !== null) { const g = spare; spare = null; return g; }
    let a, b, d;
    do { a = 2 * nextDouble() - 1; b = 2 * nextDouble() - 1; d = a * a + b * b; } while (d >= 1 || d === 0);
    const m = Math.sqrt(-2 * Math.log(d) / d);
    spare = b * m;
    return a * m;
  };
  return { nextDouble, nextGaussian };
}

/** The game's seed for the column at block x, z (32-bit int maths). */
export const columnSeed = (x, z) =>
  (Math.imul(Math.imul(x, x), 3121) + Math.imul(x, 45238971) | 0) ^ (Math.imul(Math.imul(z, z), 418711) + Math.imul(z, 13761) | 0);

/** The columns in front of a player at (px, pz) who looks along +z, with the game's facing, fade and random drift. */
export function columns(px, pz, radius) {
  const bx = Math.floor(px), bz = Math.floor(pz), out = [];
  for (let z = bz; z <= bz + radius; z++) {
    for (let x = bx - radius; x <= bx + radius; x++) {
      const dx = x - bx, dz = z - bz, len = Math.hypot(dx, dz);
      if (!len) continue;                                              // the player's own column has no direction
      const cx = x + 0.5 - px, cz = z + 0.5 - pz, far = Math.hypot(cx, cz) / radius;
      const alpha = (1 - far * far) * 0.3 + 0.5;
      if (alpha <= 0.1) continue;                                      // the game's shader drops these
      const r = javaRandom(columnSeed(x, z));
      out.push({ cx, cz, hx: -dz / len / 2, hz: dx / len / 2, alpha,
        u0: r.nextDouble(), uDrift: r.nextGaussian() * 0.01, v0: r.nextDouble(), vDrift: r.nextGaussian() * 0.001 });
    }
  }
  return out;
}

/** Where a column's sheet has slid to at this game tick (20 per second), in whole sheets. */
export const offset = (c, tick) => [c.u0 + tick * c.uDrift, c.v0 + tick * c.vDrift - (tick % 512) / 512];

const SHAPES = [['#', 20], ['.#./#.#/.#.', 11], ['.#./###/.#.', 7], ['#.#/.#./#.#', 6]];

/** One alpha byte per texel: 44 flakes, none touching. */
export function flakeSheet() {
  const px = new Uint8Array(TEX_W * TEX_H), r = javaRandom(2026);
  const free = (x, y) => { for (let j = -2; j < 5; j++) for (let i = -2; i < 5; i++) if (px[((y + j) & 255) * TEX_W + ((x + i) & 63)]) return false; return true; };
  for (const [shape, count] of SHAPES) {
    for (let n = 0; n < count;) {
      const x = Math.floor(r.nextDouble() * TEX_W), y = Math.floor(r.nextDouble() * TEX_H);
      if (!free(x, y)) continue;
      shape.split('/').forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') px[((y + j) & 255) * TEX_W + ((x + i) & 63)] = 255; }));
      n++;
    }
  }
  return px;
}

const VERT = `attribute vec4 at; attribute vec2 uv; attribute vec2 slide; uniform vec2 lens; varying vec2 t; varying float a;
void main() { t = uv + slide; a = at.w; gl_Position = vec4(at.x * lens.x, at.y * lens.y, at.z - ${2 * NEAR}, at.z); }`;
const FRAG = `precision mediump float; uniform sampler2D sheet; varying highp vec2 t; varying float a;
void main() { float f = texture2D(sheet, t).a * a; if (f < 0.1) discard; gl_FragColor = vec4(f); }`;

function build(gl, cols, radius) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const still = new Float32Array(cols.length * 24), index = new Uint16Array(cols.length * 6);
  cols.forEach((c, n) => {
    // corners: top left, top right, bottom right, bottom left; v runs down the sheet, a quarter sheet per block
    [[-1, radius, 0], [1, radius, 0], [1, -radius, radius / 2], [-1, -radius, radius / 2]].forEach(([side, y, v], k) =>
      still.set([c.cx + side * c.hx, y - EYE, c.cz + side * c.hz, c.alpha, side < 0 ? 0 : 1, v], n * 24 + k * 6));
    index.set([0, 1, 2, 0, 2, 3].map((k) => n * 4 + k), n * 6);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const attr = (name, size, stride, at) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, at); };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, still, gl.STATIC_DRAW);
  attr('at', 4, 24, 0); attr('uv', 2, 24, 16);
  const slide = new Float32Array(cols.length * 8);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());                   // stays bound: refilled every frame
  gl.bufferData(gl.ARRAY_BUFFER, slide, gl.DYNAMIC_DRAW);
  attr('slide', 2, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, TEX_W, TEX_H, 0, gl.ALPHA, gl.UNSIGNED_BYTE, flakeSheet());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { lens: gl.getUniformLocation(prog, 'lens'), slide };
}

export function startSnow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  // no real graphics chip = no snow: it would cost the page its smoothness
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  canvas.id = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  const radius = matchMedia('(pointer: coarse)').matches ? 5 : 10;
  const cols = columns(100.3, 100.2, radius), from = Math.random() * 24000;
  let scene = build(gl, cols, radius);
  if (!scene) return;
  document.querySelector('.sky').after(canvas);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const zoom = 1 / Math.tan(FOV * Math.PI / 360);
    gl.uniform2f(scene.lens, zoom * h / w, zoom);
  };
  new ResizeObserver(() => scene && resize()).observe(canvas);
  resize();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); scene = null; });
  canvas.addEventListener('webglcontextrestored', () => { scene = build(gl, cols, radius); if (scene) resize(); });

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!scene) return;
    const tick = from + now / 50;
    cols.forEach((c, n) => {
      const [u, v] = offset(c, tick), fu = u - Math.floor(u), fv = v - Math.floor(v);
      for (let k = 0; k < 8; k += 2) { scene.slide[n * 8 + k] = fu; scene.slide[n * 8 + k + 1] = fv; }
    });
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, scene.slide);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, cols.length * 6, gl.UNSIGNED_SHORT, 0);
  };
  requestAnimationFrame(frame);
}
