// What the pictures of Guide share, beside the pens of scene.ts: words that stay readable on a phone, a cross-section that burns, a magnifying glass, a number, a grip, and the rows and keys of the page drawn small.
import { frontRadii } from '../../lib/grain.ts';
import { caseRi, grainOd, type MotorDesign } from '../../lib/game/motor.ts';
import type { Pt } from '../../lib/game/outline.ts';
import { INK, mix, type Pens } from '../scene.ts';

/** How large words are drawn, against the picture: none is smaller than about 12 px, so about 1.5 on a phone, and on a large picture they grow less than it does, down to 0.76. */
export const wide = (p: Pens) => { const g = p.g as CanvasRenderingContext2D & { getTransform?(): DOMMatrix }, unit = (g.getTransform?.().a ?? 1) / Math.min(2, globalThis.devicePixelRatio || 1); return unit < 1 ? Math.min(1.6, Math.max(1, 12.4 / (14 * unit))) : Math.max(0.76, unit ** -0.6); };
export const small = (p: Pens) => wide(p) > 1.25;
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const blend = (a: string, b: string, u: number) => { const p = rgb(a), q = rgb(b), k = Math.min(1, Math.max(0, u)); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], k))).join(',')})`; };
const HEAT: [number, string][] = [[20, '#2b3035'], [150, '#4a3230'], [400, '#7d2a16'], [800, '#b83c12'], [1300, '#ec7a22'], [1900, '#ffc266'], [2900, '#fff2d8']];
/** The colour of a temperature, °C: cold steel, ember, flame. */
export const warm = (T: number) => { let i = 0; while (i < HEAT.length - 2 && HEAT[i + 1][0] < T) i++; return blend(HEAT[i][1], HEAT[i + 1][1], (T - HEAT[i][0]) / (HEAT[i + 1][0] - HEAT[i][0])); };

/** A number to be read at one glance, with its name over it. */
export function figure(p: Pens, name: string, v: string, unit: string, x: number, y: number, o: { size?: number; tone?: string; align?: CanvasTextAlign } = {}) {
  const k = wide(p), size = (o.size ?? 26) * Math.min(k, 1.25), g = p.g; if (name) p.text(name, x, y - size * 0.98, { size: 13 * k, tone: INK.muted, align: o.align }); p.text(unit ? `${v} ${unit}` : v, x, y, { size, title: true, tone: o.tone, align: o.align }); return g.measureText(`${v} ${unit}`).width;
}
/** The white grip of the bench, with the ways it goes: 'x' or 'y'. `on`: it is in the hand. */
export function grip(p: Pens, x: number, y: number, way: 'x' | 'y', on = false) {
  const g = p.g, k = small(p) ? 1.5 : 1; g.save(); g.translate(x, y); if (way === 'y') g.rotate(Math.PI / 2); g.scale(k, k); g.fillStyle = on ? INK.acc : '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1; g.beginPath(); g.rect(-5, -5, 10, 10); g.fill(); g.stroke();
  for (const s of [1, -1]) { g.beginPath(); g.moveTo(s * 14, 0); g.lineTo(s * 8.5, -4); g.lineTo(s * 8.5, 4); g.closePath(); g.fill(); g.stroke(); } g.restore();
}
/** A round window that shows a small place large. (x, y, r) on the sheet, (px, py, pr) the place. `draw` draws what is seen in it. */
export function lens(p: Pens, x: number, y: number, r: number, px: number, py: number, pr: number, draw: () => void, show = 1) {
  p.at(show, () => { const g = p.g, L = Math.hypot(x - px, y - py) || 1, ux = (x - px) / L, uy = (y - py) / L; g.strokeStyle = INK.acc; g.lineWidth = 1; g.beginPath(); for (const s of [1, -1]) { g.moveTo(px - s * uy * pr, py + s * ux * pr); g.lineTo(x - s * uy * r, y + s * ux * r); } g.stroke(); g.beginPath(); g.arc(px, py, pr, 0, 7); g.stroke();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = INK.back; g.fillRect(x - r, y - r, 2 * r, 2 * r); draw(); g.restore(); g.strokeStyle = INK.acc; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); });
}

const TURN = Array.from({ length: 180 }, (_, i) => (i * Math.PI) / 90), rings = new Map<string, number[]>();
/** The front of the burn at 180 angles, mm. Kept, because a scene asks for the same ones again and again. */
export const frontOf = (d: MotorDesign, y: number): number[] => { const R = grainOd(d) / 2; if (d.port.kind === 'end') return TURN.map(() => 0); const id = `${JSON.stringify(d.port)}|${R}|${y.toFixed(2)}`; let v = rings.get(id); if (!v) { v = frontRadii(d.port, y, TURN).map((r) => Math.min(R, r)); if (rings.size > 900) rings.clear(); rings.set(id, v); } return v; };
/** The motor cut across, burning. `y`: the web that has burned, mm. `glow`: 0 to 1. `lines`: webs whose fronts are drawn faintly, as on the burn map of the bench. */
export function section(p: Pens, d: MotorDesign, x: number, y0: number, r: number, y: number, o: { glow?: number; lines?: number[]; ghost?: boolean } = {}) {
  const g = p.g, k = r / (d.caseOd / 2), R = grainOd(d) / 2, glow = o.glow ?? 0, ring = (rad: number[]) => { g.beginPath(); rad.forEach((v, i) => { const a = TURN[i] - Math.PI / 2, X = x + v * k * Math.cos(a), Y = y0 + v * k * Math.sin(a); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); }, disc = (v: number, c: string | CanvasGradient) => { g.beginPath(); g.arc(x, y0, v * k, 0, 7); g.fillStyle = c; g.fill(); };
  disc(d.caseOd / 2, '#aeb8c0'); disc(caseRi(d), '#4b4f53'); const G = g.createRadialGradient(x, y0, 0, x, y0, R * k); G.addColorStop(0, '#c98a4e'); G.addColorStop(1, '#a06532'); disc(R, G);
  if (d.port.kind === 'end') { if (glow > 0.01) { const F = g.createRadialGradient(x, y0, 0, x, y0, R * k); F.addColorStop(0, `rgba(255,244,215,${0.95 * glow})`); F.addColorStop(0.7, `rgba(255,176,84,${0.9 * glow})`); F.addColorStop(1, `rgba(236,110,34,${0.85 * glow})`); disc(R, F); } return; }
  for (const w of o.lines ?? []) if (w > y + 0.4) { ring(frontOf(d, w)); g.strokeStyle = 'rgba(40,18,4,0.42)'; g.lineWidth = 0.9; g.stroke(); }
  const now = frontOf(d, y); ring(now); g.fillStyle = '#1b1c1d'; g.fill(); if (glow > 0.01) { const F = g.createRadialGradient(x, y0, 0, x, y0, R * k); F.addColorStop(0, `rgba(255,238,205,${0.9 * glow})`); F.addColorStop(0.55, `rgba(255,190,104,${0.8 * glow})`); F.addColorStop(1, `rgba(240,120,40,${0.7 * glow})`); g.fillStyle = F; g.fill(); }
  const lit = now.map((v) => v < R - 0.05); if (glow > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; for (const [w, a] of [[8, 0.14], [4.4, 0.3], [1.8, 0.95]] as const) { g.beginPath(); let on = false; for (let i = 0; i <= 180; i++) { const j = i % 180, a_ = TURN[j] - Math.PI / 2, X = x + now[j] * k * Math.cos(a_), Y = y0 + now[j] * k * Math.sin(a_); if (!lit[j]) { on = false; continue; } if (on) g.lineTo(X, Y); else g.moveTo(X, Y); on = true; } g.strokeStyle = `rgba(255,${w > 4 ? 130 : 228},${w > 4 ? 40 : 172},${a * glow})`; g.lineWidth = w; g.stroke(); } g.restore(); }
  if (o.ghost) { ring(frontOf(d, 0)); g.save(); g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1; g.stroke(); g.restore(); }
}
/** Is the point in the polygon, and if not, how far away is it? */
export function away(line: Pt[], x: number, y: number) {
  let inside = false, best = Infinity; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [x1, y1] = line[i], [x0, y0] = line[j]; if (y1 > y !== y0 > y && x < ((x0 - x1) * (y - y1)) / (y0 - y1) + x1) inside = !inside; const dx = x1 - x0, dy = y1 - y0, u = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - x0 - u * dx, y - y0 - u * dy)); }
  return inside ? 0 : best;
}
