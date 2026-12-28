// What the small figures of the words share, so that all of them look like one hand drew them. They are shown about 290 px wide, under half the size of the sheet, so their words are large and few, and
// their lines are thick. The upper part (to FLOOR) shows the thing; the foot shows the limit of the order and, once it has been checked, the value of the player's motor.
import { sayLimit } from '../../lib/game/linenames.ts';
import { frontRadii, sticksAt, type Port } from '../../lib/grain.ts';
import { OPENING } from '../../lib/game/contract.ts';
import { placeOf, type Now } from '../../lib/game/figureof.ts';
import type { Pt } from '../../lib/game/outline.ts';
import { INK, W, ease, mix, type Pens } from '../scene.ts';

export type { Now, Pens, Pt };
/** The motor of these figures: the one that a new game has on its bench. Always the same, so no picture gives an answer for the motor of the player. */
export const M = OPENING;
export const WORD = 27, FLOOR = 280, STEEL = '#9fabb4', RUBBER = '#5b6065';
export const kept = <T,>(f: () => T): (() => T) => { let v: T | undefined; return () => (v ??= f()); };
/** To and fro, 0 to 1 and back, soft at both ends and resting there. */
export const sway = (t: number, T: number, rest = 0.18) => { const u = (t / T) % 1, a = rest / 2, b = 0.5 - rest / 2; return u < 0.5 ? ease(u, a, b) : 1 - ease(u, 0.5 + a, 0.5 + b); };

/** An empty sheet. Without a limit there is no foot, and the picture stands in the middle. */
export function open(p: Pens, now?: Now | null, down = 36) { p.sheet(false); if (!now) p.g.translate(0, down); }
/** The limit at the foot: a track whose missed side is hatched, and on it the motor's own value once there is one. */
export function foot(p: Pens, now?: Now) {
  if (!now) return; const { g } = p, x0 = 30, w = W - 60, y = 336, lim = x0 + w * placeOf(now, now.need), more = now.better === 'more', bad: [number, number] = more ? [x0, lim] : [lim, x0 + w], good: [number, number] = more ? [lim, x0 + w] : [x0, lim], has = now.value !== undefined;
  g.strokeStyle = '#34383b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, FLOOR + 6); g.lineTo(W, FLOOR + 6); g.stroke();
  p.text(`${now.by}: ${sayLimit(now.limit)}`, x0, 320, { size: WORD, tone: INK.warn, bold: true }); if (has) { p.text(`This motor ${now.value}`, x0 + w - 30, 320, { size: WORD, bold: true, align: 'right' }); p.tick(x0 + w - 11, 311, !!now.pass, 9); } else p.text('Not checked yet', x0 + w, 320, { size: WORD, tone: INK.muted, align: 'right' });
  g.fillStyle = '#2f4636'; g.fillRect(good[0], y, good[1] - good[0], 11); g.save(); g.beginPath(); g.rect(bad[0], y, bad[1] - bad[0], 11); g.clip(); g.fillStyle = '#33211d'; g.fillRect(bad[0], y, bad[1] - bad[0], 11); g.strokeStyle = '#8f5347'; g.lineWidth = 2; g.beginPath(); for (let x = bad[0] - 12; x < bad[1]; x += 12) { g.moveTo(x, y + 11); g.lineTo(x + 11, y); } g.stroke(); g.restore();
  g.fillStyle = INK.warn; g.fillRect(lim - 1.5, y - 5, 3, 21); if (has && Number.isFinite(now.is)) { const x = Math.min(x0 + w - 7, Math.max(x0 + 7, x0 + w * placeOf(now, now.is!))); g.fillStyle = '#17191b'; g.beginPath(); g.arc(x, y + 5.5, 10.5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y + 5.5, 7.5, 0, 7); g.fill(); }
}
/** A dimension line with a point at each end. */
export function dim(p: Pens, x0: number, y0: number, x1: number, y1: number, o: { tone?: string; text?: string; tx?: number; ty?: number; align?: CanvasTextAlign; size?: number; show?: number } = {}) {
  p.at(o.show ?? 1, () => { const { g } = p, L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), tone = o.tone ?? INK.acc, n = Math.min(13, L / 2.6), m = n * 0.36; g.save(); g.translate(x0, y0); g.rotate(a); g.strokeStyle = g.fillStyle = tone; g.lineWidth = 2.2; g.beginPath(); g.moveTo(n * 0.8, 0); g.lineTo(L - n * 0.8, 0); g.stroke(); for (const [at, s] of [[0, 1], [L, -1]] as const) { g.beginPath(); g.moveTo(at, 0); g.lineTo(at + s * n, -m); g.lineTo(at + s * n, m); g.closePath(); g.fill(); } g.restore(); if (o.text) p.text(o.text, o.tx ?? (x0 + x1) / 2, o.ty ?? (y0 + y1) / 2 - 10, { size: o.size ?? WORD, tone, align: o.align ?? 'center', bold: true }); });
}
/** A short line from an edge to its dimension line. */
export function lead(p: Pens, x0: number, y0: number, x1: number, y1: number, tone: string = INK.acc) { const { g } = p; g.save(); g.globalAlpha *= 0.65; g.strokeStyle = tone; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); }
/** Something of the customer's that does not move: a wall, a mount. */
export function solid(p: Pens, x: number, y: number, w: number, h: number, tone = '#6d7478') { const { g } = p; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#2a2e31'; g.fillRect(x, y, w, h); g.strokeStyle = tone; g.lineWidth = 2; g.beginPath(); for (let a = x - h; a < x + w; a += 13) { g.moveTo(a, y + h); g.lineTo(a + h, y); } g.stroke(); g.restore(); g.strokeStyle = tone; g.lineWidth = 2; g.strokeRect(x, y, w, h); }
/** Two axes and a curve that fills the room under it. All in the units of the axes; `to` in those of x. */
export function area(p: Pens, b: { x: number; y: number; w: number; h: number }, pts: Pt[], o: { x: number; y: number; from?: number; to: number; tone?: string; fill?: number; line?: number; axes?: boolean; dot?: boolean }): Pt {
  const { g } = p, X = (v: number) => b.x + (v / o.x) * b.w, Y = (v: number) => b.y + b.h - (v / o.y) * b.h, from = o.from ?? pts[0][0], cut = pts.filter(([x]) => x > from && x < o.to), of = (x: number) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++; const [a, c] = [pts[i - 1], pts[i]], u = Math.min(1, Math.max(0, (x - a[0]) / (c[0] - a[0] || 1))); return a[1] + u * (c[1] - a[1]); }, line: Pt[] = [[from, of(from)], ...cut, [o.to, of(o.to)]];
  if (o.fill) { p.path([[X(from), Y(0)], ...line.map(([x, y]): Pt => [X(x), Y(y)]), [X(o.to), Y(0)]]); g.save(); g.globalAlpha *= o.fill; g.fillStyle = o.tone ?? INK.c2; g.fill(); g.restore(); }
  if (o.axes !== false) { g.strokeStyle = INK.line; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.stroke(); }
  p.path(line.map(([x, y]): Pt => [X(x), Y(y)]), false); g.strokeStyle = o.tone ?? INK.c2; g.lineWidth = o.line ?? 4; g.lineJoin = 'round'; g.stroke(); const e = line[line.length - 1], end: Pt = [X(e[0]), Y(e[1])]; if (o.dot) { g.fillStyle = '#fff'; g.beginPath(); g.arc(end[0], end[1], 6, 0, 7); g.fill(); } return end;
}
/** A level across a plot, dashed. */
export function level(p: Pens, x0: number, x1: number, y: number, tone: string, show = 1) { p.at(show, () => { const { g } = p; g.save(); g.setLineDash([11, 7]); g.strokeStyle = tone; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, y); g.lineTo(mix(x0, x1, show), y); g.stroke(); g.restore(); }); }

const HOLE = Array.from({ length: 180 }, (_, i) => (i * 2 * Math.PI) / 180);
/** The motor cut across: the case, its insulation, and the charge with its hole after a web of `y` mm. `R`: inside the insulation, mm. `glow`: how bright the gas is. */
export function section(p: Pens, port: Port, s: { x: number; y: number; k: number; R: number; ins: number; wall: number; burned?: number; glow?: number; hush?: number }) {
  const { g } = p, k = s.k, b = s.burned ?? 0, glow = s.glow ?? 0, disc = (r: number) => { g.beginPath(); g.arc(s.x, s.y, r * k, 0, 7); }, X = (r: number, a: number): Pt => [s.x + r * k * Math.sin(a), s.y - r * k * Math.cos(a)];
  const fire = (path: () => void, w = 1) => { if (glow <= 0.01) return; g.save(); g.globalCompositeOperation = 'lighter'; for (const [wide, a] of [[16, 0.14], [8, 0.32], [3.2, 0.95]] as const) { path(); g.strokeStyle = `rgba(255,${wide > 7 ? 130 : 226},${wide > 7 ? 40 : 170},${a * glow})`; g.lineWidth = wide * w; g.stroke(); } g.restore(); };
  const gas = (path: () => void) => { path(); g.fillStyle = '#0d0e0f'; g.fill('evenodd'); if (glow > 0.01) { const G = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.R * k); G.addColorStop(0, `rgba(255,226,170,${0.9 * glow})`); G.addColorStop(1, `rgba(255,120,40,${0.6 * glow})`); g.fillStyle = G; g.fill('evenodd'); } };
  p.at(s.hush ?? 1, () => { disc(s.R + s.ins + s.wall); g.fillStyle = STEEL; g.fill(); disc(s.R + s.ins); g.fillStyle = RUBBER; g.fill(); }); const paint = () => { const G = g.createLinearGradient(0, s.y - s.R * k, 0, s.y + s.R * k); G.addColorStop(0, '#cf8d50'); G.addColorStop(1, '#8f5a2c'); g.fillStyle = G; };
  if (port.kind === 'end') { disc(s.R); paint(); g.fill(); if (glow > 0.01) { gas(() => disc(s.R)); fire(() => disc(s.R - 1)); } return; } // the whole face burns at once
  if (port.kind === 'sticks') { gas(() => disc(s.R)); for (const [x, y] of sticksAt(port, s.R)) { const ro = port.stickD / 2 - b, ri = port.stickBore / 2 + b; if (ro <= ri) continue; const ring = (r: number) => () => { g.beginPath(); g.arc(s.x + x * k, s.y - y * k, r * k, 0, 7); }; g.beginPath(); g.arc(s.x + x * k, s.y - y * k, ro * k, 0, 2 * Math.PI); g.closePath(); g.moveTo(s.x + (x + ri) * k, s.y - y * k); g.arc(s.x + x * k, s.y - y * k, ri * k, 0, 2 * Math.PI, true); paint(); g.fill('evenodd'); fire(ring(ro), 0.8); fire(ring(ri), 0.8); } return; }
  const free = port.kind === 'rod', line = free ? HOLE.map(() => Math.min(s.R, port.boreD / 2 + b)) : frontRadii(port, b, HOLE).map((r) => Math.min(s.R, r)), out = () => p.path(line.map((r, i) => X(r, HOLE[i]))); disc(s.R); paint(); g.fill(); gas(out); fire(out);
  if (free && port.rodD / 2 > b) { disc(port.rodD / 2 - b); paint(); g.fill(); fire(() => disc(port.rodD / 2 - b)); }
}
/** The colour of a temperature, from cool steel to white heat. */
const HEAT: [number, number[]][] = [[20, [62, 78, 90]], [120, [96, 92, 90]], [260, [150, 78, 44]], [700, [214, 96, 38]], [1500, [255, 170, 84]], [2800, [255, 240, 212]]];
export const heatTone = (T: number) => { let i = 1; while (i < HEAT.length - 1 && HEAT[i][0] < T) i++; const [a, x] = HEAT[i - 1], [b, y] = HEAT[i], u = Math.min(1, Math.max(0, (T - a) / (b - a))); return `rgb(${x.map((v, j) => Math.round(v + u * (y[j] - v))).join(',')})`; };
