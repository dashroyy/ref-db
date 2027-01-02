// The small drawings of the picker and the section of the whole motor, as SVG text. Nothing here is an icon: every line comes from the geometry
// that the game computes with, so a drawing shows the sizes of this motor.
//   sketch(choice, v, d, was)   the drawing of an option: `d` with the option in it, `was` the motor now
//   motorSvg(d)                 the whole motor cut along its axis. motorSection(d, part): the same without its frame, with one part marked `on`
//   section(d, x)               a cut across at a station, mm from the front of the charge, with the flame after a third, two thirds and all of its web
//   trace(f, T, F)              thrust against time, on axes that all options share
//   numbers(choice, v)          the numbers behind a material, in words
// The page gives the colours. Classes: k-case, k-ins, k-prop, k-prop2 (the port at the nozzle end), k-gas, k-hot (the burning face), k-front (where the flame is later),
// k-cone, k-hole (a throat), k-ghost (the other shape), k-axis, k-rate, k-weave, k-mark, k-base, k-tr, and k-bar and k-bar2 (the bars of a material).
import { frontRadii, portOutline, type Port } from '../grain.ts';
import { radiiAt, type Charge, type Piece as Block } from '../grain3d.ts';
import type { Choice } from './options.ts';
import { caseRi, chargeOf, grainOd, insulationZones, liningOd, nozzlesOf, type Firing, type MotorDesign } from './motor.ts';
import { circlesOf, cutOf, isLoose, lastWebOf } from './free.ts';
import { barsUp, holdersOf } from './grid.ts';
import { oneOf, setOf } from './nozzlepath.ts';
import { pointsOf, sizesNow } from './handnozzle.ts';
import { sizeOf } from './size.ts';
import { frontShape } from './front.ts';
import { boltsOf, frontPinsAt, overall, solidsOf, type Piece } from './outline.ts';
import { wearIndex } from './erosion.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PROPELLANTS, SEALS, isGame, type Stock } from './stock.ts';

/** The numbers of a propellant in the list: those of the stock, or of the player's own. */
const lawOf = (c: Choice, v: string) => c.options.find((o) => o.v === v)?.made ?? PROPELLANTS[v];
type Pt = [number, number];
const f1 = (v: number) => +v.toFixed(1), at = (a: number, r: number): Pt => [r * Math.cos(a), r * Math.sin(a)], poly = (p: Pt[], close = true) => (p.length ? `M${p.map(([x, y]) => `${f1(x)} ${f1(-y)}`).join('L')}${close ? 'Z' : ''}` : ''), box = (x0: number, r0: number, x1: number, r1: number) => poly([[x0, r0], [x1, r0], [x1, r1], [x0, r1]]);
const disc = (r: number, x = 0, y = 0) => `M${f1(x - r)} ${f1(-y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`, path = (cls: string, d: string) => (d ? `<path class="${cls}" fill-rule="evenodd" d="${d}"/>` : '');
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`, svg = (view: number[], inside: string, cls = 'sk') => `<svg class="${cls}" viewBox="${view.map(f1).join(' ')}" aria-hidden="true">${inside}</svg>`;

/** The piece and the length of the charge at a station, mm from its front. Between two pieces it is the next one. */
const placeAt = (c: Charge, x: number) => { const p = c.pieces.find((q) => x <= q.to) ?? c.pieces[c.pieces.length - 1], s = Math.min(p.to, Math.max(p.from, x)); return { p, x: s, port: (p.lengths.find((l) => s <= l.to) ?? p.lengths[p.lengths.length - 1]).port }; };
const radii = (c: Charge, p: Block, x: number, y: number, a: number[]) => radiiAt(c, p, x, y, a, frontRadii);
/** A slotted port with its corners. */
function slotted(p: Extract<Port, { kind: 'slots' }>): Pt[] {
  const rc = p.coreD / 2, w = p.slotW / 2, l = p.slotD / 2, b = Math.asin(Math.min(1, w / rc)), T = (2 * Math.PI) / p.slots, out: Pt[] = []; for (let i = 0; i < p.slots; i++) { const c = T * i, u = at(c, 1), q = (x: number, v: number): Pt => [u[0] * x - u[1] * v, u[1] * x + u[0] * v]; out.push(q(rc * Math.cos(b), -w), q(l, -w), q(l, w), q(rc * Math.cos(b), w)); for (let j = 1; j < 6; j++) out.push(at(c + b + (T - 2 * b) * (j / 6), rc)); } return out;
}
/** The charge cut along its axis, one outline for each run of lengths of one colour: mm from its front, and mm from the axis. `s`: 1 above it, through a point of the port, −1 below it, between two. */
export function runs(d: MotorDesign, c: Charge, s: 1 | -1): { cls: string; line: Pt[] }[] {
  if (isLoose(d)) return cutOf(d, 0, 0).map((q) => ({ cls: 'k-prop', line: ([[q.x0, q.r0], [q.x1, q.r0], [q.x1, q.r1], [q.x0, q.r1]] as Pt[]).map(([x, r]): Pt => [x + d.grainLength / 2, s * r]) })); // the sticks above the axis, turned into the plane below it too
  const out: { cls: string; line: Pt[] }[] = [], split = d.rear ? d.grainLength * (1 - d.rear.share) - 1e-6 : Infinity;
  for (const p of c.pieces) { let run: { cls: string; inner: Pt[]; outer: Pt[] } | null = null; const done = () => { if (run) out.push({ cls: run.cls, line: [...run.inner, ...run.outer.reverse()].map(([x, r]): Pt => [x, s * r]) }); run = null; };
    for (const l of p.lengths) { const S = l.port?.kind === 'drawn' ? Math.PI / l.port.arms : l.port?.kind === 'star' ? Math.PI / l.port.points : l.port?.kind === 'slots' ? Math.PI / l.port.slots : 0, R = (l.od ?? c.od) / 2, e = Math.min(0.01, (l.to - l.from) / 4), r = (x: number) => Math.min(R, radii(c, p, x, 0, [s > 0 ? 0 : S])[0]), cls = l.from >= split ? 'k-prop2' : 'k-prop'; if (run && (run as { cls: string }).cls !== cls) done(); run ??= { cls, inner: [], outer: [] }; run.inner.push([l.from, r(l.from + e)], [l.to, r(l.to - e)]); run.outer.push([l.from, R], [l.to, R]); }
    done(); } return out;
}
/** The port at a station after a web y, as a path. */
function gas(c: Charge, x: number, y: number): string {
  const q = placeAt(c, x), p = q.port; if (!y && !c.taper && p && (p.kind === 'slots' || p.kind === 'drawn' || (p.kind === 'star' && !p.open && !p.fillet)) && !q.p.lengths.some((l) => l.port !== p && Math.min(Math.abs(l.from - q.x), Math.abs(l.to - q.x)) < 1e-6)) return poly(p.kind === 'slots' ? slotted(p) : portOutline(p, 1.5)); // its corners, exactly
  const n = p?.kind === 'drawn' ? p.arms : p?.kind === 'star' ? p.points : p?.kind === 'slots' ? p.slots : 1, k = n > 1 ? 32 * n : 72, a = Array.from({ length: k }, (_, i) => (2 * Math.PI * i) / k), r = radii(c, q.p, q.x, y, a); return Math.max(...r) > 0 ? poly(a.map((t, i) => at(t, Math.min(c.od / 2, r[i])))) : '';
}
/** What lies between the insulation and a charge that was put in whole, from outside to inside: class, inner and outer radius, mm. A thin ring is drawn a little thicker than it is, so that it can be seen. */
const around = (d: MotorDesign): [cls: string, inside: number, outside: number][] => { const m = d.mount, R = grainOd(d) / 2, to = liningOd(d) / 2; return !m ? [] : m.kind === 'potted' ? [['k-fill', R, to]] : [['k-gas', to - m.gap, to], ['k-sleeve', R, R + m.sleeve]]; };
/** One cut across the motor: case, insulation, propellant, port, and where the flame is later. `x`: mm from the front of the charge, by default the middle. `dx`: moves the drawing. */
export function section(d: MotorDesign, x = 0.4 * d.grainLength, dx = 0): string {
  if (isLoose(d)) { // round bodies: the first circle is the outside of the gas. In a thin wall only the line where its two flames meet has room
    const R = grainOd(d) / 2, Ri = caseRi(d), web = lastWebOf(d), of = (y: number) => circlesOf(d, y).filter((q, i) => !y || (i ? true : q[2] < R)).map(([u, v, r]) => disc(r, u, v)).join('');
    return `<g transform="translate(${f1(dx)} 0)">${path('k-case', disc(d.caseOd / 2) + disc(Ri))}${path('k-ins', disc(Ri) + disc(R))}${path('k-prop', disc(R))}${path('k-gas', of(0))}${(web < 0.1 * d.caseOd ? [0.97] : [0.33, 0.66, 0.97]).map((k) => path('k-front', of(web * k))).join('')}</g>`;
  }
  const c = chargeOf(d), q = placeAt(c, x), Ri = caseRi(d), R = (q.p.lengths.find((l) => q.x <= l.to)?.od ?? c.od) / 2, web = q.port ? R - Math.max(...radii(c, q.p, q.x, 0, Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180))) : 0;
  return `<g transform="translate(${f1(dx)} 0)">${path('k-case', disc(d.caseOd / 2) + disc(Ri))}${path('k-ins', disc(Ri) + disc(d.mount ? liningOd(d) / 2 : R))}${around(d).map(([cls, a, b]) => path(cls, disc(b) + disc(a))).join('')}${path('k-prop', disc(R))}${path('k-gas', gas(c, x, 0))}${web > 0 ? [0.33, 0.66, 0.97].map((k) => path('k-front', gas(c, x, web * k))).join('') : ''}</g>`;
}
/** The charge cut along its axis, in the frame of a picker: the length is squeezed, the thickness of the insulation is to scale. Upper half through a point, lower half between two. */
function along(d: MotorDesign, half = false): string {
  const c = chargeOf(d), W = 56, X = (x: number) => (x / d.grainLength) * W, k = (half ? 52 : 26) / (d.caseOd / 2), out: string[] = [];
  const both = (f: (s: 1 | -1) => string) => f(1) + (half ? '' : f(-1)), Ri = caseRi(d) * k; out.push(path('k-gas', box(0, half ? 0 : -Ri, W, Ri)), path('k-case', both((s) => box(0, s * Ri, W, (s * d.caseOd * k) / 2))));
  for (const z of insulationZones(d)) out.push(path('k-ins', both((s) => box(X(z.from), s * Ri, X(z.to), s * (Ri - z.t * k)))));
  for (const [cls, a, b] of around(d)) out.push(path(cls, both((s) => box(0, s * a * k, W, s * b * k))));
  for (const q of (half ? [1] as const : [1, -1] as const).flatMap((s) => runs(d, c, s))) out.push(path(q.cls, poly(q.line.map(([x, r]): Pt => [X(x), r * k]))));
  return svg(half ? [0, -54, W, 54] : [0, -28, W, 56], out.join(''));
}
/** The same cut from close by: the wall of the case and what is between it and the charge, over a small part of the way round. */
const wedge = (d: MotorDesign) => { const r = d.caseOd / 2, w = 0.075 * d.caseOd; return svg([-w, -r - 0.02 * d.caseOd, 2 * w, 2 * w], section(d)); };
/** An end burner says nothing from the front, so it is drawn from the side, with its flame on the way to the front. */
const endOn = (d: MotorDesign) => { const Ro = 26, k = Ro / (d.caseOd / 2), Ri = caseRi(d) * k, R = (grainOd(d) / 2) * k; return svg([0, -28, 56, 56], path('k-gas', box(0, -Ri, 56, Ri)) + path('k-case', box(0, Ri, 56, Ro) + box(0, -Ro, 56, -Ri)) + path('k-ins', box(0, (liningOd(d) / 2) * k, 56, Ri) + box(0, -Ri, 56, (-liningOd(d) / 2) * k)) + around(d).map(([cls, a, b]) => path(cls, box(0, a * k, 56, b * k) + box(0, -b * k, 56, -a * k))).join('') + path('k-prop', box(0, -R, 44, R)) + [11, 22, 33].map((x) => path('k-front', poly([[x, -R], [x, R]], false))).join('') + path('k-hot', poly([[44, -R], [44, R]], false))); };
const across = (d: MotorDesign, x?: number) => { if (d.port.kind === 'end') return endOn(d); const r = d.caseOd / 2 + 2; return svg([-r, -r, 2 * r, 2 * r], section(d, x)); };

/** The cut along the axis of the whole motor, front at the left. `on`: the part that is chosen. The charge is cut through a point of the port above the axis, and between two below it. */
export function motorSection(d: MotorDesign, on = ''): { svg: string; box: [number, number, number, number] } {
  const k = sizeOf(d), o = overall(d), L = d.grainLength / 2, c = chargeOf(d), out: string[] = [], colour: Record<string, number> = { case: (CASE_METALS[d.caseMat ?? 'd6ac'] ?? CASE_METALS.d6ac).color, closure: (CLOSURES[d.closureMat ?? 'al'] ?? CLOSURES.al).color, insulation: 0x4a4d50, wrap: 0x7d6a4d, insert: (INSERTS[d.insert ?? 'graphite'] ?? INSERTS.graphite).color, backing: 0x3a3d42, cone: (CONES[d.coneMat ?? 'cphen'] ?? CONES.cphen).color, grid: 0x7f8a94, sleeve: 0xc9b27a, filler: 0x8fb3c4, lock: 0xe08a2c };
  const add = (part: string, how: string, p: string) => out.push(`<path data-part="${part}"${how} fill-rule="evenodd" d="${p}"${part === on ? ' data-on=""' : ''}/>`); let y = o.dia / 2;
  for (const q of [...runs(d, c, 1), ...runs(d, c, -1)]) add('charge', ` class="${q.cls}"`, poly(q.line.map(([x, r]): Pt => [x - L, r])));
  // a solid stands once on the axis, or several times on a circle; with three of them, two lie behind each other below the axis
  for (const s of solidsOf(d) as (Piece & { n?: number; at?: number; holes?: { n: number; r: number; at: number } })[]) {
    const n = s.n ?? 1, r = (s.at ?? 0) * k, mid = n === 1 ? [0] : n % 2 ? [r, -r * Math.cos(Math.PI / n)] : [r, -r], p = s.outline.map(([x, v]): Pt => [x * k, v * k]), xs = p.map((q) => q[0]), h = s.holes, holes = h ? (h.n % 2 ? [h.at, -h.at * Math.cos(Math.PI / h.n)] : [h.at, -h.at]).map((m) => box(Math.min(...xs), (m - h.r) * k, Math.max(...xs), (m + h.r) * k)).join('') : '';
    add(s.part, ` fill="${hex(colour[s.stuff] ?? 0x888888)}"`, mid.map((m) => poly(p.map(([x, v]): Pt => [x, m + v])) + poly(p.map(([x, v]): Pt => [x, m - v]))).join('') + holes); y = Math.max(y, ...mid.map((m) => Math.abs(m) + Math.max(...p.map((q) => q[1]))));
  }
  for (const h of holdersOf(d)) for (const [x0, x1, r0, r1] of barsUp(h)) add('grid', ` fill="${hex(colour.grid)}"`, [1, -1].map((s) => box(x0 * k, s * r0 * k, x1 * k, s * r1 * k)).join(''));
  for (const b of boltsOf(d)) if (b.part === 'lock') add('lock', ` fill="${hex(colour.lock)}"`, [1, -1].map((g) => box(b.x * k, (g * b.pcd - b.dia / 2) * k, (b.x + b.length) * k, (g * b.pcd + b.dia / 2) * k)).join('')); const held = frontPinsAt(d); if (held) add('lock', ` fill="${hex(colour.lock)}"`, [1, -1].map((g) => box((held.x - held.dia / 2) * k, g * held.from * k, (held.x + held.dia / 2) * k, g * held.to * k)).join('')); const f = frontShape(d); if (f?.s.kind === 'thread') { const a = f.s.a, x1 = f.x * k - f.s.seal; add('lock', ` fill="${hex(colour.lock)}"`, [1, -1].map((g) => box(x1 - f.s.le, g * (a - 1.6 * k), x1, g * (a + 0.8 * k))).join('')); } // what holds a lid is no body of revolution
  y += 4 * k; return { svg: out.join(''), box: [o.head - 6 * k, -y, o.length + 12 * k, 2 * y] };
}
export const motorSvg = (d: MotorDesign, cls = 'side') => { const m = motorSection(d); return svg(m.box, m.svg, cls); };
/** The motor cut along its axis, for a list in which all are drawn to one scale: `span` mm wide, unless one is longer. */
export const toScale = (d: MotorDesign, span = 1620, tall = 360) => { const { svg: s, box: [x, y, w, t] } = motorSection(d), W = Math.max(span, w), H = Math.max(tall, t); return `<svg class="side" viewBox="${x} ${y - (H - t) / 2} ${W} ${H}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${s}</svg>`; };
/** Motors that stand side by side in equal boxes. `one`: all to one scale, so that the longer one looks longer. Else each fills its box, and `times` says how much larger it is drawn than at the common scale. `wide`: width ÷ height of a box. */
export function sideBySide(all: MotorDesign[], one = true, wide = 4): { svg: string; times: number }[] {
  const cuts = all.map((d) => motorSection(d)), W = Math.max(...cuts.map((c) => c.box[2])), H = Math.max(...cuts.map((c) => c.box[3]));
  return cuts.map(({ svg: s, box: [x, y, w, t] }) => { const fill = Math.max(w, wide * t), common = Math.max(W, wide * H), v = one ? common : fill, tall = v / wide; return { svg: `<svg class="side" viewBox="${x + w - v} ${y - (tall - t) / 2} ${v} ${tall}" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${s}</svg>`, times: common / v }; });
}
/** The front end of that cut, above the axis, as far as the charge; `close`: only the edge, where the end ring is, and with `joint` a little more, as far as shows what holds a lid: in the list the picture is as small as a thumb nail. */
function frontEnd(d: MotorDesign, close = false, joint = false): string { const m = motorSection(d), k = sizeOf(d), x = -d.grainLength / 2; return joint ? svg([x - 62 * k, -119 * k, 82 * k, 82 * k], m.svg) : close ? svg([x - 46 * k, -109 * k, 40 * k, 40 * k], m.svg) : svg([x - 100 * k, -124 * k, 128 * k, 128 * k], m.svg); }
/** The nozzle end of that cut, from the end of the charge on. `upper`: only above the axis, close by. */
function tailEnd(d: MotorDesign, upper = false): string { const m = motorSection(d), k = sizeOf(d), x = d.grainLength / 2 - 20 * k, [x0, y0, w, h] = m.box, w1 = x0 + w - x, side = Math.max(w1, h); return upper ? svg([x + 36 * k, -128 * k, 62 * k, 62 * k], m.svg) : svg([x, y0 - (side - h) / 2, side, side], m.svg); }
/** The end of the motor from behind: the case, and every throat and exit at its size and place. */
function behind(d: MotorDesign): string { const o = oneOf(d), k = sizeOf(d), n = nozzlesOf(d), re = (d.exitD / 2) * o.q, rt = (d.throatD / 2) * o.q, pitch = o.pitch * k, R = d.caseOd / 2, r = Math.max(R, pitch + re) + 2; return svg([-r, -r, 2 * r, 2 * r], path('k-case', disc(R) + disc(caseRi(d))) + path('k-ins', disc(caseRi(d))) + Array.from({ length: n }, (_, i) => { const [x, y] = at((2 * Math.PI * i) / n + Math.PI / 2, pitch); return path('k-cone', disc(re + 3 * k * o.q, x, y) + disc(re, x, y)) + path('k-gas', disc(re, x, y)) + path('k-hole', disc(rt, x, y)); }).join('')); }
/** The inside of a nozzle from the throat to the exit, over that of the other shape. */
function cones(d: MotorDesign, other: MotorDesign): string {
  const k = sizeOf(d), line = (e: MotorDesign) => { const p = setOf(e); return p.path.filter((q) => q[0] >= p.throatX - 20 * k).map(([x, r]): Pt => [x - p.throatX, r]); }, a = line(d), b = line(other), X = Math.max(a[a.length - 1][0], b[b.length - 1][0]), r = d.exitD / 2 + 16 * k, t = 12 * k, down = (p: Pt[]) => p.map(([x, v]): Pt => [x, -v]), wall = [...a, ...a.map(([x, v]): Pt => [x, v + t]).reverse()], side = Math.max(X + 24 * k, 2 * r);
  return svg([-20 * k - (side - X - 24 * k) / 2, -side / 2, side, side], path('k-cone', poly(wall) + poly(down(wall))) + path('k-ghost', poly(b, false) + poly(down(b), false)) + (d.profile ? path('k-gas', pointsOf(d).map(([x, r]) => disc(0.045 * side, x * wide_(d), r * wide_(d))).join('')) : '')); // a drawn wall shows its points
}
/** The sketch shows one nozzle as large as all of them together. */
const wide_ = (d: MotorDesign) => d.exitD / 2 / sizesNow(d).re;
const bars = (...v: number[]) => svg([0, 0, 56, 56], v.map((q, i) => `<rect class="k-ins" x="0" y="${17 + i * 14}" width="56" height="7"/><rect class="${i ? 'k-bar2' : 'k-bar'}" x="0" y="${17 + i * 14}" width="${f1(Math.max(1, 56 * Math.min(1, q)))}" height="7"/>`).join('')), share = <T>(list: Record<string, T>, v: string, of: (s: T) => number) => of(list[v]) / Math.max(...Object.values(list).map(of));

/** The drawing of an option. `d` is the motor with this option in it, `was` the motor now. */
export function sketch(c: Choice, v: string, d: MotorDesign, was: MotorDesign): string {
  const end = 0.98 * d.grainLength;
  if (c.key === 'port') return across(d); if (c.key === 'tips') return across(d, d.port.kind === 'star' ? undefined : end); if (c.key === 'zones') return along(d, true); if (c.key === 'grooves' || c.key === 'draft') return along(d); if (c.key === 'mount') return wedge(d);
  if (c.key === 'rear') { const r = d.caseOd / 2 + 2, w = d.caseOd * 1.08; return svg([-r, -r, 2 * r + w, 2 * r], section(d, 0.02 * d.grainLength) + section(d, end, w)); }
  if (c.key === 'front') return frontEnd(d, false, true); if (c.key === 'lid' || c.key === 'plug') return frontEnd(d); if (c.key === 'endring') return frontEnd(d, true);
  if (c.key === 'nozzles') return behind(d); if (c.key === 'joint') return tailEnd(d, true); if (c.key === 'seat') return tailEnd(d); if (c.key === 'contour') { const { contour: _, profile: _p, ...plain } = d; return cones(d, v === 'cone' ? (was.contour || was.profile ? was : { ...d, contour: 0.8 }) : { ...plain, coneDeg: 15 }); }
  if (c.key === 'caseMat') { const s = CASE_METALS[v], w = (d.wall / sizeOf(d)) * 5; return svg([0, 0, 56, 56], `<path class="k-ins" d="M0 0h56v56H0z"/><path fill="${hex(s.color)}" d="M0 ${f1(28 - w / 2)}h56v${f1(w)}H0z"/>${s.look === 'wound' ? `<path class="k-weave" d="${Array.from({ length: 12 }, (_, i) => `M${-6 + i * 6} ${f1(28 + w / 2)}l${f1(w)} ${f1(-w)}`).join('')}"/>` : ''}`); }
  if (c.key === 'propellant') { const P = lawOf(c, v), X = (p: number) => 4 + (50 * Math.log(p)) / Math.log(20), Y = (r: number) => 52 - (46 * Math.log(r / 1.5)) / Math.log(30); /* both axes in logarithms, 1 to 20 MPa and 1.5 to 45 mm/s: a burn law is a straight line there, and its slope is the exponent */ return svg([0, 0, 56, 56], `<path class="k-axis" d="M4 2V52H56"/><path class="k-rate" d="M${Array.from({ length: 20 }, (_, i) => { const p = P.range[0] + ((P.range[1] - P.range[0]) * i) / 19; return `${f1(X(p))} ${f1(Y(P.a * p ** P.n))}`; }).join('L')}"/>`); }
  if (c.key === 'closureMat') return bars(share(CLOSURES, v, (s) => s.uts), share(CLOSURES, v, (s) => s.heat.rho)); if (c.key === 'insul') return bars(share(INSULATION, v, (s) => s.erosion), share(INSULATION, v, (s) => s.heat.k));
  if (c.key === 'insert') return bars(share(INSERTS, v, (s) => wearIndex(s)), share(INSERTS, v, (s) => s.heat.rho)); if (c.key === 'coneMat') return bars(share(CONES, v, (s) => wearIndex(s, true)), share(CONES, v, (s) => s.heat.rho));
  if (c.key === 'sealMat') { const s = SEALS[v], X = (t: number) => ((t + 60) / 340) * 56; return svg([0, 0, 56, 56], `<rect class="k-ins" x="0" y="24" width="56" height="8"/><rect class="k-bar" x="${f1(X(s.min))}" y="24" width="${f1(X(s.max) - X(s.min))}" height="8"/><path class="k-mark" d="M${f1(X(-20))} 18v20M${f1(X(60))} 18v20"/>`); } // the two marks: −20 and +60 °C
  return '';
}
/** The numbers of a material, in words. The two bars of closureMat, insul, insert and coneMat are the first two of them, against the largest in the list. A star marks a game value, and the list says so above it (STAR). */
export const STAR = '* a game value: the material library has none, or another one';
export function numbers(c: Choice, v: string): string {
  const g = (s: Stock, key: string) => (isGame(s, key) ? '*' : '');
  if (c.key === 'caseMat') { const s = CASE_METALS[v]; return `${s.uts} MPa, ${s.rho} kg/m³, to ${s.maxT}${g(s, 'maxT')} °C`; } if (c.key === 'closureMat') { const s = CLOSURES[v]; return `${s.uts} MPa, ${s.heat.rho} kg/m³`; }
  if (c.key === 'insul') { const s = INSULATION[v]; return `wear ${s.erosion}${g(s, 'erosion')} mm/s, ${s.heat.k} W/m·K, char at ${s.char}${g(s, 'char')} °C`; } if (c.key === 'insert' || c.key === 'coneMat') { const cone = c.key === 'coneMat', s = (cone ? CONES : INSERTS)[v], w = cone ? wearIndex(s, true) / wearIndex(CONES.cphen, true) : wearIndex(s); return `wear × ${w < 0.1 ? w.toFixed(2) : +w.toPrecision(2)}*, ${s.heat.rho} kg/m³, ${s.heat.k} W/m·K`; }
  if (c.key === 'sealMat') return `${SEALS[v].min} to ${SEALS[v].max} °C`.replace('-', '−'); if (c.key === 'propellant') { const p = lawOf(c, v); return `${(p.a * 7 ** p.n).toFixed(1)} mm/s at 7 MPa, exponent ${p.n}`; } return '';
}
/** Thrust against time. `T` s and `F` kN are the ends of the axes, which all options share. */
export function trace(f: Firing, T: number, F: number, w = 64, h = 26, cls = 'tr'): string { const q = f.frames, n = Math.max(1, Math.floor(q.length / 60)); return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="k-base" d="M0 ${h - 0.5}H${w}"/><path class="k-tr" d="M0 ${h}${q.filter((_, i) => i % n === 0 || i === q.length - 1).map((p) => `L${f1((p.t / T) * w)} ${f1(h - 1 - (p.F / 1e3 / F) * (h - 3))}`).join('')}"/></svg>`; }
