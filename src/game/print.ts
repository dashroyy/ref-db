// A printable model of the motor: every part as a solid of its own, closed, in millimetres, with a gap all round so that the parts slide together, and with its colour. It starts from the same outlines
// as the picture and the mass (outline.ts), and from the same skin of the charge (chargemesh.ts), so the model shows the motor that was designed.
// It is a model to look at, never motor hardware: at most half the size, walls as thick as a printer needs instead of as thick as the pressure needs, and no threads, seals or holes for bolts. The page says so.
import * as THREE from 'three';
import { threeMf, zip, type Placed, type Solid } from '../lib/game/threemf.ts';
import { stl } from '../lib/game/stl.ts';
import { boltsOf, caseWall, pinsAt, solidsOf, type Pt } from '../lib/game/outline.ts';
import { coneOf, closureOf, grainOd, insertOf, insulationZones, chargeOf, metalOf, nozzlesOf, type MotorDesign } from '../lib/game/motor.ts';
import { at200, scaledPort, sizeOf } from '../lib/game/size.ts';
import { PAINTS } from '../lib/game/stock.ts';
import type { Port } from '../lib/grain.ts';
import { farOf } from '../lib/grain.ts';
import { FULL, arcAt, sectionOf, type Arc } from './geometry.ts';
import { SHRINK, chargeMesh } from './chargemesh.ts';
import { frontOf, frontShape } from '../lib/game/front.ts';
import { loosePieces } from './freeprint.ts';
import { isLoose } from '../lib/game/free.ts';
import { CHARGE } from './materials.ts';

export interface Printing { longest: number; cut: boolean; gap: number; together: boolean } // the longest part and the gap between two parts, mm; a quarter cut out; put together, or lying side by side for the printer
export const PRINT: Printing = { longest: 200, cut: true, gap: 0.2, together: false };
/** Never larger than half the real size, and the thinnest walls that print well: of metal, of insulation, and of the charge; the least step in the insulation, the shell of the closure, and the thinnest sleeve, mm. */
export const MOST = 0.5, THIN = { wall: 1.4, liner: 1.2, web: 1.6, step: 0.6, shell: 1, rim: 0.6, least: 0.4 };

/** What a solid was made from, mm of the model: for a file with true faces (cad.ts). `turn`: an outline turned about a line along the axis, through the point `at`. `plate`: flat, from the axis to R, with round holes on a circle. `bar`: a block along the axis,
 * outward from it at the angle th, and across. `pin`: round, standing outward at th. `charge`: one piece of it, length by length, with the web that the taper of its port has taken away at its front end and its rear end. */
export type Form = { kind: 'turn'; o: Pt[]; arc: Arc; at?: [y: number, z: number] } | { kind: 'plate'; x: [number, number]; R: number; n: number; ring: number; r: number; arc: Arc } | { kind: 'bar'; x: [number, number]; r: [number, number]; t: [number, number]; th: number }
  | { kind: 'pin'; x: number; th: number; r: number; from: number; to: number } | { kind: 'charge'; lengths: { x: [number, number]; R: number; port: Port | null; cut: [number, number] }[]; arc: Arc };
export type Mesh = { v: number[]; t: number[]; form?: Form };
/** One printed part. `o`: its outline in the axes of the motor, or of its nozzle if there are `n` of them on a circle of radius `ring`. `from`: the end of the motor from which it slides in. mm of the model. */
export interface Part { key: string; name: string; color: string; o: Pt[]; n: number; ring: number; meshes: Mesh[]; from: 'front' | 'rear' | ''; inside: '' | 'case' | 'closure'; main: Pt[][]; own: Pt[][]; make?: (o: Pt[]) => Mesh[]; outline?: Pt[]; raw?: Pt[]; shown?: Pt[][] } // `meshes`: with `n` each is a copy, otherwise they are one solid together. `inside`: what it slides into. `main` and `own`: what stands in the way of others that slide along the axis of the motor, and along that of a nozzle. `shown`: what a flat drawing shows of it above the axis, if that is not its outline
export interface PrintSet { parts: Part[]; scale: number; notes: string[]; thinnest: { mm: number; name: string }; size: number }

const TAU = 2 * Math.PI, EPS = 1e-6;
const area = (o: Pt[]) => o.reduce((s, [x, r], i) => { const [X, R] = o[(i + 1) % o.length]; return s + x * R - X * r; }, 0) / 2;

// ---- outlines ----

/** Without double points and points on a straight line, anticlockwise. */
function clean(o: Pt[], near = 0.01): Pt[] {
  let p = o.map(([x, r]): Pt => [x, Math.max(0, r)]); for (let again = true; again && p.length > 3; ) { again = false; for (let i = 0; i < p.length && p.length > 3; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < near || (l > EPS ? Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / l < near / 4 : true)) { p.splice(i, 1); again = true; i--; } } }
  if (area(p) < 0) p = p.reverse(); return p;
}
const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/** Does an outline cross itself nowhere? */
export function simple(o: Pt[]): boolean {
  const n = o.length; if (n < 3 || !(area(o) > 1e-4)) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = o[i], b = o[(i + 1) % n], c = o[j], d = o[(j + 1) % n]; if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0])) continue; if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return false; } return true;
}
/** The outline with every face moved in by `by`, and the axis left where it is. `out`: how far a face, from its middle, moves out instead. */
function inset(o: Pt[], by: number, out: (x: number, r: number) => number = () => 0): Pt[] {
  let p = clean(o); for (let k = 0; k < 40; k++) {
    const n = p.length, e = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, by: a[1] < EPS && b[1] < EPS ? 0 : by - out((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; });
    const q = p.map((v, i): Pt => { const a = e[(i + n - 1) % n], b = e[i], det = a.nx * b.ny - a.ny * b.nx; if (Math.abs(det) < 0.05) { const m = (a.by + b.by) / 2; return [v[0] + (m * (a.nx + b.nx)) / 2, Math.max(0, v[1] + (m * (a.ny + b.ny)) / 2)]; } const x = (a.by * b.ny - b.by * a.ny) / det, y = (b.by * a.nx - a.by * b.nx) / det, l = Math.hypot(x, y), s = Math.min(1, (3 * Math.max(Math.abs(a.by), Math.abs(b.by))) / (l || 1)); return [v[0] + x * s, Math.max(0, v[1] + y * s)]; });
    // an edge that has turned round was shorter than the corner that was cut away: it goes, and the rest is moved in again
    let worst = -1, least = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = (q[j][0] - q[i][0]) * (p[j][0] - p[i][0]) + (q[j][1] - q[i][1]) * (p[j][1] - p[i][1]), l = (p[j][0] - p[i][0]) ** 2 + (p[j][1] - p[i][1]) ** 2; if (d < -1e-9 && (worst < 0 || l < least)) { worst = i; least = l; } }
    if (worst < 0 || n < 5) return clean(q); const j = (worst + 1) % n, m: Pt = [(p[worst][0] + p[j][0]) / 2, p[worst][1] < EPS || p[j][1] < EPS ? 0 : (p[worst][1] + p[j][1]) / 2]; p = p.flatMap((v, i) => (i === worst ? [m] : i === j ? [] : [v]));
  } return clean(o);
}
/** What of an outline lies between two places along the axis. */
function between(o: Pt[], a: number, b: number): Pt[] {
  const side = (p: Pt[], at: number, keep: 1 | -1) => p.flatMap((u, i): Pt[] => { const w = p[(i + 1) % p.length], inU = (u[0] - at) * keep >= 0, inW = (w[0] - at) * keep >= 0, cut: Pt = [at, u[1] + ((w[1] - u[1]) * (at - u[0])) / (w[0] - u[0] || 1)]; return inU ? (inW ? [u] : [u, cut]) : inW ? [cut] : []; }); return side(side(o, a, 1), b, -1);
}
/** The metal of an outline at a place along the axis: from which radius to which. */
export function spans(o: Pt[], x: number): [number, number][] { const r: number[] = []; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; if (a[0] <= x !== b[0] <= x) r.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); }); r.sort((p, q) => p - q); const out: [number, number][] = []; for (let i = 0; i + 1 < r.length; i += 2) out.push([r[i], r[i + 1]]); return out; }
/** The least room across the axis between two outlines, one inside the other. */
export const room = (p: Pt[], q: Pt[]) => { const x = q.map((v) => v[0]), a = Math.min(...x), b = Math.max(...x); let least = Infinity; for (let i = 0; i < 240; i++) { const at = a + ((b - a) * (i + 0.5)) / 240; for (const [u, v] of spans(p, at)) for (const [c, d] of spans(q, at)) least = Math.min(least, Math.max(u - d, c - v)); } return least; };
/** What stands in the way when `p` slides along the axis to its place past `others`, from the front or from the rear, mm² of its outline: 0 when it goes in freely. */
export function blocked(p: Pt[], others: Pt[][], from: 'front' | 'rear', step = 0.1): number {
  // what stands at a place is passed by all of the part that goes further in: so sweep that way, and keep all that was met
  const x = p.map((q) => q[0]), a = Math.min(...x), b = Math.max(...x), way = from === 'front' ? 1 : -1, met: [number, number][] = [], ends = others.flat().map((q) => q[0]), far = from === 'front' ? Math.min(a, ...ends) : Math.max(b, ...ends), last = from === 'front' ? b : a, n = Math.ceil(Math.abs(last - far) / step), dx = Math.abs(last - far) / n; let sum = 0;
  for (let i = 0; i < n; i++) { const at = far + way * (i + 0.5) * dx; for (const o of others) for (const [u, v] of spans(o, at)) { let lo = u, hi = v; for (let k = met.length - 1; k >= 0; k--) if (met[k][0] <= hi && met[k][1] >= lo) { lo = Math.min(lo, met[k][0]); hi = Math.max(hi, met[k][1]); met.splice(k, 1); } met.push([lo, hi]); }
    if (at > a && at < b) for (const [u, v] of spans(p, at)) for (const [q, w] of met) { const over = Math.min(v, w) - Math.max(u, q); if (over > 0.02) sum += over * dx; } } return sum;
}
/** `o` without what stands in the way of `p`, which slides in from the front, with a gap; or null if that would cut it in pieces. */
function cleared(o: Pt[], p: Pt[], gap: number): Pt[] | null {
  const x = p.map((q) => q[0]), a = Math.min(...x) - gap, b = Math.max(...x) + gap, n = Math.ceil((b - a) / 0.25), top = Array.from({ length: n + 1 }, (_, i) => Math.max(0, ...spans(p, Math.min(b - gap - 1e-6, Math.max(a + gap + 1e-6, a + ((b - a) * i) / n))).map((s) => s[1]))); for (let i = n - 1; i >= 0; i--) top[i] = Math.max(top[i], top[i + 1]);
  // the line above which nothing is in the way: from far in front, falling, to the end of the part, and down to the axis
  const g: Pt[] = clean2([[-9e3, top[0] + gap], ...top.map((r, i): Pt => [a + ((b - a) * i) / n, r + gap]), [b, -1]]), under = ([X, R]: Pt) => { if (X >= b) return false; let i = 1; while (i < g.length - 1 && g[i][0] < X) i++; const [u, v] = [g[i - 1], g[i]]; return R < u[1] + ((v[1] - u[1]) * (X - u[0])) / (v[0] - u[0] || 1); };
  const out: Pt[] = []; let gone = under(o[0]), left = -1, first = -1; const along = (s: number, t: number) => { const w: Pt[] = []; if (t > s) for (let k = Math.floor(s) + 1; k < t; k++) w.push(g[k]); else for (let k = Math.ceil(s) - 1; k > t; k--) w.push(g[k]); return w; };
  o.forEach((u, i) => {
    if (!gone) out.push(u); const v = o[(i + 1) % o.length], hits: { t: number; s: number; at: Pt }[] = [];
    for (let k = 1; k < g.length; k++) { const c = g[k - 1], d = g[k], det = (v[0] - u[0]) * (d[1] - c[1]) - (v[1] - u[1]) * (d[0] - c[0]); if (Math.abs(det) < 1e-12) continue; const t = ((c[0] - u[0]) * (d[1] - c[1]) - (c[1] - u[1]) * (d[0] - c[0])) / det, s = ((c[0] - u[0]) * (v[1] - u[1]) - (c[1] - u[1]) * (v[0] - u[0])) / det; if (t > 0 && t <= 1 && s >= 0 && s < 1) hits.push({ t, s: k - 1 + s, at: [u[0] + t * (v[0] - u[0]), u[1] + t * (v[1] - u[1])] }); }
    for (const h of hits.sort((q, w) => q.t - w.t)) { if (gone) { if (left >= 0) out.push(...along(left, h.s)); else first = h.s; out.push(h.at); } else { out.push(h.at); left = h.s; } gone = !gone; }
  }); if (first >= 0 && left >= 0) out.push(...along(left, first)); const c = clean(out); return simple(c) && area(c) > 0.75 * area(o) ? c : null;
}
const clean2 = (p: Pt[]) => p.filter((v, i) => !i || i === p.length - 1 || Math.abs(cross(p[i - 1], v, p[i + 1])) > 1e-9);
/** Two outlines that share faces, as one; and the length that they share. null when they do not make one outline. */
function joined(p: Pt[], q: Pt[]): { o: Pt[] | null; shared: number } {
  const near = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3, split = (o: Pt[], by: Pt[]) => o.flatMap((a, i): [Pt, Pt][] => { const b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), on = by.map((c): [number, Pt] => [((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / (l * l || 1), c]).filter(([t, c]) => t * l > 1e-3 && t * l < l - 1e-3 && Math.abs(cross(a, b, c)) / (l || 1) < 1e-3).sort((u, v) => u[0] - v[0]).map((v) => v[1]), row = [a, ...on, b]; return row.slice(1).map((c, k): [Pt, Pt] => [row[k], c]); }).filter(([a, b]) => !near(a, b));
  // the picture leaves a hair between some of them: what is that near is moved onto the other one
  const onto = (o: Pt[], to: Pt[]) => o.map((v): Pt => { const c = to.reduce((m, w) => (Math.hypot(w[0] - v[0], w[1] - v[1]) < Math.hypot(m[0] - v[0], m[1] - v[1]) ? w : m)); if (Math.hypot(c[0] - v[0], c[1] - v[1]) < 0.3) return c; let e = v, far = 0.3; to.forEach((a, i) => { const b = to[(i + 1) % to.length], l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = ((v[0] - a[0]) * (b[0] - a[0]) + (v[1] - a[1]) * (b[1] - a[1])) / l2; if (t <= 0 || t >= 1) return; const f: Pt = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], d = Math.hypot(f[0] - v[0], f[1] - v[1]); if (d < far) { far = d; e = f; } }); return e; });
  const P = area(p) < 0 ? [...p].reverse() : p, Q0 = area(q) < 0 ? [...q].reverse() : q, P1 = onto(P, Q0), Q = onto(Q0, P1); const a = split(P1, Q), b = split(Q, P1); let shared = 0; for (let i = a.length - 1; i >= 0; i--) { const j = b.findIndex((e) => near(e[0], a[i][1]) && near(e[1], a[i][0])); if (j >= 0) { shared += Math.hypot(a[i][0][0] - a[i][1][0], a[i][0][1] - a[i][1][1]); a.splice(i, 1); b.splice(j, 1); } }
  const all = [...a, ...b], o: Pt[] = []; if (!shared || !all.length) return { o: null, shared }; let e = all.shift()!; o.push(e[0]); while (all.length) { const i = all.findIndex((f) => near(f[0], e[1])); if (i < 0) return { o: null, shared }; [e] = all.splice(i, 1); o.push(e[0]); } const c = clean(o, 1e-3); return { o: simple(c) ? c : null, shared };
}
const mirrored = (o: Pt[]): Pt[] => o.map(([x, r]): Pt => [-x, r]).reverse();

// ---- solids ----

const turns = (r: number) => Math.min(160, Math.max(64, 8 * Math.ceil(Math.PI / Math.acos(1 - 0.02 / Math.max(1, r)) / 8)));
/** The triangles of a flat face, all anticlockwise. They come with one hand; one with no area has none of its own, so the whole face decides. */
const flatFace = (p: THREE.Vector2[], t: number[][]) => (t.reduce((s, [a, b, c]) => s + (p[b].x - p[a].x) * (p[c].y - p[a].y) - (p[c].x - p[a].x) * (p[b].y - p[a].y), 0) > 0 ? t : t.map(([a, b, c]) => [a, c, b]));
/** Turn an outline about the axis. Corners are shared, so the solid is closed. */
function turned(o: Pt[], arc: Arc = FULL): Mesh {
  const n = o.length, open = arc.to - arc.from < TAU - 1e-6, k = Math.max(8, Math.round((turns(Math.max(...o.map((q) => q[1]))) * (arc.to - arc.from)) / TAU)), cols = open ? k + 1 : k, v: number[] = [], t: number[] = [], id: number[][] = o.map(() => []);
  o.forEach(([x, r], i) => { for (let j = 0; j < cols; j++) { if (r < EPS && j) { id[i].push(id[i][0]); continue; } const th = arc.from + ((arc.to - arc.from) * j) / k; id[i].push(v.length / 3); v.push(x, r * Math.cos(th), r * Math.sin(th)); } }); const add = (a: number, b: number, c: number) => { if (a !== b && b !== c && a !== c) t.push(a, b, c); };
  for (let i = 0; i < n; i++) { const a = id[i], b = id[(i + 1) % n]; for (let j = 0; j < k; j++) { const u = (j + 1) % cols; add(a[j], a[u], b[j]); add(b[j], a[u], b[u]); } }
  const face = o.map(([x, r]) => new THREE.Vector2(x, r)); if (open) for (const [p, q, s] of flatFace(face, THREE.ShapeUtils.triangulateShape(face, []))) { add(id[p][0], id[q][0], id[s][0]); add(id[p][k], id[s][k], id[q][k]); }
  return outward({ v, t, form: { kind: 'turn', o, arc } });
}
const volume = ({ v, t }: Mesh) => { let s = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [3 * t[i], 3 * t[i + 1], 3 * t[i + 2]]; s += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) + v[a + 1] * (v[b + 2] * v[c] - v[b] * v[c + 2]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]); } return s / 6; };
/** With its triangles anticlockwise from outside. */
const outward = (m: Mesh): Mesh => { if (volume(m) < 0) for (let i = 0; i < m.t.length; i += 3) [m.t[i + 1], m.t[i + 2]] = [m.t[i + 2], m.t[i + 1]]; return m; };
/** A turned body, moved to its place beside the axis. */
const about = (m: Mesh, ring: number, th: number) => { const y = ring * Math.cos(th), z = ring * Math.sin(th); for (let j = 0; j < m.v.length; j += 3) { m.v[j + 1] += y; m.v[j + 2] += z; } if (m.form?.kind === 'turn') m.form.at = [y, z]; return m; };
/** A flat plate from the axis to R between two places, with n round holes on a circle. A cut goes through the middle of a hole, or past all of them. */
function pierced(xa: number, xb: number, R: number, n: number, ring: number, r: number, arc: Arc): Mesh {
  const open = arc.to - arc.from < TAU - 1e-6, round = (cy: number, cz: number, rad: number, a: number, b: number, k: number) => Array.from({ length: k + 1 }, (_, i) => { const t = a + ((b - a) * i) / k; return new THREE.Vector2(cy + rad * Math.cos(t), cz + rad * Math.sin(t)); }), K = turns(R), H = turns(r), at = Array.from({ length: n }, (_, i) => (i * TAU) / n);
  const side = (th: number, dir: 1 | -1) => { const c = Math.cos(th), z = Math.sin(th), P = (d: number) => new THREE.Vector2(d * c, d * z), hit = at.some((a) => Math.abs(Math.sin((a - th) / 2)) < 1e-6); return [P(0), ...(hit ? round(ring * c, ring * z, r, th + Math.PI, th + Math.PI + dir * Math.PI, H / 2) : []), P(R)]; };
  const rim = round(0, 0, R, arc.from, arc.to, Math.round((K * (arc.to - arc.from)) / TAU)), line = open ? [...side(arc.from, -1), ...rim.slice(1, -1), ...side(arc.to, 1).reverse().slice(0, -1)] : rim.slice(0, -1), holes = at.filter((a) => arcAt(a, arc) === FULL).map((a) => round(ring * Math.cos(a), ring * Math.sin(a), r, 0, TAU, H).slice(0, -1));
  if (THREE.ShapeUtils.isClockWise(line)) line.reverse(); for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); const all = [line, ...holes], flat = all.flat(), N = flat.length, v = [xa, xb].flatMap((x) => flat.flatMap((p) => [x, p.x, p.y])), t: number[] = [];
  for (const s of flatFace(flat, THREE.ShapeUtils.triangulateShape(line, holes))) { t.push(N + s[0], N + s[1], N + s[2], s[0], s[2], s[1]); }
  let o = 0; for (const h of all) { h.forEach((_, i) => { const a = o + i, b = o + ((i + 1) % h.length); t.push(a, b, N + b, a, N + b, N + a); }); o += h.length; } return outward({ v, t, form: { kind: 'plate', x: [xa, xb], R, n, ring, r, arc } });
}
/** The skin of the charge as closed solids, one for each piece: points that lie together become one. */
function chargeSolids(d: MotorDesign, arc: Arc, scale: number): Mesh[] {
  const skin = chargeMesh(d, arc), c = skin.charge, u = scale * sizeOf(d); skin.move(0); return skin.blocks.map((b, i) => {
    const v: number[] = [], t: number[] = [], seen = new Map<string, number>(), X = 1000 * scale; for (const s of [b.skin, b.fire]) { const id = (i: number) => { const p = [Math.round(s.pos[3 * i] * X * 50) / 50, Math.round(s.pos[3 * i + 1] * X * 500) / 500, Math.round(s.pos[3 * i + 2] * X * 500) / 500], k = p.join(); let j = seen.get(k); if (j === undefined) { seen.set(k, (j = v.length / 3)); v.push(...p); } return j; }; for (let i = 0; i < s.index.length; i += 3) { const [p, q, r] = [id(s.index[i]), id(s.index[i + 1]), id(s.index[i + 2])]; if (p !== q && q !== r && p !== r) t.push(p, q, r); } }
    const used = new Map<number, number>(), w: number[] = []; for (let i = 0; i < t.length; i++) { let j = used.get(t[i]); if (j === undefined) { used.set(t[i], (j = w.length / 3)); w.push(v[3 * t[i]], v[3 * t[i] + 1], v[3 * t[i] + 2]); } t[i] = j; } // only the points that a triangle uses
    const cut = (x: number) => ((c.taper ?? 0) * x * u) / c.length, form: Form = { kind: 'charge', arc, lengths: c.pieces[i].lengths.map((l) => ({ x: [(l.from - c.length / 2) * u, (l.to - c.length / 2) * u], R: ((l.od ?? c.od) / 2 - SHRINK) * u, port: l.port && scaledPort(l.port, u), cut: [cut(l.from), cut(l.to)] })) };
    return outward({ v: w, t, form });
  });
}

// ---- the motor for the printer ----

const reach = (p: Port) => (p.kind === 'circular' ? p.d : p.kind === 'rod' ? p.boreD : p.kind === 'star' ? Math.max(p.tipD, p.valleyD) : p.kind === 'slots' ? Math.max(p.coreD, Math.hypot(p.slotD, p.slotW)) : p.kind === 'drawn' ? 2 * farOf(p) : 0) / 2;
/** The same motor with walls that a printer can make at this scale. They grow outwards, so that the charge and the nozzle keep their size. */
function thicker(d: MotorDesign, scale: number, gap: number, rim = 0): { d: MotorDesign; notes: string[] } {
  const notes: string[] = [], wall = Math.max(d.wall, (THIN.wall + gap) / scale), ins = Math.max(d.insulation, (THIN.liner + gap) / scale), hot = d.hotInsulation && d.hotInsulation - ins > THIN.step / scale ? d.hotInsulation : undefined; if (wall > d.wall * 1.001 || ins > d.insulation * 1.001) notes.push('Walls that are too thin to print are drawn thicker.');
  let e: MotorDesign = { ...d, caseOd: d.caseOd + 2 * (wall - d.wall + ins - d.insulation + rim), wall, uts: (d.uts * d.wall) / wall, insulation: ins, endInsulation: Math.max(d.endInsulation ?? 2 * d.insulation, ins), ...(d.aftInsulation ? { aftInsulation: Math.max(d.aftInsulation, ins) } : {}), ...(d.domeWall ? { domeWall: 1 + ((d.domeWall - 1) * d.wall) / wall } : {}) }; if (hot) e.hotInsulation = hot; else delete e.hotInsulation; // `uts`: as strong as before, so the closure keeps its thickness
  // a thick length of insulation between two thin ones in one piece of the charge could never be put in
  if (hot && chargeOf(e).pieces.some((p) => { const od = p.lengths.map((l) => l.od ?? Infinity).filter((v, i, q) => !i || v !== q[i - 1]); return od.some((v, i) => i > 0 && i < od.length - 1 && v < od[i - 1] && v < od[i + 1]); })) { delete e.hotInsulation; notes.push('The insulation has one thickness here, or the charge could not be put in.'); }
  if (e.port.kind === 'sticks') { const { stickD, stickBore } = e.port, most = Math.max(0.2 * stickD, stickD - (2 * (THIN.web + gap)) / scale); if (stickBore > most) { e = { ...e, port: { ...e.port, stickBore: most } }; notes.push('The bores of the sticks are drawn smaller, to leave a wall that prints.'); } }
  const room = grainOd(e) / 2 - (e.hotInsulation ? e.hotInsulation - ins : 0) - (THIN.web + gap) / scale, most = Math.max(reach(e.port) + (e.draft ?? 0), e.rear ? reach(e.rear.port) + (e.draft ?? 0) : 0, (e.grooves?.d ?? 0) / 2), k = Math.min(1, room / most);
  if (rim) { // room round the holes of several nozzles: a little more in the case, until the plate that they go through has a rim that prints
    const q = solidsOf(e).find((p) => p.holes), u = scale * sizeOf(e), left = q ? Math.max(...q.outline.map((p) => p[1])) * u - (q.holes!.at + q.holes!.r) * u - gap : 1; if (left < THIN.rim && rim < 20 / scale) return thicker(d, scale, gap, rim + (THIN.rim - left + 0.05) / scale);
  }
  if (k < 0.999) { e = { ...e, port: scaledPort(e.port, k), ...(e.rear ? { rear: { ...e.rear, port: scaledPort(e.rear.port, k) } } : {}), ...(e.grooves ? { grooves: { ...e.grooves, d: e.grooves.d * k } } : {}), ...(e.draft ? { draft: e.draft * k } : {}) }; notes.push(`The port is drawn ${Math.round(100 * (1 - k))}% narrower, to leave a wall that prints.`); } return { d: e, notes };
}
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Every part of the model, in the order in which they go together. */
export function printSet(real: MotorDesign, o: Printing = PRINT): PrintSet {
  if (real.mount) { const { mount: m, ...bare } = real, set = printSet(bare, o); set.notes.push(`The ${m.kind === 'loose' ? 'sleeve round the loose charge' : 'filler round the potted charge'} is too thin to print, so the charge is drawn up to the insulation.`); return set; }
  // the longest part as long as asked: thicker walls make the ends a little longer, so go round until it fits
  const longest = (d: MotorDesign) => { const w = caseWall(d), k = sizeOf(d); return k * Math.max(d.front ? 0 : w.fx - w.bx, ...solidsOf(d, true).map((p) => { const x = p.outline.map((q) => q[0]); return Math.max(...x) - Math.min(...x); })); }, fit = (k: number) => thicker(real, k, o.gap, nozzlesOf(real) > 1 ? 1e-6 : 0); let scale = Math.min(MOST, o.longest / longest(real)), got = fit(scale); for (let i = 0; i < 4 && longest(got.d) * scale > o.longest * 1.001; i++) { scale *= (o.longest / (longest(got.d) * scale)) * 0.9995; got = fit(scale); }
  const { d, notes } = got, u = scale * sizeOf(d), by = o.gap / 2, arc = o.cut ? sectionOf(d) : FULL, q = at200(d), w = caseWall(d), L = q.grainLength / 2, Ri = w.Ri;
  const parts: Part[] = [], mm = (p: Pt[]) => p.map(([x, r]): Pt => [x * u, r * u]), colors = { case: d.paint && PAINTS[d.paint] && d.paint !== 'bare' ? PAINTS[d.paint].color : metalOf(d).color, closure: closureOf(d).color, insulation: 0x2f3b45, wrap: 0x9a6236, insert: insertOf(d).color, backing: 0x3a3d42, cone: coneOf(d).color, charge: CHARGE[d.propellant ?? 'a'] ?? CHARGE.a };
  const small = (p: Pt[]) => { for (const k of [by, by / 2]) { const e = inset(mm(p), k); if (simple(e)) return e; } return clean(mm(p)); };
  const add = (key: string, name: string, color: number, outline: Pt[], more: Partial<Part> = {}): Part => { const part: Part = { key, name, color: hex(color), o: outline, n: 1, ring: 0, meshes: [], from: '', inside: key === 'case' ? '' : ['throat', 'cone', 'wrap', 'insert', 'backing'].includes(key) ? 'closure' : 'case', main: [], own: [], make: (p) => [turned(p, arc)], ...more }; parts.push(part); return part; };
  /** Heads of bolts, one solid with the part they sit on: they are for the eye only. Each stands wholly on the flat face that looks to the front (-1) or to the rear (1), and a little in it. They are made last, because a face may still move. */
  const late: (() => void)[] = [], studs = (part: Part, mid: number, count: number, r: number, h: number, dir: 1 | -1) => late.push(() => {
    const face = part.o.flatMap((a, i) => { const b = part.o[(i + 1) % part.o.length], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); return Math.abs(a[0] - b[0]) < 1e-3 && (b[1] - a[1]) * dir > 0 && lo < mid && hi > mid ? [{ x: a[0], lo, hi }] : []; }).sort((a, b) => dir * (b.x - a.x))[0]; if (r < 0.5 || !face) return;
    const R = Math.min(r, (face.hi - face.lo) / 2 - 0.06), ring = Math.min(face.hi - R - 0.05, Math.max(face.lo + R + 0.05, mid)), x = [face.x - dir * Math.max(0.2, u), face.x + dir * h].sort((a, b) => a - b), side = Math.asin(Math.min(1, (1.3 * R) / ring)); if (R < 0.4) return;
    for (let i = 0; i < count; i++) { const th = ((i + 0.5) / count) * TAU; if (o.cut && (th < arc.from + side || th > arc.to - side)) continue; part.meshes.push(about(turned([[x[0], 0], [x[1], 0], [x[1], R], [x[0], R]]), ring, th)); }
  });

  // the case: a wound one too in one piece, with its boss and its end ring
  const { s } = w, even = (a: number, b: number, k: number) => Array.from({ length: k + 1 }, (_, i) => a + ((b - a) * i) / k), at = [...even(0, s.boss, 16), ...even(s.boss, s.dome, 30), ...even(s.ring, s.full, 12), s.end].sort((a, b) => a - b).filter((v, i, r) => !i || v - r[i - 1] > 0.05).map((v) => w.at(v));
  const body = add('case', 'Case', colors.case, small(d.front ? solidsOf(d, true).find((p) => p.part === 'case')!.outline : [...at.map((p) => p[0]), ...at.map((p) => p[1]).reverse()])), pins = pinsAt(d);
  if (pins && pins.dia * u > 1) for (let i = 0; i < pins.n; i++) { const th = (i * TAU) / pins.n, side = pins.dia / pins.to; if (o.cut && (th < arc.from + side || th > arc.to - side)) continue; const m = turned(clean([[(pins.to - 1.2) * u - by, 0], [(pins.to + 1.6) * u, 0], [(pins.to + 1.6) * u, (pins.dia * u) / 2], [(pins.to - 1.2) * u - by, (pins.dia * u) / 2]])), c = Math.cos(th), z = Math.sin(th); for (let j = 0; j < m.v.length; j += 3) { const [r, a, b] = [m.v[j], m.v[j + 1], m.v[j + 2]]; m.v[j] = pins.x * u + a; m.v[j + 1] = r * c - b * z; m.v[j + 2] = r * z + b * c; } body.meshes.push(outward({ ...m, form: { kind: 'pin', x: pins.x * u, th, r: (pins.dia * u) / 2, from: (pins.to - 1.2) * u - by, to: (pins.to + 1.6) * u } })); }

  const all = solidsOf(d), held = boltsOf(d), front = held.find((b) => b.part === 'plug'), aft = held.find((b) => b.part === 'bolts');
  // the lid goes in from the front, then what holds it, then the plug. A spring ring that stands in its groove cannot be slid in, so here it ends at the bore
  const fine = frontShape(d)?.fine, coarse = (o: Pt[]) => (fine ? o.filter((p) => !fine.has(p)) : o), bore = d.front ? frontOf(d)!.a / sizeOf(d) - 0.1 : 0; for (const key of ['lid', 'lock'] as const) for (const p of all) if (p.part === key) { const q = add(key, key === 'lid' ? 'Front lid' : 'Spring ring', colors.closure, small(key === 'lid' ? coarse(p.outline) : p.outline.map(([x, r]): Pt => [x, Math.min(r, bore)]))), lock = held.find((b) => b.part === 'lock'); if (key === 'lid' && lock) studs(q, lock.pcd * u, lock.n, lock.dia * 0.78 * u, lock.dia * u, -1); }
  const plug = add('plug', 'Front plug', colors.closure, small(coarse(all.find((p) => p.part === 'plug')!.outline))); if (front) studs(plug, front.pcd * u, front.n, front.dia * 0.78 * u, (front.dia - 1) * u, -1);

  // the insulation comes in lengths, so that the charge can go in between them
  const rubber = all.find((p) => p.part === 'insulation')!.outline, zones = insulationZones(q), lens = zones.map((z, i): [number, number, string] => [i ? z.from - L : -Infinity, z.to - L, i ? `Insulation ${i + 1}` : 'Insulation, front']); lens.push([L, Infinity, 'Insulation, rear']); const sleeves = lens.map(([a, b, name]) => ({ name, x: Math.max(a, -L - 1), o: small(between(rubber, a, b)) }));
  const loose = isLoose(d) ? loosePieces(d, u, o.gap, (THIN.wall + o.gap) / u, arc, { small, turned, each: (n, at_) => (p) => each(n, at_)(p), arcAt }) : []; // propellant that stands free, and what holds it
  const blocks = isLoose(d) ? [] : chargeSolids({ ...d, insulation: d.insulation + o.gap / scale, ...(d.hotInsulation ? { hotInsulation: d.hotInsulation + o.gap / scale } : {}) }, arc, scale), Rg = (grainOd(q) / 2) * u - o.gap, c = chargeOf(q);
  const load: { x: number; put(): void }[] = [...sleeves.map((v) => ({ x: v.x, put: () => void add('insulation', v.name, colors.insulation, v.o) })), ...blocks.map((b, i) => ({ x: c.pieces[i].from - L - 0.01, put: () => { const p = c.pieces[i], x0 = (p.from - L) * u, x1 = (p.to - L) * u, o_: Pt[] = p.lengths.flatMap((l): Pt[] => { const r = l.od ? (l.od / 2) * u - o.gap : Rg; return [[(l.from - L) * u, r], [(l.to - L) * u, r]]; }); add('charge', blocks.length > 1 ? `Charge ${i + 1}` : 'Charge', colors.charge, clean([[x1, 0], ...o_.reverse(), [x0, 0]]), { make: () => [b] }); } }))];
  for (const v of loose) load.push({ x: v.x, put: () => void add(v.key, v.name, v.steel ? 0x7f8a94 : colors.charge, v.o, { n: v.n, ring: v.ring, make: v.make, ...(v.shown ? { shown: v.shown } : {}) }) });
  // a sleeve goes in before the piece of charge that starts in it, and after the one that ends in it
  load.sort((a, b) => a.x - b.x).forEach((v) => v.put());

  // the closure without its groove and its threads, and everything that sits in it
  const plain = (p: Pt[]) => p.filter(([x, r]) => !(Math.abs(r - (Ri - 4)) < 1e-6 && (Math.abs(x - L - 34) < 1e-6 || Math.abs(x - L - 40) < 1e-6)) && !(w.thread && x > L + 40.01 && x < w.fx - 0.01 && r > Ri - 1.51 && r < Ri)), metal = all.filter((p) => p.part === 'closure'), solo = metal.filter((p) => !p.holes && !p.n), plate = metal.find((p) => p.holes), house = metal.find((p) => p.n);
  const each = (k: number, at_: number) => (p: Pt[]) => Array.from({ length: k }, (_, i) => { const th = (i * TAU) / k, own = arcAt(th, arc); return own ? [about(turned(p, own), at_ * u, th)] : []; }).flat();
  const seat = plain(solo[0].outline), close = add('closure', 'Aft closure', colors.closure, small(seat)); if (aft) studs(close, aft.pcd * u, aft.n, aft.dia * 0.78 * u, aft.dia * u, 1);
  if (plate) { // its ring, the plate with the holes and the housings of the nozzles are one part. The plate reaches a little into the ring, and the housings into the plate, so that they print as one
    const xs = plate.outline.map((p) => p[0]), R = Math.max(...plate.outline.map((p) => p[1])) * u, h = plate.holes!, a = Math.min(...xs) * u, b = Math.max(...xs) * u, r = h.r * u + by; close.main.push([[a, 0], [b, 0], [b, R], [a, R]]); close.own.push([[a, r], [b, r], [b, 9e3], [a, 9e3]]);
    const extra = close.meshes, lap = Math.min(0.3, (b - a) / 2 - by), foot = (free: number) => r + Math.min(0.8, h.at * u * Math.sin(Math.PI / h.n) - r - 0.1, free - h.at * u - r - 0.15);
    /** A housing with a foot, a flat ring round the hole: the hole is often wider than the housing, which would stand loose behind it. `free`: the inside of the ring round the plate. */
    const footed = (o: Pt[], free: number): Pt[] => {
      const p = clean(o, 1e-3), x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), x = x0 + Math.min(1, 0.7 * (x1 - x0)), low = p.reduce((m, q, i) => (q[0] < x0 + 0.05 && (m < 0 || q[1] < p[m][1]) ? i : m), -1), way = [...p.slice(low), ...p.slice(0, low)]; let k = way.length - 1; while (way[k][0] < x) k--; // from the inside of its front end round to the outside, and back from there to the end of the foot
      const [c, e] = [way[k], way[(k + 1) % way.length]], top = c[1] + ((e[1] - c[1]) * (c[0] - x)) / (c[0] - e[0] || 1), F = Math.max(foot(free), top), q = clean([...way.slice(0, k + 1), [x, top], [x, F], [b - by - lap, F], [b - by - lap, r], [way[0][0], r]], 1e-3); return simple(q) ? q : o;
    };
    close.make = (p) => { if (house) close.own[1] = footed(close.own[1], Math.min(...p.map((q) => q[1]))); return [turned(p, arc), pierced(a + by, b - by, R + by + 0.3, h.n, h.at * u, r, arc), ...(house ? each(house.n!, house.at!)(close.own[1]) : []), ...extra.splice(0)]; }; if (house) close.own.push(small(house.outline));
  }
  // a sleeve or an insert that is thinner than a line of plastic is one part with what it touches most
  const names = { wrap: 'Phenolic', insert: 'Throat insert', backing: 'Insert backing', cone: 'Exit cone' } as Record<string, string>, rest = all.filter((p) => p.part === 'throat' || p.part === 'cone').map((p) => ({ ...p }));
  for (const key of ['wrap', 'insert', 'backing']) for (const p of rest.filter((v) => v.stuff === key && !v.holes)) { if (thin([{ name: '', o: small(p.outline) }]).mm >= THIN.least) continue; const near = rest.filter((v) => v !== p && !v.holes && !v.n === !p.n && (key !== 'insert' || v.stuff !== 'cone')).map((v) => ({ v, ...joined(p.outline, v.outline) })).filter((v) => v.o).sort((a, b) => b.shared - a.shared)[0]; if (!near) continue; near.v.outline = near.o!; if (key === 'insert') near.v.stuff = 'insert'; rest.splice(rest.indexOf(p), 1); notes.push(`${names[key]}: under ${THIN.least} mm thick at this size, so it is one part with ${near.v.stuff === 'wrap' ? 'the phenolic' : near.v.stuff === 'cone' ? 'the exit cone' : key === 'insert' ? 'its sleeve' : 'the insert'}.`); }
  // the cone of a very small motor with a narrow exit can be shorter than a line of plastic: the insert ends the nozzle then
  for (const p of rest.filter((v) => v.stuff === 'cone')) { const xs = p.outline.map((v) => v[0]); if ((Math.max(...xs) - Math.min(...xs)) * u < THIN.least) { rest.splice(rest.indexOf(p), 1); notes.push(`Exit cone: under ${THIN.least} mm long at this size, so it is left out.`); } }
  let k = 0; const wraps = rest.filter((p) => p.stuff === 'wrap').length;
  for (const p of rest) {
    const name = p.stuff === 'wrap' && wraps > 1 ? `Phenolic ${++k}` : names[p.stuff], color = colors[p.stuff as 'wrap']; if (p.holes) { const xs = p.outline.map((v) => v[0]), a = Math.min(...xs) * u + by, b = Math.max(...xs) * u - by, R = Math.max(...p.outline.map((v) => v[1])) * u - by, h = p.holes, r = h.r * u + by; add(p.stuff, name, color, [[a, 0], [b, 0], [b, R], [a, R]], { own: [[[a, r], [b, r], [b, 9e3], [a, 9e3]]], make: () => [pierced(a, b, R, h.n, h.at * u, r, arc)] }); continue; }
    add(p.stuff, name, color, small(p.outline), { outline: p.outline, ...(p.n ? { n: p.n, ring: p.at! * u, make: each(p.n, p.at!) } : {}) });
  }
  for (const p of parts) p.raw = p.o;
  // Put them together. A shell of the closure that is too thin to print, or that a cut lip made so, gets thicker on the side where nothing stands: out in the open behind it
  const touches = (x: number, r: number) => all.some((p) => p.part !== 'closure' && !p.n && !p.holes && p.outline.some((a, i) => { const b = p.outline[(i + 1) % p.outline.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = ((x - a[0]) * (b[0] - a[0]) + (r - a[1]) * (b[1] - a[1])) / l; return t > -0.3 && t < l + 0.3 && Math.abs((b[0] - a[0]) * (r - a[1]) - (b[1] - a[1]) * (x - a[0])) / l < 0.3; })), free = (x: number, r: number) => (x > w.fx - 6 || r < Ri * 0.8) && x > L + 45 && !touches(x, r);
  let set: Part[] = [], shell = seat; for (let again = true; again; ) {
    again = false; const raw = parts.map((p) => (p === close ? small(shell) : p.o)); let more = 0, best = -Infinity, keep: Pick<Part, 'o' | 'from'>[] = [], order: Part[] = []; for (let round = 0; round < 4; round++) {
      parts.forEach((p, i) => { p.o = raw[i]; }); if (more) { const g = inset(mm(shell), by, (x, r) => (free(x / u, r / u) ? by + more : 0)); if (!simple(g) || parts.some((p) => p !== close && p.inside === 'closure' && p.n === 1 && clash(g, p.o) > 0.05)) { more *= 0.6; continue; } close.o = g; }
      set = sorted(parts, o.gap); const t = thin([close]).mm, stuck = set.filter((p) => p.key !== 'case' && !p.from).length, score = Math.min(t, THIN.shell) - 10 * stuck; if (score > best) { best = score; order = set; keep = parts.map(({ o: q, from }) => ({ o: q, from })); } if (t >= THIN.shell - 0.05 && !stuck) break; more += Math.max(stuck ? 0.8 : 0.3, THIN.shell - t);
    } set = order; parts.forEach((p, i) => { Object.assign(p, keep[i]); });
    // a sleeve that goes in from neither end is one part with the closure
    const p = set.find((v) => v.key === 'wrap' && !v.from && v.n === 1 && v.outline), one = p && joined(shell, p.outline!).o; if (p && one) { shell = one; parts.splice(parts.indexOf(p), 1); notes.push('One length of the phenolic is one part with the closure: it would go in from neither end.'); parts.forEach((v) => { v.o = v === close ? v.o : v.raw!; }); again = true; }
  }
  if (d.hotInsulation && set.some((p) => (p.key === 'charge' || p.key === 'insulation') && !p.from)) { const { hotInsulation: _, ...plainer } = real; const again = printSet(plainer, o); again.notes.push('The insulation has one thickness here, or the charge could not be put in.'); return again; }
  late.forEach((f) => f()); for (const p of set) { p.meshes = p.make!(p.o).concat(p.meshes); delete p.make; delete p.outline; delete p.raw; } return { parts: set, scale, notes, thinnest: thin(set), size: d.caseOd * scale };
}
/** Area that two outlines share, mm². */
function clash(p: Pt[], q: Pt[]) { const a = Math.max(Math.min(...p.map((v) => v[0])), Math.min(...q.map((v) => v[0]))), b = Math.min(Math.max(...p.map((v) => v[0])), Math.max(...q.map((v) => v[0]))), n = Math.ceil((b - a) / 0.1); let s = 0; for (let i = 0; i < n; i++) { const x = a + ((b - a) * (i + 0.5)) / n; for (const [u, v] of spans(p, x)) for (const [c, d] of spans(q, x)) s += (Math.max(0, Math.min(v, d) - Math.max(u, c)) * (b - a)) / n; } return s; }
/** What `p` meets of `q` on its way: along the axis of the motor, or along that of its nozzle. */
const inWay = (p: Part, q: Part): Pt[][] => (p.n > 1 ? (q.n > 1 ? [q.o] : q.own) : q.n > 1 ? [] : [q.o, ...q.main]);
const WAYS = ['rear', 'front'] as const;
/** The parts in an order in which each can slide to its place, and the end from which it does. Those of the closure go into it first, and then it goes into the case as one. Where a lip stands in the way, the lip goes. */
function sorted(parts: Part[], gap: number): Part[] {
  const body = parts[0], close = parts.find((p) => p.key === 'closure')!, loose = parts.filter((p) => p.inside === 'case' && p !== close), left = parts.filter((p) => p.inside === 'closure'), out: Part[] = [body], put = (p: Part, there: Part[]) => { p.from = WAYS.find((f) => there.every((q) => blocked(p.o, inWay(p, q), f) === 0)) ?? ''; };
  for (const p of loose) { put(p, out); if (p.key === 'insulation' && (p.from ? room(body.o, p.o) < gap / 2 : blocked(p.o, [body.o], 'rear') < 0.06 * area(p.o))) { const c = cleared(mirrored(body.o), mirrored(p.o), gap); if (c) body.o = mirrored(c); put(p, out); } if (p.key === 'plug') p.from = p.from && 'front'; if ((p.key === 'lid' || p.key === 'lock') && out.every((q) => blocked(p.o, inWay(p, q), 'front') === 0)) p.from = 'front'; out.push(p); }
  // The order of the parts in the closure in which the least is in the way. Then what still is goes, and with the lips cut there may be a better order. `never`: what cannot be cut, and is not tried again
  const all = [close, ...left], held = (p: Part, q: Part, f: 'front' | 'rear') => { // clear the way of p past q: a lip of q goes, or else one of p, which q passes from the other side
    const cut = (o: Pt[], by: Pt[], from: 'front' | 'rear') => { if (from === 'front') return cleared(o, by, gap); const c = cleared(mirrored(o), mirrored(by), gap); return c && mirrored(c); };
    const own = p.n > 1 && q.n === 1; if (!blocked(p.o, inWay(p, q), f)) return; const o = own ? q.own[1] : q.o, c = o && cut(o, p.o, f), e = o && cut(p.o, o, f === 'front' ? 'rear' : 'front'); if (c && (!e || area(o) - area(c) <= area(p.o) - area(e))) { if (own) q.own[1] = c; else q.o = c; } else if (e) p.o = e;
  };
  const never = all.map(() => all.map(() => [0, 0])); let nose: Part[] = []; for (let k = 0; k < 5; k++) {
    const cost = all.map((p, i) => all.map((q, j) => (p === q ? [0, 0] : WAYS.map((f, w) => never[i][j][w] + blocked(p.o, inWay(p, q), f))))); let best: number[] = [], least = Infinity;
    const go = (row: number[], sum: number) => { if (sum >= least) return; if (row.length === all.length) { best = row; least = sum; return; } for (let i = 1; i < all.length; i++) if (!row.includes(i) && !(all[i].n > 1 && all.some((q, n) => n && q.n === 1 && !row.includes(n)))) go([...row, i], sum + Math.min(...[0, 1].map((f) => row.reduce((s, q) => s + cost[i][q][f], 0)))); }; go([0], 0);
    nose = [close]; for (const i of best.slice(1)) { const p = all[i], sum = (f: number) => nose.reduce((s, q) => s + cost[i][all.indexOf(q)][f], 0); put(p, nose); if (!p.from) { const w = sum(0) <= sum(1) ? 0 : 1, f = WAYS[w]; for (const q of nose) { held(p, q, f); if (blocked(p.o, inWay(p, q), f)) never[i][all.indexOf(q)][w] = 1e3; } put(p, nose); } nose.push(p); } if (nose.every((p) => p === close || p.from)) break;
  }
  close.from = nose.every((p) => p.n > 1 || [p.o, ...p.main].every((q) => blocked(q, out.map((v) => v.o), 'rear') === 0)) ? 'rear' : ''; return [...out, ...nose];
}
/** How thin the walls get, in the tenth of each part that is thinnest: a sharp edge does not count. */
function thin(parts: Pick<Part, 'o' | 'name'>[]) { let mm = Infinity, name = ''; for (const p of parts) { const x = p.o.map((q) => q[0]), a = Math.min(...x), b = Math.max(...x), t = Array.from({ length: 80 }, (_, i) => spans(p.o, a + ((b - a) * (i + 0.5)) / 80).reduce((m, [u, v]) => Math.min(m, v - u), Infinity)).sort((u, v) => u - v)[8]; if (t < mm) { mm = t; name = p.name; } } return { mm, name }; }

// ---- the file ----

const UP = [0, 1, 0, 0, 0, 1, 1, 0, 0], DOWN = [0, 1, 0, 0, 0, -1, -1, 0, 0], LYING = [1, 0, 0, 0, 0, -1, 0, 1, 0]; // the axis upright, with the rear end or the front end on top, or lying with the cut towards the one who looks
/** The solids of the file, each where it stands. */
export function solidsFor(set: PrintSet, together: boolean): Solid[] {
  const one = (ms: Mesh[]): Mesh => { const v: number[] = [], t: number[] = []; for (const m of ms) { const b = v.length / 3; for (const c of m.v) v.push(c); for (const i of m.t) t.push(b + i); } return { v, t }; }, loose = set.parts.flatMap((p, i) => (p.n > 1 ? p.meshes.map((m, k) => ({ p, m, name: `${i + 1} ${p.name}, ${k + 1} of ${p.meshes.length}` })) : [{ p, m: one(p.meshes), name: `${i + 1} ${p.name}` }]));
  if (together) { const low = Math.max(...loose.flatMap(({ m }) => { let r = 0; for (let j = 0; j < m.v.length; j += 3) r = Math.max(r, -m.v[j + 1]); return r; })), x0 = Math.min(...loose.map(({ m }) => { let r = 0; for (let j = 0; j < m.v.length; j += 3) r = Math.min(r, m.v[j]); return r; })); return loose.map(({ p, m, name }) => ({ name, color: p.color, ...m, at: [{ turn: LYING, shift: [-x0, 0, low] }] })); }
  let x = 0, y = 0, deep = 0; const wide = Math.max(220, ...loose.map(({ m }) => { let r = 0; for (let j = 0; j < m.v.length; j += 3) r = Math.max(r, 2 * Math.hypot(m.v[j + 1], m.v[j + 2])); return r; }));
  return loose.map(({ p, m, name }) => {
    // on the end with the larger flat face, if nothing stands out of it
    const lim = [Infinity, -Infinity], xs = p.o.map((q) => q[0]), ends = [Math.min(...xs), Math.max(...xs)]; for (let j = 0; j < m.v.length; j += 3) { lim[0] = Math.min(lim[0], m.v[j]); lim[1] = Math.max(lim[1], m.v[j]); } const flat = ends.map((e, k) => (Math.abs(lim[k] - e) > 0.05 ? 0 : p.o.reduce((s, a, i) => { const b = p.o[(i + 1) % p.o.length]; return Math.abs(a[0] - e) < 0.02 && Math.abs(b[0] - e) < 0.02 ? s + Math.abs(a[1] ** 2 - b[1] ** 2) : s; }, 0))), turn = flat[1] > flat[0] ? DOWN : UP;
    const box = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]; for (let j = 0; j < m.v.length; j += 3) for (let k = 0; k < 3; k++) { const c = turn[3 * k] * m.v[j] + turn[3 * k + 1] * m.v[j + 1] + turn[3 * k + 2] * m.v[j + 2]; box[k][0] = Math.min(box[k][0], c); box[k][1] = Math.max(box[k][1], c); }
    const w = box[0][1] - box[0][0], h = box[1][1] - box[1][0]; if (x > 0 && x + w > wide) { x = 0; y += deep + 6; deep = 0; } const at: Placed = { turn, shift: [x - box[0][0], y - box[1][0], -box[2][0]] }; x += w + 6; deep = Math.max(deep, h); return { name, color: p.color, ...m, at: [at] };
  });
}
export const ABOUT = 'A model to look at, scaled down, with a gap between the parts. It has no threads, seals or bolt holes, and its walls are as thick as a printer needs, not as thick as a pressure needs. It is not motor hardware, and must never hold propellant.';
/** What every file says of itself, a sentence to an entry. */
export const aboutLines = (set: PrintSet) => [`Scale 1:${(1 / set.scale).toFixed(1)}.`, ...ABOUT.replace(/\. /g, '.\n').split('\n')];
export const printFile = (set: PrintSet, o: Printing, name = 'Motor'): Promise<Uint8Array> => threeMf(solidsFor(set, o.together), { Title: name, Application: 'Rocket Engineer Simulator', Description: aboutLines(set).join(' ') });
/** Is the port of the charge a smooth line that was drawn, on a core with a taper? The STEP file may need narrow flat faces for it then (cad.ts). */
export const bentPort = (set: PrintSet) => set.parts.some((p) => p.meshes.some(({ form: f }) => f?.kind === 'charge' && f.lengths.some((l) => l.port?.kind === 'drawn' && l.port.curve && l.cut[1] > 1e-6)));
/** How a part goes in, in words. */
export const wayIn = (p: Part) => ({ case: 'Start with it', closure: 'Into the case from the rear, with all that is in it' } as Record<string, string>)[p.key] ?? (p.from ? `Into the ${p.inside} from the ${p.from}` : 'Print it in place');
/** A colour in words, for a file that cannot hold one. */
function colorWord(c: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, tone = l < 75 ? 'dark ' : l > 175 ? 'light ' : ''; if (hi < 40) return 'black'; if (lo > 235) return 'white'; if (d < 26) return `${tone}grey`;
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return h < 0.3 || h > 5.6 ? `${tone}red` : h < 0.8 && d > 130 ? 'orange' : h < 0.9 ? 'brown' : h < 1.3 ? `${tone}yellow` : h < 2.7 ? `${tone}green` : h < 4.3 ? `${tone}blue` : `${tone}purple`;
}
/** A zip archive with an STL file for every piece, in the places that they have in the 3MF file, and a text that says what they are. A copy of a part is a file of its own, so that all files together are the motor. */
export function stlFile(set: PrintSet, o: Printing, name = 'Motor'): Promise<Uint8Array> {
  const about = aboutLines(set), solids = solidsFor(set, o.together), names = solids.map((s) => `${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.stl`), head = `Display model, ${about[0].toLowerCase().replace(/\.$/, '')}, mm. No threads, no seals. Not motor hardware.`; let k = 0;
  const rows = set.parts.flatMap((p, i) => { const n = p.n > 1 ? p.meshes.length : 1; k += n; return [`${String(i + 1).padStart(2)}  ${p.name}${n > 1 ? `, ${n} pieces` : ''}`, `    ${n > 1 ? `${names[k - n]} to ${names[k - 1]}` : names[k - 1]}`, `    ${wayIn(p)}. Colour: ${colorWord(p.color)}, ${p.color}`]; });
  const text = [name, 'A model of a motor from Rocket Engineer Simulator, a game.', '', ...about, '', `Every file holds one piece, in millimetres, ${o.together ? 'in its place in the motor' : 'turned the way it prints best, beside the others'}. An STL file has no colour, so the list names one.`, '', 'In the order in which they go together:', '', ...rows, ''].join('\r\n');
  return zip([['read-me.txt', text], ...solids.map((s, i): [string, Uint8Array] => [names[i], stl(s, head)])]);
}
