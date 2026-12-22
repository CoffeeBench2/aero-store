// A walking Minecraft player on a 2D canvas. The view is orthographic, so every box face is a plain 2D transform of
// its piece of the skin: one canvas instead of 72 stacked 3D layers for the browser to sort each frame.
import { FACES, SHADE, faceFrame, chain, rotate, translate, scale } from './mcmodel.js?v=0';

const PLAYER_SCALE = 0.9375;           // PlayerRenderer.scale
const CX = 8;                          // the model's centre line (x and z), feet at y 0, 16 units a block

/** Which limb a box belongs to: what it turns about, and its side of the walk cycle. */
function limbOf({ from, to }) {
  const mid = (from[0] + to[0]) / 2, side = mid < CX ? 1 : -1;
  if (to[1] <= 13) return { pivot: [CX - side * 1.9, 12, CX], leg: true, side };
  if (from[1] < 20 && Math.abs(mid - CX) > 4) return { pivot: [CX - side * 5, 22, CX], leg: false, side };
  return null;
}

/** HumanoidModel.setupAnim, walking: swing = distance walked in model terms, amount = how hard (0..1), age in ticks. */
function limbMatrix(l, swing, amount, age) {
  const c = Math.cos(swing * 0.6662 + (l.leg === (l.side > 0) ? 0 : Math.PI));
  let x = c * amount * (l.leg ? 1.4 : 1), z = 0;
  if (!l.leg) {                                                  // the slow idle sway of the arms (AnimationUtils.bobArms)
    x += l.side * Math.sin(age * 0.067) * 0.05;
    z = -l.side * (Math.cos(age * 0.09) * 0.05 + 0.05);
  }
  const deg = 180 / Math.PI, [px, py, pz] = l.pivot;
  return chain(translate(px, py, pz), rotate('z', z * deg), rotate('x', x * deg), translate(-px, -py, -pz));
}

const apply = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
const turn = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z);

/** All faces cut from the skin, flipped and shaded once, side by side on one canvas. */
function bake(elements, skin) {
  const px = skin.naturalWidth / 16, faces = [];
  let width = 0;
  for (const el of elements) for (const name of FACES) {
    const f = el.faces[name];
    if (!f) continue;
    const [u1, v1, u2, v2] = f.uv.map((n) => Math.round(n * px));
    const w = Math.abs(u2 - u1), h = Math.abs(v2 - v1);
    if (!w || !h) continue;
    faces.push({ el, name, u1, v1, u2, v2, w, h, at: width });
    width += w + 2;
  }
  const c = document.createElement('canvas');
  c.width = width; c.height = Math.max(...faces.map((f) => f.h));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (const f of faces) {
    g.setTransform(f.u2 < f.u1 ? -1 : 1, 0, 0, f.v2 < f.v1 ? -1 : 1, f.u2 < f.u1 ? f.at + f.w : f.at, f.v2 < f.v1 ? f.h : 0);
    g.drawImage(skin, Math.min(f.u1, f.u2), Math.min(f.v1, f.v2), f.w, f.h, 0, 0, f.w, f.h);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';                    // darken the pixels that are there, leave holes alone
  for (const f of faces) { g.fillStyle = `rgba(0,0,0,${1 - SHADE[f.name]})`; g.fillRect(f.at, 0, f.w, f.h); }
  return { sheet: c, faces };
}

export async function loadPlayer(modelUrl, skinUrl) {
  const [model, skin] = await Promise.all([
    fetch(modelUrl, { credentials: 'omit' }).then((r) => { if (!r.ok) throw new Error('model'); return r.json(); }),
    new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = skinUrl; }),
  ]);
  const { sheet, faces } = bake(model.elements, skin);
  const boxes = model.elements.map((el, order) => ({
    order, limb: limbOf(el), centre: el.from.map((v, i) => (v + el.to[i]) / 2),
    faces: faces.filter((f) => f.el === el).map((f) => ({ ...f, ...faceFrame(f.name, el.from, el.to), sw: f.w, sh: f.h })),
  }));
  const size = chain(translate(CX, 0, CX), scale(PLAYER_SCALE, PLAYER_SCALE, PLAYER_SCALE), translate(-CX, 0, -CX));

  /** view: model units -> canvas px (z towards you). pose: {swing, amount, age}. */
  return function draw(g, view, pose) {
    const base = chain(view, size);
    // Boxes are drawn back to front by where they hang at rest: swinging never carries a limb across its neighbour.
    const sorted = boxes.map((b) => ({ b, z: Math.round(apply(base, b.centre)[2] * 100) }))
      .sort((p, q) => p.z - q.z || p.b.order - q.b.order);
    g.save();
    const t = g.getTransform();
    g.imageSmoothingEnabled = false;
    for (const { b } of sorted) {
      const m = b.limb ? chain(base, limbMatrix(b.limb, pose.swing, pose.amount, pose.age)) : base;
      for (const f of b.faces) {
        if (turn(m, f.normal)[2] <= 0) continue;                 // facing away
        const o = apply(m, f.corner), u = turn(m, f.u.map((v) => (v * f.w) / f.sw)), v = turn(m, f.v.map((n) => (n * f.h) / f.sh));
        g.setTransform(t.a * u[0], t.a * u[1], t.a * v[0], t.a * v[1], t.a * o[0] + t.e, t.a * o[1] + t.f);
        g.drawImage(sheet, f.at, 0, f.sw, f.sh, -0.04, -0.04, f.sw + 0.08, f.sh + 0.08);   // a hair over, so no seams show
      }
    }
    g.restore();
  };
}
