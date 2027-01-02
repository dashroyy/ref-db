// The case with its domes, front boss and end ring, and the aft closure bolted or screwed to it, as a finite-element model
// (fem.ts) made from the outlines that the picture draws. It gives the stress everywhere at any pressure, the place that
// yields first, the force in the bolts and the opening of the joint.
//
// Left out: yielding and large movements, the round holes of the bolts (they are a ring with the same area), friction in the
// joint, the seal groove, the strength of the nozzle parts, heat, and the weight of the motor. The end load is that of a
// closed vessel, as in a proof test: in a firing the thrust takes some of it off the closure.
//
// Only today's closure is in the mesh: one nozzle with its funnel, behind a flange or a thread. A closure with several nozzles is not round, and a dished one, one with a blast tube and one held by pins have
// other shapes. For those the case is solved alone, held where the closure holds it, `left` says so in words, and the plate of the closure gets a value by hand (plateByHand in nozzleset.ts).
import { femOf, isotropic, laminate, mesher, press, vonMises, type Block, type Elastic, type Fem, type Mesh, type Spring } from './fem.ts';
import { at200, boltsOf, caseWall, closureShape, oringOf, sizeOf, wallAt, type CaseWall, type Pt } from './outline.ts';
import { metalOf, type MotorDesign } from './motor.ts';
import { bellOnly, special } from './nozzlepath.ts';
import { plateByHand } from './nozzleset.ts';
import { nozzlesOf } from './size.ts';
import { BOLT_AREA, boltUts, ELASTIC, LAYERS } from './stock.ts';

/** The regions of the model, for names and for the strength that counts there. */
export const REGIONS = ['front boss', 'front dome', 'case tube', 'end ring', 'aft closure'] as const;
const BOSS = 0, DOME = 1, TUBE = 2, RING = 3, SHUT = 4;
/** What can be shown: von Mises, the stress round and along the wall (MPa), and the share of the strength that is used (1 is all of it). */
export type Quantity = 'vm' | 'hoop' | 'along' | 'use';

export interface CaseState {
  p: number; // MPa
  U: Float64Array; // mm in the real size, x and r for each node
  S: Float64Array; // as Fem.stress
  bolt: number; // N in each bolt; 0 for a thread
  open: number; // mm between the faces of the joint at the bore
  gap: number; // mm that the gap round the O-ring grows, in the radius
  touch: number; // share of the face of the joint that is still pressed together
}
export interface CaseModel {
  d: MotorDesign; size: number; wound: boolean; wall: CaseWall; mesh: Mesh; fem: Fem; strip: Block; blocks: Block[]; stations: number[]; // stations: distance along the wall of each half step of the strip, of a 200 mm case
  preload: number; // N in each bolt with no pressure
  left: string | null; // why the closure is not in the mesh, in words. Then there is nothing to say about its bolts, the joint or the gap at the seal, and `bolt`, `open` and `gap` are 0
  plate: ReturnType<typeof plateByHand> | null; // and what its plate holds by hand
  at(p: number): CaseState;
  /** One value for each node of each element. A place on the border of two regions has a value for each. */
  values(s: CaseState, q: Quantity): Float64Array;
}

/** Split a length into parts whose size follows h. The answer runs from 0 to 1. */
function spread(length: number, h: (s: number) => number) {
  const s = [0]; let at = 0; while (at < length - 1e-6 && s.length < 2000) { const a = h(at); at += Math.min(a, 1.25 * h(at + a), 1.1 * h(at + a / 2)); s.push(at); } return s.map((v) => v / at);
}
const lerp = (a: Pt, b: Pt, u: number): Pt => [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])], even = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);

/** Why the closure of a design is not in the mesh, or null if it is. */
export function leftOut(d: MotorDesign): string | null {
  const what = nozzlesOf(d) > 1 ? 'A closure with several nozzles is not a body of revolution' : d.submerged ? 'The dished closure of a submerged nozzle has another shape than the mesh' : d.tubeL ? 'A closure with a blast tube has another shape than the mesh' : d.joint === 'pins' ? 'A closure held by pins has no face against the end of the case, which the mesh of the joint needs' : ''; if (!what || !(special(d) && !bellOnly(d)) && d.joint !== 'pins') return null;
  return `${what}, so it is not in this model. The case is solved alone, and ${d.joint === 'pins' ? 'it cannot move along the axis at the row of pins' : d.joint === 'thread' ? 'its thread cannot move along the axis' : 'the face of its flange is held flat'}, as by a stiff closure.`;
}

/** The mesh and the answers. `fine` divides the length of the elements and `nv` is their number through the wall (an even one): the tests use them to study the mesh. */
export function caseModel(real: MotorDesign, fine = 1, nv = 4): CaseModel {
  const d = at200(real), size = sizeOf(real), w = caseWall(real), { fx, x0, Ri, Ro, s: at } = w, thread = w.thread, wound = metalOf(d).look === 'wound', { mesh, block } = mesher();

  // The wall. The elements are short where it bends: round the boss, at the end of the dome and before the ring. There the
  // bending dies out over about 2.4 √(R t)
  // In a flat dome the knuckle is tight: b, the smallest radius of the ellipse, is 12 mm at a dome of 0.35, and the elements there have to follow it (checked against a second program)
  const b = 100 * (real.dome ?? 0.5) ** 2, knuckle = (s: number) => 0.15 * (b + Math.max(0, Math.abs(s - (at.dome - 0.6 * b)) - b));
  const wave = Math.sqrt(Ro * w.wall), spots = [at.boss, at.dome, at.ring], fillet = at.boss - 1.35 * w.head.blend.out, long = (s: number) => {
    if (s < at.boss) return (s < fillet ? 5 : 2) / fine; if (s > at.ring) return (thread ? 3 : 4) / fine;
    const away = Math.min(...spots.map((p) => Math.abs(s - p))); return Math.min(away < 2.4 * wave ? Math.min(0.45 * wave * (1 + away / wave / 2), 20) : 2.4 * wave, 25, knuckle(s)) / fine;
  };
  const stops = [0, at.boss, at.dome, at.ring, at.full, at.end], us = [0]; for (let i = 1; i < stops.length; i++) for (const v of spread(stops[i] - stops[i - 1], (s) => long(stops[i - 1] + s)).slice(1)) us.push((stops[i - 1] + v * (stops[i] - stops[i - 1])) / at.end);
  // half of the elements across a wound end ring are in the winding and the others in the metal round it
  const across = (v: number, a: Pt, b: Pt): Pt => { const t = b[1] - a[1]; if (!wound || a[0] < x0 || t <= w.wall) return lerp(a, b, v); const m = Math.min(w.wall, t / 2) / t; return lerp(a, b, v < 0.5 ? 2 * v * m : m + (2 * v - 1) * (1 - m)); };
  const strip = block(0, us, nv, (u, v) => across(v, ...w.at(u * at.end)), (x, r) => { const g = x < x0 ? (r < w.head.split + (wound ? 0 : 8) ? BOSS : DOME) : x < fx - (thread ? 30 : w.joint.pin ? w.s.end - w.s.full + 6 : 40) ? TUBE : RING; return [wound && (g === BOSS || (g === RING && r > Ro)) ? 1 : 0, g]; }), last = 2 * strip.nu;

  const left = leftOut(real); if (left) return caseAlone(real, w, mesh, strip, us, left);

  // The closure: the ring under the bolts, the plate, the spigot in the bore, and the housing down to the cone
  const c = closureShape(real), { rim } = c, shut = (): [number, number] => [1, SHUT], rTop = Ro + (thread ? 3 : w.fw), bend: Pt = [fx, wallAt(c.inner, fx)];
  const back = (r: number): Pt => (r >= rim[1] ? [rim[0], r] : lerp(rim, c.outer[0], (0.7 * (rim[1] - r)) / (rim[1] - bend[1]))), face = steps(2 * nv).map((j) => (thread ? Ri + ((rTop - Ri) * (2 * nv - j)) / (2 * nv) : mesh.r[strip.id(last, 2 * nv - j)])), n1 = Math.max(1, Math.round(fine)), n2 = 3 * n1;
  const ring = block(1, even(nv), n2, (u, v) => { const r = face[Math.round(u * 2 * nv)]; return lerp([fx, r], back(r), v); }, shut); // it runs inwards, so that v points aft
  const down = rim[1] < Ri - 1 ? [...even(n1).map((v) => (v * (Ri - rim[1])) / (Ri - bend[1])), ...even(n1).slice(1).map((v) => 1 - ((1 - v) * (rim[1] - bend[1])) / (Ri - bend[1]))] : even(2 * n1), halves = (i: number) => (down[Math.floor(i / 2)] + down[Math.ceil(i / 2)]) / 2; // from the bore down to the bend, with a node at the rim of the thread
  const plate = block(1, down, n2, (u, v) => { const r = Ri + u * (bend[1] - Ri); return lerp([fx, r], back(r), v); }, shut);
  const strips = steps(last).map((i) => mesh.x[strip.id(i, 0)]).filter((_, i) => i % 2 === 0), grid = [c.start, ...strips.filter((x) => x > c.start + 2 / fine && x < fx - 0.1), fx].map((x) => (x - c.start) / (fx - c.start)); // the spigot has the same places along it as the bore round it
  const r1 = plate.nu, spigot = block(1, grid, r1, (u, v) => { const x = c.start + u * (fx - c.start), r = wallAt(c.inner, x); return [x, r + (1 - halves(Math.round((1 - v) * 2 * r1))) * (Ri - r)]; }, shut);
  const inside: Pt[] = [bend, ...c.inner.slice(2)], outside: Pt[] = [back(bend[1]), ...c.outer], house = [2, 4, 10, 4].map((n, i) => block(1, even(n * n1), n2, (u, v) => lerp(lerp(inside[i], inside[i + 1], u), lerp(outside[i], outside[i + 1], u), v), shut));

  const M = metalsOf(d, w), { winding, own, metal } = M;
  // Springs that are always there. The closure is held to the case at the ring of bolts, or along the thread
  const pcd = Ro + w.fw * 0.528, pairs = steps(2 * nv).map((j): [number, number] => [strip.id(last, 2 * nv - j), ring.id(j, 0)]), mid = pairs.reduce((p, q, i) => (Math.abs(mesh.r[q[0]] - pcd) < Math.abs(mesh.r[pairs[p][0]] - pcd) ? i : p), 0), soft = 1e7, stiff = 1e9;
  const bore = steps(last).map((i) => strip.id(i, 0)), stem = steps(2 * spigot.nu).map((i) => spigot.id(i, 2 * r1)), plugFace = steps(last).map((i) => strip.id(i, 2 * nv)).filter((v) => mesh.r[v] < w.head.seat && mesh.x[v] < x0), springs: Spring[] = [{ a: plugFace[0], b: -1, dir: 0, k: 1e10 }];
  if (thread) for (const v of stem) { const x = mesh.x[v], b = bore.find((q) => Math.abs(mesh.x[q] - x) < 0.01); if (b !== undefined && x > fx - 12.1) springs.push({ a: b, b: v, dir: 0, k: stiff }, { a: b, b: v, dir: 1, k: stiff }); }
  else springs.push({ a: pairs[mid][0], b: pairs[mid][1], dir: 1, k: stiff }, { a: pairs[mid][0], b: pairs[mid][1], dir: 0, k: soft }); // the second is taken away again below: it only keeps the closure in place
  const fem = femOf(mesh, [wound ? winding : isotropic(own.E, own.nu), metal], springs), n = 2 * fem.n;

  // Loads: 1 MPa inside as far as the O-ring, the pull of the plug on the boss, and what is left of the end load on the seat of the nozzle
  const load = new Float64Array(n), seal = oringOf(d).x, seat = steps(2 * house[2].nu).map((i) => house[2].id(i, 0)), line = [...steps(2 * r1).map((j) => spigot.id(0, 2 * r1 - j)), ...steps(2 * spigot.nu).slice(1).map((i) => spigot.id(i, 0)), ...house.slice(0, 3).flatMap((b) => steps(2 * b.nu).slice(1).map((i) => b.id(i, 0)))];
  press(load, mesh, bore, 1, (x) => x < seal); press(load, mesh, line, 1); press(load, mesh, stem.slice().reverse(), 1, (x) => x < seal);
  for (const v of plugFace) load[2 * v] -= w.head.bore ** 2 / 2 / plugFace.length;
  let sum = 0; for (let i = 0; i < n; i += 2) sum += load[i]; for (const v of seat) load[2 * v] -= sum / seat.length;

  // The joint. Its unknowns are the forces between the faces, which can only push, and the force in the bolts. The rest of
  // the model is linear, so it is solved once for each of them, and any pressure then needs only these few numbers.
  const cols: Float64Array[] = [fem.solve(load)], unit = (list: [number, number][]) => { const q = new Float64Array(n); for (const [v, f] of list) q[2 * v] += f; return q; };
  const B = real.bolts ?? { n: 24, size: 8, cls: '10.9' }, set = boltsOf(real).find((b) => b.part === 'bolts'), area = (B.n * BOLT_AREA[B.size]) / size ** 2 / (2 * Math.PI), kb = set ? (area * 205000) / set.length : 0, F0 = 0.6 * area * boltUts(B.cls, B.size), m = pairs.length;
  const pull = (ids: number[]) => { const dia = Math.max(1.25 * (set?.dia ?? 8), w.fw / 4), near = ids.map((v): [number, number] => [v, Math.max(0, 1 - Math.abs(mesh.r[v] - pcd) / dia)]).filter((q) => q[1] > 0), a = near.reduce((t, [v, f]) => t + f * (mesh.r[v] - pcd), 0), b = near.reduce((t, [v, f]) => t + f * (mesh.r[v] - pcd) ** 2, 0), even_ = near.map(([v, f]): [number, number] => [v, f * (1 - (a / b) * (mesh.r[v] - pcd))]), all = even_.reduce((t, q) => t + q[1], 0); return even_.map(([v, f]): [number, number] => [v, f / all]); }; // spread over the washer, with its middle on the bolt circle
  const loads = thread ? [] : [...pairs.map(([a, b]) => unit([[b, 1], [a, -1]])), unit([...pull(steps(2 * nv).map((j) => ring.id(j, 2 * n2)).filter((v) => v >= 0)).map(([v, f]): [number, number] => [v, -f]), ...pull(steps(last).filter((i) => us[Math.floor(i / 2)] * at.end >= at.ring && us[Math.ceil(i / 2)] * at.end <= at.full + 0.1).map((i) => strip.id(i, 2 * nv)))])];
  for (const q of loads) cols.push(fem.solve(q));
  const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; }, A = loads.map((q) => cols.map((v) => dot(q, v))); // A[i][j]: opening at i (or shortening of the bolts, for the last) from load j, where j = 0 is the pressure
  /** Forces of the joint at a pressure, with a bolt that would pull F if nothing moved: [between the faces..., bolts, the soft spring]. */
  const joint = (p: number, F: number): number[] => {
    // T + kb·δb = F and μ − soft·g(mid) = 0, with δb and g linear in p, the forces f, T and μ
    const a11 = 1 + kb * A[m][m + 1], a12 = kb * A[m][mid + 1], a21 = -soft * A[mid][m + 1], a22 = 1 - soft * A[mid][mid + 1], det = a11 * a22 - a12 * a21, two = (r1: number, r2: number): [number, number] => [(r1 * a22 - r2 * a12) / det, (a11 * r2 - a21 * r1) / det];
    const free = two(F - kb * p * A[m][0], soft * p * A[mid][0]), g0 = pairs.map((_, i) => p * A[i][0] + free[0] * A[i][m + 1] + free[1] * A[i][mid + 1]), by = pairs.map((_, j) => two(-kb * A[m][j + 1], soft * A[mid][j + 1])), C = pairs.map((_, i) => pairs.map((_, j) => A[i][j + 1] + by[j][0] * A[i][m + 1] + by[j][1] * A[i][mid + 1]));
    const on = pairs.map(() => true); let f = pairs.map(() => 0);
    for (let turn = 0; turn < 200; turn++) { // change one contact at a time, always the last that is wrong: this ends for any joint (Murty)
      const ids = steps(m - 1).filter((i) => on[i]), sol = gauss(ids.map((i) => ids.map((j) => C[i][j])), ids.map((i) => -g0[i])); f = pairs.map(() => 0); ids.forEach((i, q) => { f[i] = sol[q]; });
      const wrong = steps(m - 1).filter((i) => (on[i] ? f[i] < -1e-9 * F0 : g0[i] + C[i].reduce((s, v, j) => s + v * f[j], 0) < -1e-9)); if (!wrong.length) break; const i = wrong[wrong.length - 1]; on[i] = !on[i];
    }
    const T = free[0] + f.reduce((s, v, j) => s + v * by[j][0], 0), mu = free[1] + f.reduce((s, v, j) => s + v * by[j][1], 0); return [...f, T, mu];
  };
  const tight = thread ? 1 : F0 / joint(0, F0)[m], S = cols.map((u) => fem.stress(u)), mix = (parts: Float64Array[], by: number[], k_: number) => { const o = new Float64Array(parts[0].length); parts.forEach((v, j) => { const f = by[j] * k_; if (f) for (let i = 0; i < o.length; i++) o[i] += f * v[i]; }); return o; };
  const along = (ids: number[], U: Float64Array, x: number) => { for (let i = 1; i < ids.length; i++) if (mesh.x[ids[i]] >= x) { const [a, b] = [ids[i - 1], ids[i]], t = (x - mesh.x[a]) / (mesh.x[b] - mesh.x[a]); return U[2 * a + 1] + t * (U[2 * b + 1] - U[2 * a + 1]); } return 0; }, tubeBore = bore.filter((v) => mesh.x[v] >= x0);

  return {
    d: real, size, wound, wall: w, mesh, fem, strip, blocks: [strip, ring, plate, spigot, ...house], stations: steps(last).map((i) => ((us[Math.floor(i / 2)] + us[Math.ceil(i / 2)]) / 2) * at.end), preload: thread ? 0 : (2 * Math.PI * F0 * size ** 2) / B.n, left: null, plate: null,
    at(p) {
      const q = thread ? [] : joint(p, F0 * tight), by = thread ? [p] : [p, ...q.slice(0, m).map((v, i) => v + (i === mid ? q[m + 1] : 0)), q[m]], U = mix(cols, by, size), press_ = q.slice(0, m);
      return { p, U, S: mix(S, by, 1), bolt: thread ? 0 : (2 * Math.PI * q[m] * size ** 2) / B.n, open: thread ? 0 : Math.max(0, U[2 * pairs[m - 1][1]] - U[2 * pairs[m - 1][0]]), gap: along(tubeBore, U, seal) - along(stem, U, seal), touch: thread ? 1 : press_.filter((v) => v > 0).length / m };
    },
    values: valuesOf(d, w, mesh, fem, M),
  };
}

/** The materials of the case and of the metal round it. */
function metalsOf(d: MotorDesign, { Ro, x0, head }: CaseWall) {
  const k = ELASTIC[d.closureMat ?? 'al'] ?? ELASTIC.al, own = ELASTIC[d.caseMat ?? 'd6ac'] ?? ELASTIC.d6ac, ply = LAYERS[d.caseMat ?? ''] ?? LAYERS.carbon, metal = isotropic(k.E, k.nu), alpha = (r: number) => Math.asin(Math.min(1, head.pole / r)), tan2 = Math.tan(alpha(Ro)) ** 2;
  const helical = (1 + tan2) / 3, known = new Map<number, Elastic>(), winding = (x: number, r: number) => { const key = x >= x0 ? 0 : Math.round(2 * r); let m = known.get(key); if (!m) known.set(key, (m = key ? laminate(ply, alpha(key / 2), 1) : laminate(ply, alpha(Ro), helical))); return m; };
  return { k, own, ply, metal, alpha, winding };
}
/** One value for each node of each element, from the stresses. */
function valuesOf(d: MotorDesign, { Ro }: CaseWall, mesh: Mesh, fem: Fem, { k, own, ply, alpha }: ReturnType<typeof metalsOf>): CaseModel['values'] {
  const wound = metalOf(d).look === 'wound', fyShut = k.fy, share = 0.8 * ply.fibre, group = (i: number) => mesh.group[i >> 3];
  return ({ S: s }, q) => {
    const out = new Float64Array(fem.point.length);
    for (let i = 0; i < out.length; i++) {
      const o = 8 * fem.point[i], g = group(i), inWinding = wound && mesh.mat[i >> 3] === 0;
      if (q === 'hoop') out[i] = s[o + 2]; else if (q === 'along') out[i] = s[o]; else if (q === 'use' && inWinding) { const tube = g === TUBE || g === RING, a = alpha(tube ? Ro : mesh.r[mesh.el[i]]), e = s[o + 4] * Math.cos(a) ** 2 + s[o + 6] * Math.sin(a) ** 2; out[i] = (ply.Ef * (tube ? Math.max(e, s[o + 6]) : e)) / share; }
      else { const v = vonMises(s[o], s[o + 1], s[o + 2], s[o + 3]); out[i] = q === 'vm' ? v : v / (wound || g === SHUT ? fyShut : own.fy * (g === TUBE ? d.jointEff : 1)); }
    }
    return out;
  };
}
/** The case without its closure. It is held along the axis where the closure holds it, so what holds it there takes the whole end load. All of it goes with the pressure. */
function caseAlone(real: MotorDesign, w: CaseWall, mesh: Mesh, strip: Block, us: number[], left: string): CaseModel {
  const d = at200(real), size = sizeOf(real), wound = metalOf(d).look === 'wound', M = metalsOf(d, w), { fx, x0, joint } = w, last = 2 * strip.nu, top = 2 * strip.nv, bore = steps(last).map((i) => strip.id(i, 0)), seal = oringOf(d).x;
  const across = steps(last).flatMap((i) => steps(top).map((j) => strip.id(i, j))).filter((v) => v >= 0), pin = joint.pin, held = pin ? across.filter((v) => Math.abs(mesh.x[v] - pin.x) < 0.5 * pin.dia) : w.thread ? bore.filter((v) => mesh.x[v] > fx - 12.1) : steps(top).map((j) => strip.id(last, j));
  const fem = femOf(mesh, [wound ? M.winding : isotropic(M.own.E, M.own.nu), M.metal], held.map((a): Spring => ({ a, b: -1, dir: 0, k: 1e9 }))), load = new Float64Array(2 * fem.n), plugFace = steps(last).map((i) => strip.id(i, top)).filter((v) => mesh.r[v] < w.head.seat && mesh.x[v] < x0);
  press(load, mesh, bore, 1, (x) => x < seal); for (const v of plugFace) load[2 * v] -= w.head.bore ** 2 / 2 / plugFace.length;
  const one = fem.solve(load), S1 = fem.stress(one);
  return { d: real, size, wound, wall: w, mesh, fem, strip, blocks: [strip], stations: steps(last).map((i) => ((us[Math.floor(i / 2)] + us[Math.ceil(i / 2)]) / 2) * w.s.end), preload: 0, left, plate: plateByHand(real), at: (p) => ({ p, U: one.map((v) => v * p * size), S: S1.map((v) => v * p), bolt: 0, open: 0, gap: 0, touch: 1 }), values: valuesOf(d, w, mesh, fem, M) };
}

/** The highest value of a list, and where it is: a node of an element. */
export function highest(v: Float64Array, only: (i: number) => boolean = () => true) { let at = -1; for (let i = 0; i < v.length; i++) if (only(i) && (at < 0 || v[i] > v[at])) at = i; return { at, value: v[at] }; }
/** Words for a place in the model, from a node of an element. */
export function placeOf(c: CaseModel, i: number): string {
  const v = c.mesh.el[i], g = c.mesh.group[i >> 3], x = c.mesh.x[v], r = c.mesh.r[v], w = c.wall, near = 3 * Math.sqrt(w.Ro * w.wall);
  if (g === BOSS) return r > 44 ? 'edge of the front boss' : 'front boss'; if (g === SHUT) return x > w.fx + 40 ? 'neck of the aft closure' : 'aft closure'; if (g === RING) return 'end ring';
  if (g === DOME) return r > 0.7 * w.Ro ? 'knuckle of the front dome' : r < 72 ? 'front dome, beside the boss' : 'front dome'; return x < w.x0 + near ? 'tube, beside the dome' : x > w.fx - 40 - near ? 'tube, beside the end ring' : 'case tube';
}
/** Is this node on the inside or the outside of the wall? */
export const sideOf = (c: CaseModel, i: number) => { const v = c.mesh.el[i], q = c.strip; for (let a = 0; a <= 2 * q.nu; a++) { if (q.id(a, 0) === v) return 'inside'; if (q.id(a, 2 * q.nv) === v) return 'outside'; } return ''; };

export interface First { p: number; place: string; side: string; at: number }
/**
 * The pressure at which the first place reaches its limit: yield in a metal case or its closure, and the delivered strength
 * of the fibre in a wound one, where the metal boss and ring are left out. It is not the burst pressure. A tough metal that
 * yields in one place shares the load with the metal round it, so the burst rule of strengths() stays as it is.
 */
export function firstLimit(c: CaseModel): First {
  const only = (i: number) => !c.wound || c.mesh.mat[i >> 3] === 0, use = (p: number) => highest(c.values(c.at(p), 'use'), only); let lo = 0, hi = 1, top = use(hi);
  while (top.value < 1 && hi < 4000) { lo = hi; hi *= Math.min(4, Math.max(1.05, 1.02 / top.value)); top = use(hi); }
  for (let i = 0; i < 24 && hi - lo > 1e-4 * hi; i++) { const m = (lo + hi) / 2, q = use(m); if (q.value < 1) lo = m; else { hi = m; top = q; } }
  return { p: hi, place: placeOf(c, top.at), side: sideOf(c, top.at), at: top.at };
}

/**
 * Membrane theory of the wall at a distance s along the strip, MPa: the stresses that a thin wall carries without bending.
 * The tube has p r/t round it and half of that along it. The dome is an ellipsoid with the radii of curvature r1 along it and
 * r2 round it: p r2/2t along, and (p r2/t)(1 − r2/2r1) round, which turns to compression near a flat dome's edge.
 */
export function membrane(c: CaseModel, p: number, s: number): { hoop: number; along: number } {
  const w = c.wall, t = w.wall; if (s >= w.s.dome) return { hoop: (p * w.Ri) / t, along: (p * w.Ri ** 2) / (t * (w.Ro + w.Ri)) };
  const [[x, r], [X, R]] = w.at(s), a = 100 * (c.d.dome ?? 0.5), b = w.Ri, q = Math.acos(Math.min(1, r / b)), T = Math.hypot(X - x, R - r), r2 = b * b * Math.hypot(Math.cos(q) / b, Math.sin(q) / a), r1 = (r2 ** 3 * a * a) / b ** 4; return { hoop: ((p * r2) / T) * (1 - r2 / (2 * r1)), along: (p * r2) / (2 * T) };
}
export interface Line { s: number[]; inside: number[]; middle: number[]; outside: number[]; hand: number[] } // s: mm along the wall in the real size, 0 where the dome meets the tube
/** A value along the wall from the boss to the end of the case, on its three lines, and what membrane theory gives. */
export function wallLine(c: CaseModel, state: CaseState, q: Quantity): Line {
  const v = c.values(state, q), of = new Map<number, number>(), n = c.strip.nu * c.strip.nv * 8; for (let i = 0; i < n; i++) { const k = c.mesh.el[i]; of.set(k, Math.max(v[i], of.get(k) ?? -Infinity)); }
  const row = (j: number) => c.stations.map((_, i) => of.get(c.strip.id(i, j))!), hand = c.stations.map((s) => { const m = membrane(c, state.p, s); if (q === 'hoop' || q === 'along') return m[q]; const vm = Math.hypot(m.hoop, m.along, m.hoop - m.along) / Math.SQRT2; return q === 'vm' ? vm : c.wound ? NaN : vm / ((ELASTIC[c.d.caseMat ?? 'd6ac'] ?? ELASTIC.d6ac).fy * (s >= c.wall.s.dome ? c.d.jointEff : 1)); });
  return { s: c.stations.map((s) => (s - c.wall.s.dome) * c.size), inside: row(0), middle: row(c.strip.nv), outside: row(2 * c.strip.nv), hand };
}

const made = new WeakMap<MotorDesign, CaseModel | null>();
/** The model of a design, made once. null if the shape cannot be meshed, which no design of the game should do. */
export function caseOf(d: MotorDesign): CaseModel | null { let c = made.get(d); if (c === undefined) { try { c = caseModel(d); } catch { c = null; } made.set(d, c); } return c; }

/** Solve a few equations, with the largest pivot. */
function gauss(A: number[][], b: number[]) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i; [M[c], M[p]] = [M[p], M[c]]; for (let i = c + 1; i < n; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; } }
  const x = new Array<number>(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}
