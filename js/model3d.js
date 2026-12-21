// Draws a Minecraft JSON model in 3D with CSS (orthographic, like the inventory). No outside code.
// <div class="mc-model" data-model="aero:block/cogwheel" data-spin="30"></div>
import {
  FACES, SHADE, normaliseId, resolveModel, resolveTexture, defaultUv, faceFrame,
  chain, scale, translate, rotate, elementMatrix, displayMatrix,
} from './mcmodel.js';

const OUR_NAMESPACE = 'aero';
const css = (m) => `matrix3d(${m.map((v) => +v.toFixed(6)).join(',')})`;

function modelUrl(id) {
  const [ns, path] = normaliseId(id).split(':');
  if (ns !== OUR_NAMESPACE) return null;               // we only ship our own models
  return `data/models/${ns}/${path}.json`;
}

function textureUrl(id) {
  if (!id) return null;
  try {
    const [ns, path] = normaliseId(id).split(':');
    return ns === OUR_NAMESPACE ? `img/textures/${ns}/${path}.png` : null;
  } catch { return null; }
}

async function loadJson(id) {
  const url = modelUrl(id);
  if (!url) return null;
  const r = await fetch(url, { credentials: 'omit' });
  return r.ok ? r.json() : null;
}

/** One face: a plane placed by matrix3d; the texture box inside carries uv, uv rotation and flips. */
function buildFace(name, el, face, textures, U) {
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
  const url = textureUrl(resolveTexture(face.texture, textures));
  const du = Math.abs(u2 - u1), dv = Math.abs(v2 - v1);
  if (url && du > 0 && dv > 0) {
    tex.style.backgroundImage = `url("${url}")`;
    tex.style.backgroundSize = `${(16 * bw) / du}px ${(16 * bh) / dv}px`;
    tex.style.backgroundPosition = `${(-Math.min(u1, u2) * bw) / du}px ${(-Math.min(v1, v2) * bh) / dv}px`;
  } else {
    tex.classList.add('mc-missing');                    // the game's magenta/black checkerboard
  }
  tex.style.transform = `rotate(${rot}deg) scale(${u2 < u1 ? -1 : 1}, ${v2 < v1 ? -1 : 1})`;
  if (el.shade !== false) tex.style.filter = `brightness(${SHADE[name]})`;
  plane.append(tex);
  return plane;
}

export async function mountModel(stage) {
  const model = await resolveModel(stage.dataset.model, loadJson);
  const size = stage.clientWidth || 160;
  const U = size / 16;
  const root = document.createElement('div');
  root.className = 'mc-root';
  for (const el of model.elements || []) {
    if (!Array.isArray(el.from) || !Array.isArray(el.to) || !el.faces) continue;
    const group = document.createElement('div');
    group.className = 'mc-element';
    group.style.transform = css(elementMatrix(el.rotation));
    for (const name of FACES) {
      if (!el.faces[name]) continue;
      const plane = buildFace(name, el, el.faces[name], model.textures, U);
      if (plane) group.append(plane);
    }
    root.append(group);
  }
  stage.replaceChildren(root);

  const gui = displayMatrix(model.display.gui);
  const spinSpeed = Number(stage.dataset.spin) || 0;      // degrees per second about the model's own up axis
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let spin = Number(stage.dataset.angle) || 0, tiltX = 0, tiltY = 0, aimX = 0, aimY = 0, last = 0, visible = true;

  const draw = () => {
    root.style.transform = css(chain(
      scale(U, -U, U),                                   // game space (y up) -> screen space (y down)
      rotate('x', tiltX), rotate('y', tiltY),
      gui,
      rotate('y', spin),                                 // spin about the model's own centre
      translate(-8, -8, -8)));                           // the game renders models centred on the block
  };
  draw();
  if (still) return;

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
      tiltX += (aimX - tiltX) * 0.08;
      tiltY += (aimY - tiltY) * 0.08;
      draw();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function mountAll(scope = document) {
  for (const stage of scope.querySelectorAll('.mc-model[data-model]')) {
    mountModel(stage).catch(() => stage.classList.add('mc-failed'));
  }
}
