// Making elements, and bringing a panel up to date without making it new.

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, o: Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k.includes('-') || k === 'role') e.setAttribute(k, String(v)); else (e as unknown as Record<string, unknown>)[k] = v; e.append(...kids); return e;
};

/** The same for a drawing. */
export const svg = (tag: string, a: Record<string, string | number> = {}, ...kids: (Node | string)[]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag) as SVGElement; for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.append(...kids); return e; };

type Loose = Element & Record<string, unknown>;
const ON = ['onclick', 'onchange', 'oninput', 'onkeydown', 'onkeyup', 'onblur', 'ontoggle', 'onpointerdown'];
/** Sliders that are being dragged: they keep the place where the hand has put them. */
export const held = new Set<Element>();
/** What an element is known by: its id, its data-k, or else its tag and first class. */
const nameOf = (n: Node) => (n instanceof Element ? n.id || n.getAttribute('data-k') || `${n.tagName}.${n.classList[0] ?? ''}` : '#text');

/**
 * Give `box` the children `kids`, but keep every element that is there already and only correct what differs. So a click
 * that has begun, the focus, a text that is being typed, an open line and a slider in the hand all outlive the update.
 * The handlers are taken over too, and then belong to the old element: a handler has to use its event, not the element
 * that it was made with.
 */
export function morph(box: Element, kids: (Node | string)[]) {
  const spare = new Map<string, Node[]>(); for (const n of box.childNodes) { const k = nameOf(n), q = spare.get(k); if (q) q.push(n); else spare.set(k, [n]); }
  const want = kids.map((kid) => { const b = typeof kid === 'string' ? document.createTextNode(kid) : kid, a = spare.get(nameOf(b))?.shift(); if (!a) return b; if (a !== b) adopt(a, b); return a; });
  for (const q of spare.values()) for (const n of q) box.removeChild(n);
  want.forEach((n, i) => { if (box.childNodes[i] !== n) box.insertBefore(n, box.childNodes[i] ?? null); });
}
function adopt(a: Node, b: Node) {
  if (!(a instanceof Element) || !(b instanceof Element)) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  // a text that is being typed, or that is no number, stays until the value behind it changes
  const text = a instanceof HTMLInputElement && a.type === 'text', fresh = !text || a.getAttribute('value') !== b.getAttribute('value') || (a.hasAttribute('aria-invalid') && a !== document.activeElement);
  const mine = (k: string) => (k === 'open' && a.tagName === 'DETAILS') || (k === 'aria-invalid' && !fresh); // the user's own
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !mine(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !mine(name)) a.setAttribute(name, value);
  for (const k of ON) (a as Loose)[k] = (b as Loose)[k] ?? null;
  if (a.hasAttribute('data-own')) return; // what is in it is looked after elsewhere: a picture that plays (figures.ts)
  morph(a, [...b.childNodes]);
  if (a instanceof HTMLInputElement) { const n = b as HTMLInputElement; if (a.type === 'checkbox' || a.type === 'radio') a.checked = n.checked; else if (fresh && !held.has(a) && a.value !== n.value) a.value = n.value; }
  if (a instanceof HTMLSelectElement && a.value !== (b as HTMLSelectElement).value) a.value = (b as HTMLSelectElement).value;
}
/** Does something when the page has a moment for it. */
export const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 300 }) : setTimeout(f, 16));
/** A button that has nothing to do now. It keeps the focus, which `disabled` would throw away. */
export const off = (b: HTMLElement, v: boolean) => { if (v) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); };
/** Less movement: the player asked for it in Settings (“Less shake and flash”), or the device does. What moves then stands still, and says the same. */
export const calmNow = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('b-calm')?.getAttribute('aria-pressed') === 'true';
/** A number that runs from one value to another in `ms`, as a till counts: it begins when the element is on the page, ends on `to` exactly, and with less movement asked for it says the end at once. `at`: how much of the way is done at a share of the time. */
export function countTo(e: HTMLElement, from: number, to: number, say: (v: number) => string, at: (span: number, f: number) => number, ms = 600) {
  e.textContent = say(to); if (calmNow() || from === to) return; let t0 = 0, tries = 0; e.textContent = say(from);
  const step = (t: number) => { if (!e.isConnected) { if (++tries < 120) requestAnimationFrame(step); else e.textContent = say(to); return; } t0 ||= t; const f = (t - t0) / ms; e.textContent = say(f >= 1 ? to : from + at(to - from, f)); if (f < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
