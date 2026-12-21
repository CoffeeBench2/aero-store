/** el('p', {class: 'x'}, 'text', child) — children are text or nodes; strings always become text nodes. */
export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') || k === 'style' || k === 'srcdoc') throw new Error(`attr not allowed: ${k}`);
    if (v !== false && v != null) n.setAttribute(k, String(v));
  }
  for (const c of children.flat()) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
