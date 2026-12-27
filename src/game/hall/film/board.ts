// The big screen on a stand that the film rolls into the aisle for what is only a drawing: the player's motor as it is drawn, and later the charge, of which nothing is shown but the result.
import * as THREE from 'three';
import { drawingOf } from '../../../lib/game/drawing.ts';
import { ease, portSays } from '../../../lib/game/film.ts';
import { motorSection, section } from '../../../lib/game/sketch.ts';
import { CHARGE } from '../../materials.ts';
import { FONT } from '../screens.ts';
import { TONE } from '../shell.ts';
import { act, built, span, type Maker, type Set3 } from './stage.ts';

type Pen = CanvasRenderingContext2D;
const WIDE = 2.6, TALL = 1.4625, MID = 1.42;
/** The stand with its screen: a picture of 16 : 9 that is painted anew as long as something moves on it. */
function* stand(s: Set3) {
  const group = built(s, (b) => { b.box('body', TONE.black, [WIDE + 0.09, TALL + 0.09, 0.05], [0, MID, -0.03], { r: 0.4, c: 0.012 }); b.box('body', TONE.dark, [WIDE * 0.5, TALL * 0.5, 0.07], [0, MID, -0.08], { r: 0.55, c: 0.012 }); for (const e of [-1, 1]) { b.box('body', TONE.mid, [0.07, MID + 0.2, 0.05], [e * 0.42, (MID + 0.2) / 2, -0.10], { r: 0.45 }); b.box('body', TONE.mid, [0.07, 0.05, 0.86], [e * 0.42, 0.10, -0.06], { r: 0.45 }); for (const z of [-1, 1]) b.bar('body', 0x202428, 0.05, 0.035, [e * 0.42, 0.05, -0.06 + z * 0.38], 'x', { r: 0.75 }); } b.box('body', TONE.mid, [0.80, 0.05, 0.05], [0, 0.34, -0.10], { r: 0.45 }); b.box('body', TONE.black, [0.12, 0.012, 0.003], [0, MID - TALL / 2 - 0.022, -0.003], { r: 0.3 }); }); yield;
  const W = s.low ? 1024 : 1600, H = (W * 9) / 16, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const c = canvas.getContext('2d')!, map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.generateMipmaps = true; const m = new THREE.MeshBasicMaterial({ map }), face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL), m); face.position.set(0, MID, 0.0005); group.add(face); const outer = new THREE.Group(); outer.add(group);
  return { group: outer, W, H, c, fresh() { map.needsUpdate = true; }, dispose() { map.dispose(); m.dispose(); } };
}
const NEAR = span(-WIDE / 2 - 0.03, WIDE / 2 + 0.03, MID - TALL / 2 - 0.05, MID + TALL / 2 + 0.05);
/** A picture of its own to draw on beforehand. */
const sheetOf = (W: number, H: number) => { const e = document.createElement('canvas'); e.width = W; e.height = H; return e.getContext('2d')!; };
const ATTR = /([\w-]+)="([^"]*)"/g, TAG = /<(path|circle|text)\b([^>]*?)(?:\/>|>([^<]*)<\/\1>)/g;
/** Draws what drawing.ts writes as SVG. `lines`: only the outlines, and what hides behind the parts. */
export function paint(c: Pen, svg: string, lines = false, bold = 1) {
  for (const [, tag, rest, words] of svg.matchAll(TAG)) {
    const a = Object.fromEntries([...rest.matchAll(ATTR)].map((m) => [m[1], m[2]])), wide = Number(a['stroke-width'] ?? 0), fill = a.fill ?? (tag === 'text' ? '#000' : 'none'); if (lines && (tag !== 'path' || (a.stroke && wide < 0.2) || (!a.stroke && fill !== '#fff'))) continue;
    c.save(); if (a.transform) { const r = a.transform.match(/rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/); if (r) { c.translate(Number(r[2]), Number(r[3])); c.rotate((Number(r[1]) * Math.PI) / 180); c.translate(-Number(r[2]), -Number(r[3])); } }
    if (tag === 'text') { c.fillStyle = fill; c.font = `${a['font-weight'] ?? 500} ${a['font-size'] ?? 2.5}px ${FONT}`; c.textAlign = a['text-anchor'] === 'middle' ? 'center' : a['text-anchor'] === 'end' ? 'right' : 'left'; c.textBaseline = 'alphabetic'; c.fillText((words ?? '').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>'), Number(a.x ?? 0), Number(a.y ?? 0)); c.restore(); continue; }
    const p = tag === 'path' ? new Path2D(a.d) : new Path2D(); if (tag === 'circle') p.arc(Number(a.cx), Number(a.cy), Number(a.r), 0, 7); if (fill !== 'none') { c.fillStyle = fill; c.fill(p, a['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero'); } if (a.stroke && a.stroke !== 'none') { c.strokeStyle = a.stroke; c.lineWidth = bold * (lines ? Math.max(0.3, wide) : wide); c.lineCap = (a['stroke-linecap'] as CanvasLineCap) ?? 'butt'; c.lineJoin = 'round'; c.setLineDash((a['stroke-dasharray'] ?? '').split(' ').filter(Boolean).map(Number)); c.stroke(p); } c.restore();
  }
}
const head = (c: Pen, W: number, H: number, name: string, right: string) => { c.fillStyle = '#17364a'; c.fillRect(0, 0, W, H * 0.085); c.fillStyle = '#eef3f6'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `600 ${H * 0.044}px ${FONT}`; c.fillText(name, W * 0.022, H * 0.045); c.textAlign = 'right'; c.fillStyle = '#b9c9d3'; c.font = `500 ${H * 0.036}px ${FONT}`; c.fillText(right, W * 0.978, H * 0.045); c.textAlign = 'left'; };
/** Only what lies left of `x` px. */
const upTo = (c: Pen, x: number, H: number, f: () => void) => { if (x <= 0) return; c.save(); c.beginPath(); c.rect(0, 0, x, H); c.clip(); f(); c.restore(); };

/** Drawings and orders: the drawing of the player's motor grows on the screen, first its outlines, then the rest of it, and at the end it is let go. */
export const drawingAct: Maker = function* (s) {
  const st = yield* stand(s), { W, H, c } = st; yield; const q = drawingOf(s.real, 142, 66), k = Math.min((0.97 * W) / q.w, (0.77 * H) / q.h), x0 = (W - k * q.w) / 2, y0 = H * 0.095 + (0.78 * H - k * q.h) / 2, a = sheetOf(W, H), b = sheetOf(W, H); yield;
  for (const [p, lines] of [[a, true], [b, false]] as const) { p.setTransform(k, 0, 0, k, x0, y0); paint(p, q.svg, lines, 1.7); p.setTransform(1, 0, 0, 1, 0, 0); yield; }
  const rows = [['Diameter', `${s.d.caseOd} mm`], ['Wall', `${+s.d.wall.toFixed(1)} mm`], ['Scale', `1 : ${q.scale}`], ['Number', String(s.qty)]], name = s.real.name?.trim() || 'Your motor'; let last = -1;
  return act({ group: st.group, near: () => NEAR, way: [-0.16, 0.05, 1], say: 'Your motor on the drawing board',
    show(part) {
      if (Math.abs(part - last) < 0.004) return; last = part; c.fillStyle = '#f4f4ef'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d5dce0'; c.lineWidth = 1; const g = W / 40; c.globalAlpha = 0.55; c.beginPath(); for (let x = g; x < W; x += g) { c.moveTo(x, H * 0.085); c.lineTo(x, H * 0.88); } for (let y = H * 0.085 + g; y < H * 0.88; y += g) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); c.globalAlpha = 1;
      const one = ease(0.04, 0.52, part) * W, two = ease(0.40, 0.84, part) * W; upTo(c, one, H, () => c.drawImage(a.canvas, 0, 0)); upTo(c, two, H, () => { c.drawImage(b.canvas, 0, 0); }); for (const [x, on] of [[one, part < 0.55], [two, part > 0.38 && part < 0.86]] as const) if (on) { const m = c.createLinearGradient(x - W * 0.05, 0, x, 0); m.addColorStop(0, 'rgba(45,120,180,0)'); m.addColorStop(1, 'rgba(45,120,180,0.30)'); c.fillStyle = m; c.fillRect(x - W * 0.05, H * 0.085, W * 0.05, H * 0.795); c.fillStyle = '#2d78b4'; c.fillRect(x - 1.5, H * 0.085, 3, H * 0.795); }
      head(c, W, H, name, 'Section'); c.fillStyle = '#e3e6e4'; c.fillRect(0, H * 0.88, W, H * 0.12); c.fillStyle = '#9aa5ab'; c.fillRect(0, H * 0.88, W, 2); const seen = ease(0.55, 0.75, part); c.globalAlpha = seen; rows.forEach(([l, v], i) => { const x = W * (0.022 + 0.165 * i); c.textBaseline = 'middle'; c.fillStyle = '#5b676e'; c.font = `500 ${H * 0.030}px ${FONT}`; c.fillText(l, x, H * 0.912); c.fillStyle = '#15191c'; c.font = `600 ${H * 0.042}px ${FONT}`; c.fillText(v, x, H * 0.960); }); c.globalAlpha = 1;
      const ok = ease(0.90, 0.95, part); if (ok > 0) { c.globalAlpha = ok; c.fillStyle = '#23714a'; c.beginPath(); c.roundRect(W * 0.70, H * 0.900, W * 0.278, H * 0.078, H * 0.01); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 ${H * 0.040}px ${FONT}`; c.fillText('Checked, orders are out', W * 0.839, H * 0.941); c.textAlign = 'left'; c.globalAlpha = 1; } st.fresh();
    }, dispose: st.dispose });
};

/** The charge. It is made in another building, and the game does not show how: here is only the drawing of what comes back. The outline of the port as it was designed, and then the charge in its colour. */
export const chargeAct: Maker = function* (s) {
  const st = yield* stand(s), { W, H, c } = st; yield; const d = s.d, side = motorSection(d), cross = section(d), tone = `#${(CHARGE[d.propellant ?? 'a'] ?? CHARGE.a).toString(16).padStart(6, '0')}`, dark = `#${new THREE.Color(tone).multiplyScalar(0.72).getHexString()}`;
  const of = (svg: string) => [...svg.matchAll(/<path([^>]*)\/>/g)].map((m) => Object.fromEntries([...m[1].matchAll(ATTR)].map((q) => [q[1], q[2]]))), long = of(side.svg).filter((p) => ['case', 'insulation', 'charge', 'grid'].includes(p['data-part'])).map((p) => ({ ...p, path: new Path2D(p.d) })) as (Record<string, string> & { path: Path2D })[], ring = of(cross).filter((p) => p.class !== 'k-front').map((p) => ({ ...p, path: new Path2D(p.d) })) as (Record<string, string> & { path: Path2D })[]; yield;
  const R = d.caseOd / 2, L = d.grainLength, xs = [-L / 2 - 0.9 * R, L / 2 + 0.7 * R], k = Math.min((0.60 * W) / (xs[1] - xs[0]), (0.52 * H) / (2 * R)), kr = Math.min((0.27 * W) / (2 * R), (0.52 * H) / (2 * R)), cy = H * 0.44, cx = W * 0.335 - (k * (xs[0] + xs[1])) / 2, rx = W * 0.825; let last = -1;
  const lay = (p: Pen, x: number, z: number, list: typeof long, f: (q: (typeof long)[number], z: number) => void) => { p.save(); p.translate(x, cy); p.scale(z, z); for (const q of list) f(q, z); p.restore(); }, thin = 2.2 * (W / 1600);
  const shell: Record<string, string> = { case: '#aab4bd', insulation: '#4a4d50', grid: '#7f8a94' }, walls = sheetOf(W, H), full = sheetOf(W, H); yield;
  lay(walls, cx, k, long.filter((q) => q['data-part'] !== 'charge'), (q) => { walls.fillStyle = shell[q['data-part']] ?? '#888'; walls.fill(q.path, 'evenodd'); }); lay(walls, rx, kr, ring.filter((q) => q.class === 'k-case' || q.class === 'k-ins' || q.class === 'k-sleeve' || q.class === 'k-fill'), (q) => { walls.fillStyle = { 'k-case': '#aab4bd', 'k-ins': '#4a4d50', 'k-sleeve': '#c9b27a', 'k-fill': '#8fb3c4' }[q.class]!; walls.fill(q.path, 'evenodd'); });
  lay(full, cx, k, long.filter((q) => q['data-part'] === 'charge'), (q) => { full.fillStyle = q.class === 'k-prop2' ? dark : tone; full.fill(q.path, 'evenodd'); }); lay(full, rx, kr, ring.filter((q) => q.class === 'k-prop' || q.class === 'k-prop2' || q.class === 'k-gas'), (q) => { full.fillStyle = q.class === 'k-gas' ? '#10161b' : q.class === 'k-prop2' ? dark : tone; full.fill(q.path, 'evenodd'); }); yield;
  const rim = (list: typeof long, x: number, z: number, on: number) => lay(c, x, z, list, (q) => { if (list === port) { const e = (1.5 * thin) / z; c.beginPath(); c.rect(-1e5, -1e5, 2e5, 1e5 - e); c.rect(-1e5, e, 2e5, 1e5); c.clip(); /* a charge without a port has no edge on the axis */ } c.lineWidth = thin / z; c.strokeStyle = '#f0d9a0'; c.setLineDash([on * 6 * L, 9 * L]); c.stroke(q.path); }), port = long.filter((q) => q['data-part'] === 'charge'), hole = ring.filter((q) => q.class === 'k-gas'), says = portSays(d), parts = d.segments && d.segments > 1 ? `${d.segments} pieces` : 'one piece';
  return act({ group: st.group, near: () => NEAR, way: [0.16, 0.05, 1], say: 'This is done in another building',
    show(part) {
      if (Math.abs(part - last) < 0.004) return; last = part; c.fillStyle = '#10161b'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(130,160,180,0.10)'; c.lineWidth = 1; c.beginPath(); const g = W / 40; for (let x = g; x < W; x += g) { c.moveTo(x, H * 0.085); c.lineTo(x, H * 0.80); } for (let y = H * 0.085 + g; y < H * 0.80; y += g) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
      c.drawImage(walls.canvas, 0, 0); const line = ease(0.10, 0.46, part), fill = ease(0.46, 0.82, part); if (fill > 0) { c.globalAlpha = fill; c.drawImage(full.canvas, 0, 0); c.globalAlpha = 1; } if (line > 0) { rim(port, cx, k, line); rim(hole, rx, kr, line); } c.setLineDash([]);
      c.strokeStyle = 'rgba(223,233,239,0.55)'; c.lineWidth = thin * 0.6; c.setLineDash([W * 0.014, W * 0.004, W * 0.003, W * 0.004]); c.beginPath(); c.moveTo(cx + k * xs[0], cy); c.lineTo(cx + k * xs[1], cy); c.stroke(); c.setLineDash([]); head(c, W, H, 'The charge: the result', 'Cut along and across'); c.fillStyle = '#93a3ad'; c.textAlign = 'center'; c.font = `500 ${H * 0.036}px ${FONT}`; c.fillText('Along the motor', W * 0.335, H * 0.755); c.fillText('Across it', rx, H * 0.755);
      c.fillStyle = '#1b2830'; c.fillRect(0, H * 0.80, W, H * 0.20); c.textAlign = 'left'; c.fillStyle = '#f2f6f8'; c.font = `600 ${H * 0.062}px ${FONT}`; c.fillText('This is done in another building', W * 0.022, H * 0.865); c.fillStyle = '#b9c9d3'; c.font = `500 ${H * 0.042}px ${FONT}`; c.globalAlpha = ease(0.3, 0.5, part); c.fillText(`${says.startsWith('no ') ? `N${says.slice(1)}` : `The port: ${says}`}. The charge is ${parts}.`, W * 0.022, H * 0.945); c.globalAlpha = 1; st.fresh();
    }, dispose: st.dispose });
};
