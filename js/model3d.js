// Draws a Minecraft JSON model in 3D with CSS (orthographic, like the inventory). No outside code.
// <div class="mc-model" data-model="aero:block/cogwheel" data-spin="30"></div>
import {
  FACES, SHADE, normaliseId, resolveModel, resolveTexture, defaultUv, faceFrame,
  chain, scale, translate, rotate, elementMatrix, displayMatrix,
} from './mcmodel.js?v=2cc8cfd93a';

const OUR_NAMESPACE = 'aero';
const css = (m) => `matrix3d(${m.map((v) => +v.toFixed(6)).join(',')})`;

// Where models and textures live. The public site only knows our own namespace; the local render harness
// (never published) passes a resource-pack style layout to render other mods' models into images.
const SITE_PATHS = {
  model: (ns, path) => (ns === OUR_NAMESPACE ? `data/models/${ns}/${path}.json` : null),
  texture: (ns, path) => (ns === OUR_NAMESPACE ? `img/textures/${ns}/${path}.png` : null),
};

function urlFor(kind, id, paths) {
  if (!id) return null;
  try {
    const [ns, path] = normaliseId(id).split(':');
    return paths[kind](ns, path);
  } catch { return null; }
}

const jsonLoader = (paths) => async (id) => {
  const url = urlFor('model', id, paths);
  if (!url) return null;
  const r = await fetch(url, { credentials: 'omit' });
  return r.ok ? r.json() : null;
};

/** Texture height / width: animated textures are vertical strips and the game shows frame 1. */
const frames = new Map();
function frameCount(url) {
  if (!frames.has(url)) {
    frames.set(url, new Promise((done) => {
      const img = new Image();
      img.onload = () => done(Math.max(1, Math.round(img.naturalHeight / img.naturalWidth)));
      img.onerror = () => done(0);
      img.src = url;
    }));
  }
  return frames.get(url);
}

/** One face: a plane placed by matrix3d; the texture box inside carries uv, uv rotation and flips. */
async function buildFace(name, el, face, textures, U, paths) {
  const f = faceFrame(name, el.from, el.to);
  if (f.w <= 0 || f.h <= 0) return null;
  const fw = f.w * U, fh = f.h * U;
  const plane = document.createElement('div');
  plane.className = 'mc-face';
  plane.style.width = `${fw}px`;
  plane.style.height = `${fh}px`;
  const [u, v, n, c] = [f.u, f.v, f.normal, f.corner];
  plane.style.transform = css([u[0] / U, u[1] / U, u[2] / U, 0, v[0] / U, v[1] / U, v[2] / U, 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1]);

  const rot = ((face.rotation || 0) % 360 + 360) % 360;
  const [u1, v1, u2, v2] = Array.isArray(face.uv) && face.uv.length === 4 ? face.uv : defaultUv(name, el.from, el.to);
  const sideways = rot === 90 || rot === 270;
  const bw = sideways ? fh : fw, bh = sideways ? fw : fh;
  const tex = document.createElement('div');
  tex.className = 'mc-tex';
  tex.style.width = `${bw}px`;
  tex.style.height = `${bh}px`;
  tex.style.left = `${(fw - bw) / 2}px`;
  tex.style.top = `${(fh - bh) / 2}px`;
  const url = urlFor('texture', resolveTexture(face.texture, textures), paths);
  const du = Math.abs(u2 - u1), dv = Math.abs(v2 - v1);
  const count = url ? await frameCount(url) : 0;
  if (count > 0 && du > 0 && dv > 0) {
    tex.style.backgroundImage = `url("${url}")`;
    tex.style.backgroundSize = `${(16 * bw) / du}px ${((16 * bh) / dv) * count}px`;
    tex.style.backgroundPosition = `${(-Math.min(u1, u2) * bw) / du}px ${(-Math.min(v1, v2) * bh) / dv}px`;
  } else {
    tex.classList.add('mc-missing');                    // the game's magenta/black checkerboard
  }
  tex.style.transform = `rotate(${rot}deg) scale(${u2 < u1 ? -1 : 1}, ${v2 < v1 ? -1 : 1})`;
  if (el.shade !== false) tex.style.filter = `brightness(${SHADE[name]})`;
  plane.append(tex);
  return plane;
}

async function buildRoot(model, U, paths) {
  const root = document.createElement('div');
  root.className = 'mc-root';
  for (const el of model.elements || []) {
    if (!Array.isArray(el.from) || !Array.isArray(el.to) || !el.faces) continue;
    const group = document.createElement('div');
    group.className = 'mc-element';
    group.style.transform = css(elementMatrix(el.rotation));
    for (const name of FACES) {
      if (!el.faces[name]) continue;
      const plane = await buildFace(name, el, el.faces[name], model.textures, U, paths);
      if (plane) group.append(plane);
    }
    root.append(group);
  }
  return root;
}

/**
 * Builds the model(s) named in data-model (several ids separated by spaces, e.g. a body and a moving part; the first
 * sets display) and returns a view: matrix(spin, tiltX, tiltY) is the exact screen transform (orthographic, model
 * units -> px from the stage centre), apply(m) draws with it. Outside code (particles) can project with the same matrix.
 */
export async function createModelView(stage, paths = SITE_PATHS) {
  const ids = stage.dataset.model.trim().split(/\s+/).slice(0, 4);
  const models = await Promise.all(ids.map((id) => resolveModel(id, jsonLoader(paths))));
  const size = stage.clientWidth || 160;
  const U = size / 16;
  const roots = await Promise.all(models.map((m) => buildRoot(m, U, paths)));
  stage.replaceChildren(...roots);
  const gui = displayMatrix(models[0].display.gui);
  const matrix = (spin = 0, tiltX = 0, tiltY = 0) => chain(
    scale(U, -U, U),                                     // game space (y up) -> screen space (y down)
    rotate('x', tiltX), rotate('y', tiltY),
    gui,
    rotate('y', spin),                                   // spin about the model's own centre
    translate(-8, -8, -8));                              // the game renders models centred on the block
  const apply = (m) => { const t = css(m); for (const r of roots) r.style.transform = t; };
  return { U, size, matrix, apply };
}

export async function mountModel(stage, paths = SITE_PATHS) {
  const view = await createModelView(stage, paths);
  const spinSpeed = Number(stage.dataset.spin) || 0;      // degrees per second about the model's own up axis
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let spin = Number(stage.dataset.angle) || 0, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0, last = 0, visible = true;
  const draw = () => view.apply(view.matrix(spin, tiltX, tiltY));
  draw();
  stage.dataset.ready = '1';
  if (still || stage.dataset.still === '1') return;

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    aimY = ((e.clientX - r.left) / r.width - 0.5) * 40;
    aimX = ((e.clientY - r.top) / r.height - 0.5) * -30;
  });
  stage.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  const tick = (t) => {
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    if (visible) {
      spin = (spin + spinSpeed * dt) % 360;
      const ease = 1 - Math.exp(-dt * 5);                  // the same glide at 60, 120 or 144 Hz
      tiltX += (aimX - tiltX) * ease;
      tiltY += (aimY - tiltY) * ease;
      draw();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function mountAll(scope = document, paths = SITE_PATHS) {
  return Promise.all([...scope.querySelectorAll('.mc-model[data-model]')].map((stage) =>
    mountModel(stage, paths).catch(() => stage.classList.add('mc-failed'))));
}
