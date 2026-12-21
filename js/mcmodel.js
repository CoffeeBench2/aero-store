// Minecraft JSON block/item model rules, done the way the game does them. Pure: no DOM, unit-tested.
// Supports parent inheritance, #texture variables, default UVs from from/to, face uv rotation and flips,
// element rotation with rescale, display transforms and the game's fixed face shading.

export const FACES = ['north', 'south', 'east', 'west', 'up', 'down'];

/** The game's directional shading for unrotated blocks. */
export const SHADE = Object.freeze({ up: 1, down: 0.5, north: 0.8, south: 0.8, east: 0.6, west: 0.6 });

/** Built-in parents we stand in for (the game ships these; we only need their display transforms). */
const BUILTIN = {
  'minecraft:block/block': { display: { gui: { rotation: [30, 225, 0], translation: [0, 0, 0], scale: [0.625, 0.625, 0.625] } } },
  'minecraft:item/handheld': { display: { gui: { rotation: [0, 0, 0], translation: [0, 0, 0], scale: [1, 1, 1] } } },
};

/** "block/x" -> "minecraft:block/x"; "aero:block/x" unchanged. */
export function normaliseId(id) {
  if (typeof id !== 'string' || !/^([a-z0-9_.-]+:)?[a-z0-9_./-]+$/.test(id) || id.includes('..')) throw new Error(`bad model id ${id}`);
  return id.includes(':') ? id : `minecraft:${id}`;
}

/**
 * Loads a model and its parents (child wins), like ModelBakery: textures merge, elements come from the nearest
 * model that has any, display entries merge per context. loadJson(id) returns the parsed JSON of a model id.
 */
export async function resolveModel(id, loadJson, depth = 0) {
  if (depth > 16) throw new Error('model parent chain too deep');
  const key = normaliseId(id);
  const own = BUILTIN[key] ?? await loadJson(key);
  if (!own || typeof own !== 'object') throw new Error(`model ${key} missing`);
  const parent = own.parent ? await resolveModel(own.parent, loadJson, depth + 1)
    : { textures: {}, elements: null, display: {} };
  return {
    textures: { ...parent.textures, ...(own.textures || {}) },
    elements: Array.isArray(own.elements) ? own.elements : parent.elements,
    display: { ...parent.display, ...(own.display || {}) },
  };
}

/** Follows "#name" references the way the game does; returns a texture id, or null for a missing texture. */
export function resolveTexture(ref, textures) {
  let cur = ref;
  for (let i = 0; i < 16 && typeof cur === 'string' && cur.startsWith('#'); i++) cur = textures[cur.slice(1)];
  return typeof cur === 'string' && !cur.startsWith('#') ? cur : null;
}

/** The UV the game uses when a face doesn't give one (BlockElement.uvsByDefault). */
export function defaultUv(face, from, to) {
  const [x1, y1, z1] = from, [x2, y2, z2] = to;
  switch (face) {
    case 'down': return [x1, 16 - z2, x2, 16 - z1];
    case 'up': return [x1, z1, x2, z2];
    case 'north': return [16 - x2, 16 - y2, 16 - x1, 16 - y1];
    case 'south': return [x1, 16 - y2, x2, 16 - y1];
    case 'west': return [z1, 16 - y2, z2, 16 - y1];
    case 'east': return [16 - z2, 16 - y2, 16 - z1, 16 - y1];
    default: throw new Error(`bad face ${face}`);
  }
}

/**
 * Where a face sits, in model units: corner = the 3D point under texture (u1,v1), u/v = unit directions of the
 * texture's right and down, w/h = size along u/v, normal = facing direction.
 */
export function faceFrame(face, from, to) {
  const [x1, y1, z1] = from, [x2, y2, z2] = to;
  switch (face) {
    case 'north': return { corner: [x2, y2, z1], u: [-1, 0, 0], v: [0, -1, 0], w: x2 - x1, h: y2 - y1, normal: [0, 0, -1] };
    case 'south': return { corner: [x1, y2, z2], u: [1, 0, 0], v: [0, -1, 0], w: x2 - x1, h: y2 - y1, normal: [0, 0, 1] };
    case 'east': return { corner: [x2, y2, z2], u: [0, 0, -1], v: [0, -1, 0], w: z2 - z1, h: y2 - y1, normal: [1, 0, 0] };
    case 'west': return { corner: [x1, y2, z1], u: [0, 0, 1], v: [0, -1, 0], w: z2 - z1, h: y2 - y1, normal: [-1, 0, 0] };
    case 'up': return { corner: [x1, y2, z1], u: [1, 0, 0], v: [0, 0, 1], w: x2 - x1, h: z2 - z1, normal: [0, 1, 0] };
    case 'down': return { corner: [x1, y1, z2], u: [1, 0, 0], v: [0, 0, -1], w: x2 - x1, h: z2 - z1, normal: [0, -1, 0] };
    default: throw new Error(`bad face ${face}`);
  }
}

// ---- 4x4 matrices, column-major like CSS matrix3d ----

export const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}

export const translate = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const scale = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];

/** Right-handed rotation about a main axis, degrees (what the game's Axis.XP/YP/ZP.rotationDegrees do). */
export function rotate(axis, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  if (axis === 'x') return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  if (axis === 'y') return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  if (axis === 'z') return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  throw new Error(`bad axis ${axis}`);
}

export const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m), identity());

/** Element rotation: about origin, with the game's rescale (1/cos on the two other axes). */
export function elementMatrix(rot) {
  if (!rot) return identity();
  const [ox, oy, oz] = rot.origin || [8, 8, 8];
  let sc = identity();
  if (rot.rescale) {
    const f = 1 / Math.cos((Math.abs(rot.angle) * Math.PI) / 180);
    sc = scale(rot.axis === 'x' ? 1 : f, rot.axis === 'y' ? 1 : f, rot.axis === 'z' ? 1 : f);
  }
  return chain(translate(ox, oy, oz), rotate(rot.axis, rot.angle), sc, translate(-ox, -oy, -oz));
}

/** display.<ctx>: translation, then XYZ rotation, then scale, around the model centre (ItemTransform.apply). */
export function displayMatrix(d) {
  const t = d?.translation || [0, 0, 0], r = d?.rotation || [0, 0, 0], s = d?.scale || [1, 1, 1];
  return chain(translate(t[0], t[1], t[2]), rotate('x', r[0]), rotate('y', r[1]), rotate('z', r[2]), scale(s[0], s[1], s[2]));
}
