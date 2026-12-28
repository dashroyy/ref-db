// The logo of a company on the page: as SVG on paper and panels, and painted on a canvas for the motor and the range. What is drawn comes from layersOf in
// src/lib/game/mark.ts. A name goes in as text, never as HTML.
//
//   logo(mark, size, ground)        an SVG of `size` px at 100%. Without a ground it holds both, and the page shows the one for paper on a `.sheet`
//   paintLogo(g, mark, x, y, side)  the same on a canvas
//   named(name, mark, px)           a name in the lettering of its company
//   fontsOf(mark), ready(fonts)     what has to be loaded before letters can be measured or painted

import { FACES, PANEL, PAPER, layersOf, type Face, type Layer, type Mark } from '../lib/game/mark.ts';
import { h, svg } from './dom.ts';

const REST = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const faceOf = (m: Mark | null | undefined, or: keyof typeof FACES = 'plain'): Face => FACES[m?.face ?? or], fontOf = (f: Face, px: number) => `${f.style} ${f.weight} ${px}px "${f.font}", ${REST}`;
/** The name as it is written: in capitals if the company likes that. */
export const spelt = (name: string, m: Mark | null | undefined) => (m?.caps ? name.toLocaleUpperCase('en') : name);

let last = 0;
/** Layers as SVG. `F`: the lettering of those with a text. */
export function drawnAs(all: Layer[], F: Face = FACES.plain, cls = '') {
  const top = svg('g', cls ? { class: cls } : {}); let g = top;
  for (const l of all) {
    if (l.m) top.append((g = svg('g', { transform: `matrix(${l.m.map((v) => +v.toFixed(5)).join(' ')})` }))); else g = top;
    const look: Record<string, string | number> = { fill: l.fill ?? 'none', ...(l.line ? { stroke: l.line, 'stroke-width': +((l.wide ?? 1) / l.k).toFixed(3), 'stroke-linejoin': 'round', ...(l.round ? { 'stroke-linecap': 'round' } : {}) } : {}) };
    const e = l.d !== undefined ? svg('path', { d: l.d, ...(l.x || l.y || l.k !== 1 ? { transform: `translate(${+l.x.toFixed(3)} ${+l.y.toFixed(3)}) scale(${+l.k.toFixed(5)})` } : {}), ...look }) : svg('text', { x: l.x, y: +l.y.toFixed(2), 'text-anchor': 'middle', style: `font: ${fontOf(F, +l.size!.toFixed(2))}`, ...look }, l.text!);
    if (!l.clip) { g.append(e); continue; } const id = `logo-${++last}`; g.append(svg('clipPath', { id }, svg('path', { d: l.clip })), svg('g', { 'clip-path': `url(#${id})` }, e));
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
    g.save(); if (l.m) g.transform(...l.m); g.lineCap = l.round ? 'round' : 'butt'; if (l.clip) g.clip(new Path2D(l.clip)); g.translate(l.x, l.y); g.scale(l.k, l.k); if (l.fill) g.fillStyle = l.fill; if (l.line) { g.strokeStyle = l.line; g.lineWidth = (l.wide ?? 1) / l.k; }
    if (l.d !== undefined) { const p = new Path2D(l.d); if (l.fill) g.fill(p); if (l.line) g.stroke(p); } else { g.font = fontOf(F, l.size!); if (l.fill) g.fillText(l.text!, 0, 0); if (l.line) g.strokeText(l.text!, 0, 0); } g.restore();
  } g.restore();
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
