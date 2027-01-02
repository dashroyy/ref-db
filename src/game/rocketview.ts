// A painted rocket as a flat drawing: its skin (rocketskin.ts) laid round the body, the nose and the fins, strip by strip, with the shine of its finish. For the large drawing on the card of the fly-off (rocketbody.ts) and the small pictures of the paint shop.
//
//   drawOn(g, skin, view)   `view`: where it stands, how large it is, how far it has turned. Everything in the units of the canvas as it is set
import { BODY_LONG, FIN, TAU, type Skin } from './rocketskin.ts';
import type { Paint } from '../lib/game/rocketpaint.ts';
import { metalOf } from '../lib/game/rocketpaint.ts';

/** `x`, `y`: the axis, and the foot of the body. `R`: its radius. `spin`: how far it has turned, rad. `fins`: where each fin stands round the body, rad, and `span`: how far they have grown, 0 to 1. `nose`: its length in radii and its outline, 1 at the foot to 0 at the tip. `dots`: of the canvas for one unit. `bell`: the nozzle under it. */
export interface View { x: number; y: number; R: number; spin: number; fins: readonly number[]; span: number; nose: { long: number; at(u: number): number }; dots: number; finish: Paint['finish']; bell?: boolean }
type Stops = [number, string][];
/** What a mirror shows from the left edge to the right one: the dark wood, the bright sky, the lamp, the ground. */
const MIRROR: Record<'gold' | 'copper' | 'chrome', Stops> = {
  gold: [[0, '#3d2608'], [0.07, '#8a5d17'], [0.16, '#f6d27a'], [0.27, '#fff3c6'], [0.35, '#eab544'], [0.5, '#b57f22'], [0.62, '#7c5212'], [0.74, '#c8932d'], [0.86, '#f0c864'], [0.94, '#8f6018'], [1, '#3a2407']],
  copper: [[0, '#321308'], [0.07, '#7c3b1f'], [0.16, '#eaa27c'], [0.27, '#ffe0cd'], [0.35, '#d98358'], [0.5, '#a5552f'], [0.62, '#6c3219'], [0.74, '#b9643a'], [0.86, '#e69d74'], [0.94, '#7e3d20'], [1, '#2f1207']],
  chrome: [[0, '#1b2127'], [0.06, '#59646d'], [0.14, '#e9eff3'], [0.25, '#ffffff'], [0.34, '#aab7c1'], [0.47, '#5c6973'], [0.56, '#2d363d'], [0.64, '#77858f'], [0.78, '#c9d3da'], [0.88, '#f2f6f8'], [0.95, '#5f6a73'], [1, '#1a2026']],
};
/** The light from the left on what is round, by the finish: a soft one on gloss, none on matt, a hard one on metallic paint; on bare metal the mirror has it already. */
const LIGHT: Record<Paint['finish'], Stops> = (() => {
  const shade = (edge: number, high: number, line: number): Stops => [[0, `rgba(8,12,18,${edge})`], [0.13, `rgba(8,12,18,${0.3 * edge})`], [0.24, `rgba(255,255,255,${0.5 * high})`], [0.285, `rgba(255,255,255,${high + line})`], [0.33, `rgba(255,255,255,${0.45 * high})`], [0.46, 'rgba(255,255,255,0.02)'], [0.64, `rgba(8,12,18,${0.25 * edge})`], [0.87, `rgba(8,12,18,${0.8 * edge})`], [1, `rgba(8,12,18,${1.15 * edge})`]];
  return { gloss: shade(0.5, 0.3, 0.28), matt: shade(0.5, 0.1, 0), metallic: [[0, 'rgba(5,8,13,0.72)'], [0.1, 'rgba(5,8,13,0.3)'], [0.2, 'rgba(255,255,255,0.3)'], [0.28, 'rgba(255,255,255,0.72)'], [0.36, 'rgba(255,255,255,0.22)'], [0.5, 'rgba(5,8,13,0.14)'], [0.68, 'rgba(5,8,13,0.46)'], [0.84, 'rgba(255,255,255,0.14)'], [0.92, 'rgba(5,8,13,0.4)'], [1, 'rgba(5,8,13,0.78)']] as Stops, gold: shade(0.3, 0.16, 0.14), copper: shade(0.3, 0.16, 0.14), chrome: shade(0.3, 0.16, 0.14) };
})();
const across = (g: CanvasRenderingContext2D, x: number, R: number, stops: Stops) => { const q = g.createLinearGradient(x - R, 0, x + R, 0); for (const [o, c] of stops) q.addColorStop(o, c); return q; };
const mirrorOf = (f: Paint['finish']): Stops | null => (metalOf(f) ? MIRROR[f as keyof typeof MIRROR] : null);

/** A sheet laid round a cylinder of radius R round (x, top …): a strip at the edge holds more of the way round than one in the middle. */
function wrap(g: CanvasRenderingContext2D, sheet: HTMLCanvasElement, x: number, top: number, R: number, tall: number, spin: number, dots: number, finish: Paint['finish']) {
  const n = Math.max(20, Math.round(2 * R * dots)), sw = sheet.width, sh = sheet.height, mirror = mirrorOf(finish); if (mirror) { g.fillStyle = across(g, x, R, mirror); g.fillRect(x - R, top, 2 * R, tall); }
  for (let i = 0; i < n; i++) { const a = Math.asin(-1 + (2 * i) / n), b = Math.asin(-1 + (2 * (i + 1)) / n), u = (((0.5 + (a + spin) / TAU) % 1) + 1) % 1, wide = Math.max(1, ((b - a) / TAU) * sw); g.drawImage(sheet, Math.min(u * sw, sw - 1), 0, Math.max(0.5, Math.min(wide, sw - u * sw)), sh, x - R + (2 * R * i) / n, top, (2 * R) / n + 0.35 / dots, tall); }
  g.fillStyle = across(g, x, R, LIGHT[finish]); g.fillRect(x - R, top, 2 * R, tall);
}
let spare: HTMLCanvasElement | null = null; // the nose is laid round a cylinder first, and then drawn in row by row
function cone(g: CanvasRenderingContext2D, s: Skin, v: View, top: number) {
  const k = v.dots, L = v.nose.long * v.R, w = Math.ceil(2 * v.R * k) + 2, hh = Math.max(2, Math.ceil(L * k)); spare ??= document.createElement('canvas'); if (spare.width < w || spare.height < hh) { spare.width = Math.max(w, spare.width); spare.height = Math.max(hh, spare.height); } const q = spare.getContext('2d')!; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, spare.width, spare.height); q.setTransform(k, 0, 0, k, 0, 0); wrap(q, s.nose, v.R, 0, v.R, L, v.spin, k, v.finish);
  g.save(); const d = new Path2D(), pts: [number, number][] = Array.from({ length: 31 }, (_, i) => { const u = 1 - (1 - i / 30) ** 1.8; return [v.R * v.nose.at(u), top - L * u]; }); pts.forEach(([r, y], i) => (i ? d.lineTo(v.x - r, y) : d.moveTo(v.x - r, y))); [...pts].reverse().forEach(([r, y]) => d.lineTo(v.x + r, y)); d.closePath(); g.clip(d); // the clip has the clean edge, the rows are a little wider
  for (let i = 0; i < hh; i++) { const r = v.R * v.nose.at(1 - (i + 0.5) / hh) + 0.6 / k; g.drawImage(spare, 0, i, 2 * v.R * k, 1, v.x - r, top - L + (i * L) / hh, 2 * r, L / hh + 0.4 / k); } g.restore();
}
function fins(g: CanvasRenderingContext2D, s: Skin, v: View, front: boolean) {
  const mirror = mirrorOf(v.finish), W = s.fin.width, H = s.fin.height, out = FIN.out * v.R * v.span, tall = FIN.tall * v.R, top = v.y - 2.76 * v.R;
  for (const { c, z } of v.fins.map((a) => ({ c: Math.cos(a + v.spin), z: Math.sin(a + v.spin) })).filter((q) => q.z > 0 === front).sort((p, q) => p.z - q.z)) { // z: towards the eye
    const x0 = v.x + v.R * 0.97 * c, wide = out * c, half = 0.055 * v.R * Math.abs(z) + 0.02 * v.R, side = c < 0 ? -1 : 1, lit = 0.5 - 0.3 * c + 0.28 * z; if (Math.abs(wide) < 0.3 / v.dots) { /* edge on */ }
    const outline = (e: number) => { const d = new Path2D(), y = (u: number) => top + (u / FIN.tall) * tall; d.moveTo(x0 - side * half, y(0)); d.lineTo(x0 + wide + e, y(2)); d.lineTo(x0 + wide + e, y(FIN.tall)); d.lineTo(x0 - side * half, y(2.72)); d.closePath(); return d; };
    g.fillStyle = '#14181c'; g.fill(outline(side * 2 * half)); // its edge
    g.save(); const d = outline(0); g.clip(d); if (mirror) { const q = g.createLinearGradient(x0, top, x0 + wide + 0.25 * side * v.R, top + tall); for (const [o, col] of [[0, 9], [0.3, 7], [0.48, 3], [0.6, 2], [0.8, 4], [1, 5]] as const) q.addColorStop(o, mirror[col][1]); g.fillStyle = q; g.fill(d); }
    g.transform(wide / W || 1e-4, 0, 0, tall / H, x0, top); g.drawImage(s.fin, 0, 0); g.restore();
    const a = lit > 0.55 ? 0.42 * (lit - 0.55) : 0.9 * (0.55 - lit); g.fillStyle = lit > 0.55 ? `rgba(255,255,255,${a})` : `rgba(8,12,18,${a})`; g.fill(d); g.strokeStyle = 'rgba(8,12,18,0.4)'; g.lineWidth = 0.025 * v.R; g.stroke(d);
  }
}
/** The whole rocket, from what is behind to what is in front. */
export function drawOn(g: CanvasRenderingContext2D, s: Skin, v: View) {
  const { x, y, R } = v, top = y - BODY_LONG * R, mirror = mirrorOf(v.finish), steel: Stops = [[0.2, '#15181b'], [0.42, '#8b949b'], [0.8, '#1b1f22']]; fins(g, s, v, false);
  const quad = (a: number, b: number, from: number, to: number, c: string | CanvasGradient) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - a, from); g.lineTo(x + a, from); g.lineTo(x + b, to); g.lineTo(x - b, to); g.closePath(); g.fill(); };
  if (v.bell !== false) quad(0.43 * R, 0.57 * R, y + 0.14 * R, y + 0.58 * R, across(g, x, 0.6 * R, steel)); quad(R, 0.72 * R, y, y + 0.33 * R, s.tail.metal && mirror ? across(g, x, R, mirror) : s.tail.hex); quad(R, 0.72 * R, y, y + 0.33 * R, across(g, x, R, LIGHT[v.finish])); quad(R, 0.72 * R, y, y + 0.33 * R, 'rgba(8,12,18,0.18)'); // the cone at the foot looks down, so it is a little darker
  wrap(g, s.body, x, top, R, BODY_LONG * R, v.spin, v.dots, v.finish); cone(g, s, v, top); g.fillStyle = 'rgba(8,12,18,0.42)'; g.fillRect(x - R, top - 0.018 * R, 2 * R, 0.036 * R); fins(g, s, v, true);
}
