// The skin of a test rocket of the weekly fly-off, unrolled and painted on canvases: its colours, its pattern, and the logo and the name on both sides. One painter for both pictures, so that they agree: the film lays it on its rockets (rocketcoat.ts), and the card and the
// paint shop lay it round a flat drawing (rocketview.ts). What can be chosen is in src/lib/game/rocketpaint.ts, the shapes are in rocketbody.ts.
//
//   skinOf(look, mode, wide)   body, nose and fin as canvases. `mode`: 'eye' leaves bare metal open, for a drawing that shines through it; 'film' gives it its colour; 'mask' paints how rough and how metallic every place is
//   placesOf(paint)            where the logo and the name stand
//
// Everything is in radii of the body. Round it: 0 to 2π, the front in the middle, the back at both edges, so a circle on the skin is a circle on the rocket. Down it: 0 at the foot of the nose, BODY_LONG at the foot of the body, and up the nose below 0.
import { blend, lum, type Mark } from '../lib/game/mark.ts';
import { colourOf, inkOn, letteringOn, metalOf, type Paint, type PatternKey, type Skin as Ink } from '../lib/game/rocketpaint.ts';
import { paintName } from './livery.ts';
import { paintLogo } from './logo.ts';

/** How long the body is, and the fin from its root to its outer edge and from its highest point to its lowest. */
export const BODY_LONG = 8.5, FIN = { out: 1.25, tall: 3.3 };
export const TAU = 2 * Math.PI, FRONT = Math.PI;
export interface Look { mark: Mark; name: string; paint: Paint; /** How long its nose is. */ nose: number }
export type Mode = 'eye' | 'film' | 'mask';
export interface Skin { body: HTMLCanvasElement; nose: HTMLCanvasElement; fin: HTMLCanvasElement; /** The cone behind the body has the colour of the fins where the foot of the body has it. */ tail: Ink }

// ---- what bare metal is, for the film ----
/** GAME: the colours of the metals as a mirror has them (lighter than they look, because the eye sees them times what they mirror), and how rough they are. Set by eye, on the pad at night and by day. */
export const METALS: Record<string, { film: string; rough: number }> = { copper: { film: '#e08a5f', rough: 0.24 }, chrome: { film: '#e6ebee', rough: 0.14 }, gold: { film: '#f2b743', rough: 0.2 } };
/** How rough and how metallic the paint is. */
export const COATS: Record<Paint['finish'], { rough: number; metal: number; clear: number; clearRough: number }> = { gloss: { rough: 0.42, metal: 0, clear: 0.55, clearRough: 0.2 }, matt: { rough: 0.86, metal: 0, clear: 0, clearRough: 1 }, metallic: { rough: 0.36, metal: 0.62, clear: 0.9, clearRough: 0.1 }, copper: { rough: 0.4, metal: 0, clear: 0.25, clearRough: 0.14 }, chrome: { rough: 0.4, metal: 0, clear: 0.25, clearRough: 0.1 }, gold: { rough: 0.4, metal: 0, clear: 0.25, clearRough: 0.12 } };

// ---- a pen that knows paint from metal ----
interface Pen { g: CanvasRenderingContext2D; fill(c: Ink, d: Path2D): void; line(c: Ink, d: Path2D, wide: number): void; /** Letters and logos: a sheet of their own, `w` by `h`, which is then laid down as often as it is wanted. `k`: dots for one radius. */ print(w: number, h: number, k: number, f: (g: CanvasRenderingContext2D, k: number) => void): HTMLCanvasElement }
const byte = (v: number) => Math.round(255 * Math.max(0, Math.min(1, v)));
function penOn(g: CanvasRenderingContext2D, mode: Mode, p: Paint): Pen {
  const coat = COATS[p.finish], metal = METALS[p.finish], data = (rough: number, m: number) => `rgb(0, ${byte(rough)}, ${byte(m)})`, style = (c: Ink) => (mode === 'mask' ? (c.metal ? data(metal.rough, 1) : data(coat.rough, coat.metal)) : c.metal ? metal.film : c.hex);
  const way = (c: Ink, f: (s: string) => void) => { const hole = mode === 'eye' && c.metal; if (hole) g.globalCompositeOperation = 'destination-out'; f(hole ? '#000' : style(c)); g.globalCompositeOperation = 'source-over'; };
  return { g, fill: (c, d) => way(c, (s) => { g.fillStyle = s; g.fill(d); }), line: (c, d, wide) => way(c, (s) => { g.strokeStyle = s; g.lineWidth = wide; g.stroke(d); }),
    print(w, h, k, f) { const c = document.createElement('canvas'), q = c.getContext('2d')!; c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); f(q, k); if (mode === 'mask') { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = data(0.5, 0); q.fillRect(0, 0, c.width, c.height); } return c; } };
}
const box = (x: number, y: number, w: number, h: number, r = 0) => { const d = new Path2D(); if (r) d.roundRect(x, y, w, h, r); else d.rect(x, y, w, h); return d; }, ring = (from: number, to: number) => box(-0.1, from, TAU + 0.2, to - from), poly = (...p: [number, number][]) => { const d = new Path2D(); p.forEach(([x, y], i) => (i ? d.lineTo(x, y) : d.moveTo(x, y))); d.closePath(); return d; };
/** What crosses the seam at the back is painted on both sides of it. */
const round = (q: Pen, f: () => void) => { for (const d of [-TAU, 0, TAU]) { q.g.save(); q.g.translate(d, 0); f(); q.g.restore(); } };

// ---- where the logo and the name stand ----
/** The part of the body that a pattern leaves to them, and how high the letters of a name that runs up the body may be. */
const ROOM: Record<PatternKey, { from: number; to: number; tall: number }> = { plain: { from: 0.5, to: 6.3, tall: 1.66 }, bands: { from: 1.02, to: 6.3, tall: 1.66 }, roll: { from: 0.72, to: 6.3, tall: 1.66 }, stripes: { from: 0.6, to: 6.3, tall: 1.4 }, halves: { from: 0.45, to: 6.35, tall: 1.66 }, pins: { from: 0.62, to: 6.3, tall: 1.5 }, chequers: { from: 1.2, to: 6.2, tall: 1.66 }, spiral: { from: 0.55, to: 6.3, tall: 1.45 }, sunburst: { from: 1.0, to: 6.3, tall: 1.66 }, flames: { from: 1.5, to: 6.35, tall: 1.6 }, dazzle: { from: 0.55, to: 6.3, tall: 1.45 } }; // further down the fins stand in front of them
const BAND = 1.45, GAP: Partial<Record<PatternKey, number>> = { halves: 0.85, spiral: 0.5, dazzle: 0.45, pins: 0.44 };
/** `logo`: the top of it and its side. `name`: from and to down the body, and its height across; on a band that is the band. `split`: the middle between the two. */
export interface Places { logo: { y: number; side: number }; name: { from: number; to: number; tall: number }; split: number }
export function placesOf(p: Paint): Places {
  const { from, to, tall } = ROOM[p.pattern], gap = GAP[p.pattern] ?? 0.24, room = to - from, band = p.name === 'band', side = Math.min(p.logo === 'large' ? 2.4 : 1.9, band ? room - gap - BAND : 0.47 * room), long = band ? BAND : room - gap - side, spare = band ? Math.max(0, room - side - gap - long) * 0.3 : 0, a = from + spare;
  return p.at === 'high' ? { logo: { y: a, side }, name: { from: a + side + gap, to: a + side + gap + long, tall }, split: a + side + 0.5 * gap } : { logo: { y: a + long + gap, side }, name: { from: a, to: a + long, tall }, split: a + long + 0.5 * gap };
}

// ---- the patterns ----
/** A frame as coach painters have it: a strong line and a fine one inside it, the corners cut in. */
function coachLine(q: Pen, c: Ink, x: number, y: number, w: number, h: number) { const way = (i: number, r: number) => { const d = new Path2D(), [a, b, e, f] = [x + i, y + i, x + w - i, y + h - i]; d.moveTo(a + r, b); d.lineTo(e - r, b); d.arc(e, b, r, Math.PI, Math.PI / 2, true); d.lineTo(e, f - r); d.arc(e, f, r, -Math.PI / 2, Math.PI, true); d.lineTo(a + r, f); d.arc(a, f, r, 0, -Math.PI / 2, true); d.lineTo(a, b + r); d.arc(a, b, r, Math.PI / 2, 0, true); d.closePath(); return d; }; q.line(c, way(0, 0.2), 0.075); q.line(c, way(0.12, 0.2), 0.035); }
/** Tongues of fire that hang from a line, x to the right, pointing down: [where, how far down, how far its tip leans over], with round bays between them. */
function tongues(from: number, all: [x: number, tip: number, lean: number, bay: number][], wide: number): Path2D { const d = new Path2D(); d.moveTo(all[0][0] - wide / 2, from); let px = all[0][0] - wide / 2, py = all[0][3]; d.lineTo(px, py); all.forEach(([x, tip, lean], i) => { const tx = x + lean, next = all[i + 1]?.[3] ?? all[0][3], nx = x + wide / 2, half = 0.5 * wide; d.bezierCurveTo(px + 0.62 * half, py - 0.02, tx - 0.5 * half - 0.55 * lean, mid(py, tip, 0.45), tx, tip); d.bezierCurveTo(tx + 0.02 * half - 0.1 * lean, mid(next, tip, 0.55), nx - 0.68 * half, next - 0.02, nx, next); px = nx; py = next; }); d.lineTo(px, from); d.closePath(); return d; }
const mid = (a: number, b: number, k: number) => a + (b - a) * k;
/** The tongues of the flames round the body: short over the logo, long down both sides, each leaning its own way. */
const FIRES = 10, FIRE: [number, number, number, number][] = Array.from({ length: FIRES }, (_, i) => { const x = ((i + 0.5) * TAU) / FIRES, off = Math.abs(((x + Math.PI / 2) % Math.PI) - Math.PI / 2) /* from the middle of the nearest side that bears the logo */, k = off < 0.5 ? 0 : off < 1.1 ? 1 : 2; return [x, [1.3, 2.35, 5.1][k] + (i % 2 ? 0.2 : 0), (i % 2 ? 0.2 : -0.16) * (1 + 0.8 * k), [0.42, 0.55, 0.85][k]]; });
/** The blocks of the dazzle: corners, the way of its stripes in degrees, how far apart they are. Each is another game with the eye. Over the whole way round, from the tip of the longest nose to the foot. */
const BLOCKS: [corners: [number, number][], way: number, step: number][] = (() => { const rows = [-8, -3.1, 0.35, 2.7, 4.9, 6.9, 9], bend = [0, 0.75, -0.55, 0.6, -0.7, 0.5, 0], out: [[number, number][], number, number][] = [], ways = [62, -28, 12, -58, 35, -12, 74, -40, 22, -66, 48, 5, -35, 58, -18, 40, -72, 28], cols = 3; for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols; c++) { const x = (k: number, row: number) => (k * TAU) / cols + 0.34 * (k % cols ? (row % 2 ? 1 : -1) : 0) + (k % cols ? 0 : 0), y = (k: number, row: number) => rows[row] + (k % 2 ? 1 : -1) * bend[row] * (k % cols ? 1 : 0.4); out.push([[[x(c, r), y(c, r)], [x(c + 1, r), y(c + 1 === cols ? 0 : c + 1, r)], [x(c + 1, r + 1), y(c + 1 === cols ? 0 : c + 1, r + 1)], [x(c, r + 1), y(c, r + 1)]], ways[(r * cols + c) % ways.length], [0.62, 0.86, 0.5, 0.74][(r + 2 * c) % 4]]); } return out; })();
function dazzle(q: Pen, c: Ink, blocks: typeof BLOCKS) { for (const [corners, way, step] of blocks) { const g = q.g; g.save(); g.clip(poly(...corners)); const x = corners.reduce((s, p) => s + p[0], 0) / 4, y = corners.reduce((s, p) => s + p[1], 0) / 4; g.translate(x, y); g.rotate((way * Math.PI) / 180); const d = new Path2D(); for (let i = -12; i <= 12; i++) d.rect(-9, i * step, 18, 0.52 * step); q.fill(c, d); g.restore(); } }

/** The pattern on the body and on up the nose, under the logo and the name. */
function pattern(q: Pen, p: Paint, at: Places, nose: boolean, L: number) {
  const two = colourOf(p, 'second'), cone = colourOf(p, 'nose'), foot = colourOf(p, 'fins'), { from, to } = ROOM[p.pattern], every = (n: number, f: (x: number, i: number) => void, off = 0) => { for (let i = 0; i < n; i++) f(((i + off) * TAU) / n, i); };
  if (p.pattern === 'bands') { if (nose) { q.fill(two, ring(-0.62 * L, -0.62 * L + 0.34)); return; } q.fill(two, ring(0.14, 0.62)); q.fill(two, ring(0.74, 0.86)); q.fill(two, ring(6.95, 7.07)); q.fill(two, ring(7.19, 7.85)); }
  else if (p.pattern === 'roll') { if (nose) return; q.fill(cone, ring(0, 0.4)); q.fill(two, ring(0.4, 0.54)); q.fill(foot, ring(7.95, 8.6)); q.fill(two, ring(7.81, 7.95)); every(4, (x, i) => { if (i % 2 === 0) { q.fill(two, box(x, 6.85, TAU / 4, 0.4)); q.fill(two, box(x - TAU / 4, 7.25, TAU / 4, 0.4)); } }, 0.5); } // quarters round the body, in two rows: a film shows how it rolls
  else if (p.pattern === 'stripes') { const { y, side } = at.logo, free: [number, number] = [y - 0.14, y + side + 0.14]; for (const middle of [0, FRONT, TAU]) for (const s of [-1, 1]) for (const [a, w] of [[0.84, 0.3], [1.22, 0.09]]) { const x = middle + s * a - (s < 0 ? w : 0), cuts: [number, number][] = nose ? [[-9, 0.1]] : 0.5 * side > a - 0.1 ? [[-0.1, free[0]], [free[1], 9]] : [[-0.1, 9]]; for (const [u, v] of cuts) if (v > u) q.fill(two, box(x, u, w, v - u)); } }
  else if (p.pattern === 'halves') { if (nose) return; const d = new Path2D(); d.moveTo(-0.1, 9); for (let i = -2; i <= 130; i++) { const x = (i * TAU) / 128; d.lineTo(x, at.split + 0.42 * Math.sin(x - FRONT)); } d.lineTo(TAU + 0.1, 9); d.closePath(); q.fill(two, d); }
  else if (p.pattern === 'pins') { if (nose) { every(8, (x) => { q.fill(two, box(x - 0.035, -9, 0.07, 9.2)); }, 0.5); q.fill(two, ring(-0.2, -0.13)); q.fill(two, ring(-0.08, -0.045)); return; }
    q.fill(two, ring(0.1, 0.175)); q.fill(two, ring(0.23, 0.265)); q.fill(two, ring(8.2, 8.275)); q.fill(two, ring(8.11, 8.145)); round(q, () => { for (const x of [0, FRONT]) { const s = at.logo.side + 0.36, w = at.name.tall + 0.34; coachLine(q, two, x - s / 2, at.logo.y - 0.18, s, s); if (p.name === 'up') coachLine(q, two, x - w / 2, at.name.from - 0.04, w, at.name.to - at.name.from + 0.08); } for (const x of [FRONT / 2, 1.5 * FRONT]) for (const d of [-0.16, 0, 0.16]) q.fill(two, box(x + d - (d ? 0.0175 : 0.0375), 0.5, d ? 0.035 : 0.075, 7.35)); }); }
  else if (p.pattern === 'chequers') { const a = TAU / 12; if (nose) { q.fill(two, ring(-L - 0.1, -0.8 * L)); return; } const d = new Path2D(); for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) if ((r + i) % 2) d.rect(i * a - 0.002, r < 2 ? r * a : BODY_LONG - (6 - r) * a, a + 0.004, a + 0.002); q.fill(two, d); }
  else if (p.pattern === 'spiral') { const rise = 4.6, wide = 1.02; for (let k = -6; k < 8; k++) { const y = (k * rise) / 2 + 0.55; q.fill(two, poly([-0.1, y - 0.1 * (rise / TAU)], [TAU + 0.1, y + rise * (1 + 0.1 / TAU)], [TAU + 0.1, y + wide + rise * (1 + 0.1 / TAU)], [-0.1, y + wide - 0.1 * (rise / TAU)])); } }
  else if (p.pattern === 'sunburst') { const w = TAU / 24; every(12, (x) => { if (nose) { q.fill(two, box(x - w / 2, -9, w, 9.1)); return; } const off = Math.abs(((x + Math.PI / 2) % Math.PI) - Math.PI / 2), long = off < 1.25 ? from - 0.25 : 4.2, up = off < 1.25 ? BODY_LONG - to - 0.25 : 3.1; q.fill(two, poly([x - w / 2, -0.01], [x + w / 2, -0.01], [x, long])); q.fill(two, poly([x - w / 2, BODY_LONG + 0.01], [x + w / 2, BODY_LONG + 0.01], [x, BODY_LONG - up])); }, 0.5); }
  else if (p.pattern === 'flames') { const w = TAU / FIRES; if (nose) { q.fill(two, ring(-0.42 * L, 0.1)); q.g.save(); q.g.scale(1, -1); const up = FIRE.map(([x, , lean, bay], i): [number, number, number, number] => [x, 0.42 * L + (i % 2 ? 0.3 : 0.2) * L, 0.7 * lean, 0.42 * L + 0.02 + 0 * bay]); q.fill(two, tongues(0.3 * L, up, w)); q.g.restore(); return; }
    const hot: Ink = { hex: blend(two.hex, '#fff3c4', 0.42), metal: false }; q.fill(two, tongues(-0.1, FIRE, w)); if (!two.metal && lum(two.hex) > 0.09) { const core = FIRE.map(([x, tip, lean, bay]): [number, number, number, number] => [x, mid(bay, tip, 0.62), 0.62 * lean, 0.45 * bay]); q.g.save(); const d = new Path2D(); for (const [x, tip, lean] of core) { const y = 0.1, h = tip - y, r = 0.15; d.moveTo(x, y); d.bezierCurveTo(x + r, y + 0.12 * h, x + 0.9 * r, y + 0.4 * h, x + lean, tip); d.bezierCurveTo(x - 0.9 * r + 0.3 * lean, y + 0.45 * h, x - r, y + 0.16 * h, x, y); } q.fill(hot, d); q.g.restore(); } }
  else if (p.pattern === 'dazzle') dazzle(q, two, BLOCKS);
}
/** The pattern on a fin: 0 at its root, FIN.out at its outer edge; 0 at its highest point, FIN.tall at its lowest. Its front edge goes from (0, 0) to (out, 2). */
function finPattern(q: Pen, p: Paint) {
  const two = colourOf(p, 'second'), { out: W, tall: H } = FIN, edge = (a: number, b: number) => poly([-0.1, a - 0.16], [W + 0.1, a + 2.16], [W + 0.1, b + 2.16], [-0.1, b - 0.16]);
  if (p.pattern === 'bands') q.fill(two, box(0.68, -0.1, 0.3, H + 0.2)); else if (p.pattern === 'roll') q.fill(two, box(W - 0.24, -0.1, 0.4, H + 0.2)); else if (p.pattern === 'stripes') { q.fill(two, edge(0.34, 0.68)); q.fill(two, edge(0.82, 0.92)); } else if (p.pattern === 'halves') q.fill(two, edge(1.05, 9));
  else if (p.pattern === 'pins') { const d = (i: number) => poly([i, 2.2 * i + 0.1], [W - i, 2 + 0.55 * i], [W - i, H - 1.5 * i], [i, 2.7 - 0.95 * i]); q.line(two, d(0.16), 0.07); q.line(two, d(0.27), 0.032); }
  else if (p.pattern === 'chequers') { const a = W / 3, d = new Path2D(); for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) if ((r + c) % 2 === 0) d.rect(c * a, H - (r + 1) * a, a + 0.002, a + 0.002); q.fill(two, d); }
  else if (p.pattern === 'spiral') for (const y of [0.25, 1.75]) q.fill(two, poly([-0.1, y - 0.07], [W + 0.1, y + 0.98], [W + 0.1, y + 1.7], [-0.1, y + 0.65]));
  else if (p.pattern === 'sunburst') { const c: [number, number] = [-0.12, 2.5]; for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.36, b = a + 0.18, far = (v: number): [number, number] => [c[0] + 6 * Math.cos(v), c[1] + 6 * Math.sin(v)]; q.fill(two, poly(c, far(a), far(b))); } }
  else if (p.pattern === 'flames') { q.g.save(); q.g.transform(W, 2, 0, 1, 0, 0); q.fill(two, tongues(-0.3, [[1 / 6, 1.35, 0.05, 0.3], [0.5, 1.7, -0.05, 0.34], [5 / 6, 1.0, 0.05, 0.28]], 1 / 3)); q.g.restore(); }
  else if (p.pattern === 'dazzle') dazzle(q, two, [[[[0, 0], [W, 0], [W, 1.9], [0, 1.25]], -30, 0.44], [[[0, 1.25], [W, 1.9], [W, 4], [0, 4]], 52, 0.5]]);
}

// ---- the logo and the name ----
/** The name on a band goes this far round the body, in radii: a little over a third of the way, 58 degrees to each side. Wider, and its first and last letters lie on the edge of what one sees and are gone. */
const NAME_WIDE = 2.02;
function lettering(q: Pen, l: Look, at: Places, k: number) {
  const { mark, name, paint: p } = l, logo = letteringOn(p, mark, 'logo'), words = letteringOn(p, mark, 'name'), enamel = (hex: string): Ink => ({ hex, metal: false }), g = q.g, fine = Math.max(k, 90); // the letters are painted finer than a small skin and then made small, so that they stay clean
  const plate = (x: number, y: number, w: number, h: number, s: typeof logo) => { q.fill(enamel(s.ground), box(x - w / 2, y, w, h, 0.17)); q.line(enamel(s.line), box(x - w / 2 + 0.075, y + 0.075, w - 0.15, h - 0.15, 0.11), 0.035); };
  const { side, y } = at.logo, N = at.name, long = N.to - N.from, band = p.name === 'band', shown = { ...mark, lay: 'word' as const };
  if (band && name) { q.fill(words.plate ? enamel(words.ground) : colourOf(p, 'second'), ring(N.from, N.to)); q.fill(enamel(words.ink), ring(N.from + 0.07, N.from + 0.115)); q.fill(enamel(words.ink), ring(N.to - 0.115, N.to - 0.07)); }
  const i = words.plate ? 0.17 : 0.06, w = band ? NAME_WIDE : long - 2 * i, h = band ? long - 0.46 : N.tall - 2 * i, sign = q.print(side, side, fine, (c, d) => paintLogo(c, mark, 0, 0, side * d, logo.ground)), word = name ? q.print(w, h, fine, (c, d) => paintName(c, { name, mark: shown }, w * d, h * d, words.ground, words.ink)) : null;
  for (const x of [0, FRONT, TAU]) { // the back is half at the one edge and half at the other
    if (logo.plate) plate(x, y - 0.1, side + 0.2, side + 0.2, logo); g.drawImage(sign, x - side / 2, y, side, side); if (!word) continue;
    if (band) g.drawImage(word, x - w / 2, N.from + 0.23, w, h);
    else { if (words.plate) plate(x, N.from, N.tall, long, words); g.save(); g.translate(x - h / 2, N.to - i); g.rotate(-Math.PI / 2); g.drawImage(word, 0, 0, w, h); g.restore(); } // it runs up the body, as it is sprayed on a motor
  }
}

// ---- all of it ----
/** `wide`: dots round the body. `bare`: without the logo and the name, for the small pictures of the patterns. */
export function skinOf(l: Look, mode: Mode, wide: number, bare = false): Skin {
  const p = l.paint, k = wide / TAU, at = placesOf(p), sheet = (w: number, h: number, top: number, f: (q: Pen) => void) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w * k)); c.height = Math.max(2, Math.round(h * k)); const g = c.getContext('2d')!; g.setTransform(c.width / w, 0, 0, c.height / h, 0, (-top * c.height) / h); f(penOn(g, mode, p)); return c; };
  const joint = (q: Pen, y: number) => { if (mode === 'mask') return; q.g.fillStyle = 'rgba(0,0,0,0.2)'; q.g.fill(ring(y - 0.012, y + 0.012)); };
  const body = sheet(TAU, BODY_LONG, 0, (q) => { q.fill(colourOf(p, 'body'), ring(-1, 10)); pattern(q, p, at, false, l.nose); joint(q, 3.05); joint(q, 6.78); if (!bare) lettering(q, l, at, k); });
  const nose = sheet(TAU, l.nose, -l.nose, (q) => { q.fill(colourOf(p, 'nose'), ring(-l.nose - 1, 1)); pattern(q, p, at, true, l.nose); }), fin = sheet(FIN.out, FIN.tall, 0, (q) => { q.fill(colourOf(p, 'fins'), box(-1, -1, 9, 9)); finPattern(q, p); });
  return { body, nose, fin, tail: colourOf(p, p.pattern === 'roll' ? 'fins' : p.pattern === 'halves' ? 'second' : 'body') };
}
/** Is the whole nose, or the whole fin, in one colour? Then the film needs no picture for it. */
export const plainNose = (p: Paint) => ['plain', 'roll', 'halves'].includes(p.pattern), plainFin = (p: Paint) => p.pattern === 'plain';
export const shines = (p: Paint) => !!metalOf(p.finish) || p.finish === 'metallic';
export { inkOn };
