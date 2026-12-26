// Propellant that stands free, in the display model (print.ts): the rod and its tube, or the sticks, and the two holders. All of them slide in from the rear: first the ring in front, then the charge, then the
// grid behind it, before the last length of insulation. No three.js: the tools that make closed solids come from print.ts.
import { bodiesOf } from '../lib/game/free.ts';
import { holdersOf, lapped, metalAt, type Holder } from '../lib/game/grid.ts';
import { at200 } from '../lib/game/size.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import type { Pt } from '../lib/game/outline.ts';
import type { Arc } from './geometry.ts';
import type { Mesh } from './print.ts';

/** The tools of print.ts: an outline in mm of the model with its share of the gap taken off, a body turned about the axis, and `n` copies of one on a circle of radius `at` (200 mm units). */
export interface Kit { small(o: Pt[]): Pt[]; turned(o: Pt[], arc: Arc): Mesh; each(n: number, at: number): (o: Pt[]) => Mesh[]; arcAt(th: number, arc: Arc): Arc | null }
/** A part of the model. `x`: the place in the order in which they go in. `shown`: what a cut through the axis shows of it above the axis, if that is not its outline. */
export interface Piece { x: number; key: string; name: string; steel: boolean; o: Pt[]; n: number; ring: number; make: (o: Pt[]) => Mesh[]; shown?: Pt[][] }

const box = (x0: number, x1: number, r0: number, r1: number): Pt[] => [[x0, r0], [x1, r0], [x1, r1], [x0, r1]];
/** A bar as a closed block: along the axis, away from it at the angle `th`, and across. A cut goes along its middle, and leaves half of it. The rings that it joins have their share of the gap off, so it reaches that much further into them. */
function block(h: Holder, i: number, arc: Arc, u: number, by: number, arcOf: Kit['arcAt']): Mesh | null {
  const b = h.bars[i], own = arcOf(b.th, arc); if (!own) return null; const whole = own.to - own.from > 6.28, side = Math.sign(Math.sin((own.from + own.to) / 2 - b.th)), w = (h.wide / 2) * u - by, T = whole ? [-w, w] : side > 0 ? [0, w] : [-w, 0], X = [h.b0 * u + by, h.b1 * u - by], R = lapped(b).map((r, i) => Math.max(0, r * u + (i ? by : -by))), c = Math.cos(b.th), s = Math.sin(b.th);
  const v: number[] = []; for (const x of X) for (const r of R) for (const t of T) v.push(x, r * c - t * s, r * s + t * c); // corners 0–3 in front, 4–7 behind; the low bit goes across, the next one outward
  return { v, t: [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3], form: { kind: 'bar', x: [X[0], X[1]], r: [R[0], R[1]], t: [T[0], T[1]], th: b.th } };
}
/** A holder that keeps a depth of `least` along the axis once the gap `g` is off: what it lacks is added on the side away from the charge. Its bars keep three fifths of that. In a small model nothing would be left of them. */
function deeper(h: Holder, least: number, g: number): Holder {
  const k = Math.max(1, (least + g) / (h.x1 - h.x0)), at = h.end === 'front' ? h.x1 : h.x0, f = (x: number) => at + (x - at) * k, [x0, x1] = [f(h.x0), f(h.x1)], e = Math.min(h.b0 - h.x0, (x1 - x0 - g) / 5);
  return { ...h, x0, x1, b0: x0 + e, b1: x1 - e, rings: h.rings.map((r) => ({ ...r, outline: r.outline.map(([a, b]): Pt => [f(a), b]) })) };
}
/** `u`: mm of the model for one of a 200 mm case. `least`: the thinnest wall, in the same mm as the design is drawn in. */
export function loosePieces(real: MotorDesign, u: number, gap: number, least: number, arc: Arc, kit: Kit): Piece[] {
  const d = at200(real), p = d.port, L = d.grainLength / 2, R = d.caseOd / 2 - d.wall - d.insulation, by = gap / 2, bodies = bodiesOf(d), ring = Math.max(0, ...bodies.map((q) => Math.hypot(q.y, q.z))), one = (o: Pt[]) => [kit.turned(o, arc)], x = -L - 0.01, out: Piece[] = [];
  if (p.kind === 'rod') out.push({ x, key: 'tube', name: 'Charge, tube', steel: false, o: kit.small(box(-L, L, p.boreD / 2, R - gap / u / 2)), n: 1, ring: 0, make: one }, { x: x + 0.001, key: 'rod', name: 'Charge, rod', steel: false, o: kit.small(box(-L, L, 0, p.rodD / 2)), n: 1, ring: 0, make: one });
  else {
    const o = kit.small(box(-L, L, bodies[0].b, bodies[0].r)), round = bodies.filter((q) => Math.hypot(q.y, q.z) > 1e-6).length; if (bodies.length > round) out.push({ x: x + 0.001, key: 'stick', name: round ? 'Middle stick' : 'Stick', steel: false, o, n: 1, ring: 0, make: one });
    if (round) out.push({ x, key: 'stick', name: round < 6 || bodies.length > round ? 'Stick' : 'Stick', steel: false, o, n: round, ring: ring * u, make: kit.each(round, ring) });
  }
  for (const h of holdersOf(d, least).map((q) => deeper(q, 0.6 / u, gap / u))) {
    // one solid: the hoop, the rings and the bars reach into each other. As something in the way of other parts it counts as a full disc
    const front = h.end === 'front', [, , [xh, Rb], [xa, Ro]] = h.rings[0].outline, far = Math.max(Ro, Rb), xe = front ? h.x0 : h.x1, low = Math.min(Rb, Math.max(h.hoop[0] + 0.7, ...h.rings.slice(1).map((r) => (r.at ?? 0) + r.outline[3][1]))), side: Pt[] = [[xa, 0], [xe, 0], ...(Math.abs(xe - xh) < 0.4 ? [] : [[xe, low], [xh, low]] as Pt[]), [xh === xe || Math.abs(xe - xh) < 0.4 ? xe : xh, Rb], [xa, Ro]]; // behind the hoop only the rings and the bars reach on
    const o = kit.small(front ? side.reverse() : side), parts = h.rings.map((r) => ({ r, o: kit.small(r.outline.map(([a, b]): Pt => [a, b])) }));
    const shown = metalAt(h, 0).map(([r0, r1]) => box(h.x0 * u + by, h.x1 * u - by, r0 * u, Math.min(r1 * u, far * u - by)));
    out.push({ x: front ? -L - 0.5 : L - 0.005, key: 'grid', name: front ? 'Ring in front' : 'Support grid', steel: true, o, n: 1, ring: 0, shown, make: () => [...parts.flatMap((q) => (q.r.n ? kit.each(q.r.n, q.r.at!)(q.o) : one(q.o))), ...h.bars.flatMap((_, i) => block(h, i, arc, u, by, kit.arcAt) ?? [])] });
  } return out;
}
