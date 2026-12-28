// The logo of a company on the page: as SVG on paper and panels, and painted on a canvas for the motor and the range. What is drawn comes from layersOf in
// src/lib/game/mark.ts. A name goes in as text, never as HTML.
//
//   logo(mark, size, ground)        an SVG of `size` px at 100%. Without a ground it holds both, and the page shows the one for paper on a `.sheet`
//   paintLogo(g, mark, x, y, side)  the same on a canvas
//   named(name, mark, px)           a name in the lettering of its company
//   whole(name, mark, W, H, ground) the emblem and the name as one picture (lockup.ts), as large as it can be in W by H px
//   fontsOf(mark), ready(fonts)     what has to be loaded before letters can be measured or painted

import { FACES, PANEL, PAPER, layersOf, type Face, type Layer, type Mark, type Move } from '../lib/game/mark.ts';
import { lockup, type Placed } from '../lib/game/lockup.ts';
import { h, svg } from './dom.ts';

const REST = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const faceOf = (m: Mark | null | undefined, or: keyof typeof FACES = 'plain'): Face => FACES[m?.face ?? or], fontOf = (f: Face, px: number) => `${f.style} ${f.weight} ${px}px "${f.font}", ${REST}`;
/** The name as it is written: in capitals if the company likes that. */
export const spelt = (name: string, m: Mark | null | undefined) => (m?.caps ? name.toLocaleUpperCase('en') : name);

let last = 0; const near = (v: number, n = 3) => +v.toFixed(n), moves = (m: Move) => `matrix(${m.map((v) => near(v, 5)).join(' ')})`;
/** Layers as SVG. `F`: the lettering of those with a text. */
export function drawnAs(all: Layer[], F: Face = FACES.plain, cls = ''): SVGElement {
  const top = svg('g', cls ? { class: cls } : {});
  for (const l of all) {
    let g: Element = top; const into = (e: Element) => { g.append(e); g = e; }; if (l.m) into(svg('g', { transform: moves(l.m) })); if (l.clip) { const id = `logo-${++last}`; g.append(svg('clipPath', { id }, svg('path', { d: l.clip }))); into(svg('g', { 'clip-path': `url(#${id})` })); } if (l.t) into(svg('g', { transform: moves(l.t) }));
    if (l.cut) { const id = `logo-${++last}`, box = { x: -400, y: -400, width: 1600, height: 1600 }; g.append(svg('mask', { id, maskUnits: 'userSpaceOnUse', ...box }, svg('rect', { ...box, fill: '#fff' }), drawnAs(l.cut, F))); into(svg('g', { mask: `url(#${id})` })); } // what is black in a mask is a hole
    if (l.all) { g.append(drawnAs(l.all, F)); continue; }
    const look: Record<string, string | number> = { fill: l.fill ?? 'none', ...(l.line ? { stroke: l.line, 'stroke-width': near((l.wide ?? 1) / l.k), 'stroke-linejoin': 'round', ...(l.round ? { 'stroke-linecap': 'round' } : {}), ...(l.dash ? { 'stroke-dasharray': l.dash.map((v) => near(v / l.k)).join(' ') } : {}) } : {}) };
    g.append(l.d !== undefined ? svg('path', { d: l.d, ...(l.x || l.y || l.k !== 1 ? { transform: `translate(${near(l.x)} ${near(l.y)}) scale(${near(l.k, 5)})` } : {}), ...look }) : svg('text', { x: near(l.x), y: near(l.y), 'text-anchor': 'middle', style: `font: ${fontOf(l.face ?? F, near(l.size!))}`, ...look }, l.text!));
  } return top;
}
const drawn = (m: Mark, ground: string, cls = '') => drawnAs(layersOf(m, ground), faceOf(m), cls);
export const logo = (m: Mark, size = 36, ground?: string) => svg('svg', { viewBox: '0 0 36 36', class: 'co-mark', style: `width: ${size / 10}rem; height: ${size / 10}rem`, 'aria-hidden': 'true' }, ...(ground ? [drawn(m, ground)] : [drawn(m, PANEL, 'on-panel'), drawn(m, PAPER, 'on-paper')]));

export function paintLogo(g: CanvasRenderingContext2D, m: Mark, x: number, y: number, side: number, ground: string) {
  g.save(); g.translate(x, y); g.scale(side / 36, side / 36); paintAll(g, layersOf(m, ground), faceOf(m)); g.restore();
}
/** Layers on a canvas, where it stands. */
export function paintAll(g: CanvasRenderingContext2D, all: Layer[], F: Face = FACES.plain) {
  g.save(); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (const l of all) {
    g.save(); if (l.m) g.transform(...l.m); if (l.clip) g.clip(new Path2D(l.clip)); if (l.t) g.transform(...l.t);
    if (l.cut) { // on a sheet of its own, and out of that sheet go the holes
      const c = document.createElement('canvas'), q = c.getContext('2d')!; c.width = g.canvas.width; c.height = g.canvas.height; q.setTransform(g.getTransform()); paintAll(q, [{ ...l, m: undefined, clip: undefined, t: undefined, cut: undefined }], F); q.globalCompositeOperation = 'destination-out'; paintAll(q, l.cut, F); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0);
    } else if (l.all) paintAll(g, l.all, F);
    else {
      g.lineCap = l.round ? 'round' : 'butt'; g.translate(l.x, l.y); g.scale(l.k, l.k); if (l.fill) g.fillStyle = l.fill; if (l.line) { g.strokeStyle = l.line; g.lineWidth = (l.wide ?? 1) / l.k; g.setLineDash(l.dash?.map((v) => v / l.k) ?? []); }
      if (l.d !== undefined) { const p = new Path2D(l.d); if (l.fill) g.fill(p); if (l.line) g.stroke(p); } else { g.font = fontOf(l.face ?? F, l.size!); if (l.fill) g.fillText(l.text!, 0, 0); if (l.line) g.strokeText(l.text!, 0, 0); }
    } g.restore();
  } g.restore();
}

let pen: CanvasRenderingContext2D | null = null; const widths = new Map<string, number>(); // the pen is made when it is first needed: the tests load this file where there is no page
/** How wide a text is in letters of size 1. */
export const widthOf = (F: Face, t: string): number => { const key = `${F.name}|${t}`, had = widths.get(key); if (had !== undefined) return had; pen ??= document.createElement('canvas').getContext('2d')!; pen.font = fontOf(F, 100); const w = pen.measureText(t).width / 100; if (loaded(F, t)) { if (widths.size > 4000) widths.clear(); widths.set(key, w); } return w; }, loaded = (F: Face, t: string) => !document.fonts?.check || document.fonts.check(fontOf(F, 40), t);
/** The fonts that a whole logo needs. */
export const fontsFor = (name: string, m: Mark, own = '') => { const all = `${name}${name.toLocaleUpperCase('en')}${m.text}`; return [...fontsOf([faceOf(m), ...(own || !m.face ? [FACES.stencil] : [])], all + own), ...(m.tag ? fontsOf([FACES.plain], m.tag.toLocaleUpperCase('en')) : [])]; };
/** The emblem and the name as one picture, for `W` by `H` px at 100%. When a font comes late it is drawn again. */
export function whole(name: string, m: Mark, W: number, H: number, ground: string, cls = ''): SVGElement {
  const e = svg('svg', { class: `co-whole ${cls}`, role: 'img', 'aria-label': name }), draw = () => { const q: Placed | null = lockup({ name, mark: m, ground, or: 'plain', wide: widthOf }, W, H); if (!q) return; e.setAttribute('viewBox', `0 0 ${near(q.w, 2)} ${near(q.h, 2)}`); e.style.cssText = `width: ${near(q.w / 10, 2)}rem; overflow: visible; text-rendering: geometricPrecision; letter-spacing: 0`; e.replaceChildren(drawnAs(q.all, faceOf(m))); }, wait = ready(fontsFor(name, m)); draw(); if (wait) void wait.then(draw); return e;
}

/** A name in the lettering of its company. `px`: the size that the plain lettering would have; without it the size stays that of the place where it stands. */
export function named(name: string, m: Mark | null | undefined, px?: number) {
  const e = h('bdi', { className: 'co-name' }, spelt(name, m)), F = m?.face ? FACES[m.face] : null; if (F) { e.style.fontFamily = `"${F.font}", ${REST}`; e.style.fontWeight = String(F.weight); e.style.fontStyle = F.style; e.style.letterSpacing = '0'; } if (px) e.style.fontSize = `${((px * (F?.s ?? 1)) / 10).toFixed(2)}rem`; else if (F && F.s !== 1) e.style.fontSize = `${F.s}em`; return e;
}

/** The fonts of a list of faces, with the letters that they have to hold. */
export const fontsOf = (faces: Face[], text: string) => [...new Set(faces.map((f) => fontOf(f, 40)))].map((font) => ({ font, text }));
const tried = new Set<string>();
/** Null if every font is there (or cannot be had). Else a promise for it. */
export function ready(fonts: { font: string; text: string }[]): Promise<void> | null {
  if (!document.fonts?.check) return null; const miss = fonts.filter((q) => !tried.has(q.font + q.text) && !document.fonts.check(q.font, q.text)); if (!miss.length) return null;
  return Promise.allSettled(miss.map((q) => document.fonts.load(q.font, q.text))).then(() => { for (const q of miss) tried.add(q.font + q.text); });
}
